import { lookup as dnsLookup } from 'node:dns';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { pipeline, Transform } from 'node:stream';
import { AppError } from '@gateflow/shared';
import { context, propagation } from '@opentelemetry/api';
import { isPublicAddress } from '@gateflow/shared/upstream';
import type { Route } from './config-cache.js';
import { requestHeaders, responseHeaders } from './headers.js';

export type ResolveAll = (
  hostname: string,
  callback: (error: Error | null, addresses: { address: string; family: number }[]) => void,
) => void;

const systemResolve: ResolveAll = (hostname, callback) => {
  dnsLookup(hostname, { all: true }, callback);
};

export interface ForwardOptions {
  allowHosts: readonly string[];
  maxBodyBytes: number;
  resolve?: ResolveAll;
}

const blocked = () =>
  new AppError(502, 'UPSTREAM_UNAVAILABLE', 'The upstream could not be reached.');
const tooLarge = () => new AppError(413, 'BODY_TOO_LARGE', 'The request body is too large.');

/** DNS lookup that refuses private results, run as each new connection is opened. */
function guardedLookup(resolve: ResolveAll): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, (error, addresses) => {
      const [first] = addresses;
      if (error || !first || !addresses.every((a) => isPublicAddress(a.address))) {
        callback(error ?? blocked(), '');
      } else if (options.all) {
        callback(null, addresses);
      } else {
        callback(null, first.address, first.family);
      }
    });
  };
}

export function createForwarder({ allowHosts, maxBodyBytes, resolve }: ForwardOptions) {
  // Reusing connections avoids a TCP (and TLS) handshake per request. Guarded and
  // allow-listed traffic use separate pools, so neither reuses the other's sockets.
  const pools = () => ({
    'http:': new http.Agent({ keepAlive: true, maxSockets: 256 }),
    'https:': new https.Agent({ keepAlive: true, maxSockets: 256 }),
  });
  const guarded = pools();
  const allowed = pools();
  const lookup = guardedLookup(resolve ?? systemResolve);

  /** Streams one exchange. Rejects only while no response has been started. */
  return function forward(
    req: IncomingMessage,
    res: ServerResponse,
    route: Route,
    rest: string,
    requestId: string,
    clientAddress: string,
  ): Promise<void> {
    const base = new URL(route.upstreamUrl);
    const protocol = base.protocol === 'https:' ? 'https:' : 'http:';
    const isAllowed = allowHosts.includes(base.host);
    const hostname = base.hostname.replace(/^\[|\]$/g, '');
    // Node skips DNS lookup for a literal address, so check it here.
    if (!isAllowed && isIP(hostname) !== 0 && !isPublicAddress(hostname)) throw blocked();
    if (Number(req.headers['content-length'] ?? 0) > maxBodyBytes) throw tooLarge();

    return new Promise((done, fail) => {
      const headers = requestHeaders(req.headers, {
        address: clientAddress,
        host: req.headers.host,
        protocol: 'encrypted' in req.socket ? 'https' : 'http',
        requestId,
      });
      // Lets the upstream join this trace. Does nothing when tracing is off.
      propagation.inject(context.active(), headers);
      const upstream = (protocol === 'https:' ? https : http).request({
        protocol,
        hostname,
        port: base.port,
        method: req.method,
        path: `${base.pathname.replace(/\/$/, '')}${rest}` || '/',
        headers,
        agent: (isAllowed ? allowed : guarded)[protocol],
        ...(isAllowed ? {} : { lookup }),
      });

      let failure: AppError | undefined;
      const abort = (error: AppError) => {
        failure ??= error;
        upstream.destroy(error);
      };
      // One deadline for the whole exchange, so a trickling response cannot hang forever.
      const deadline = setTimeout(() => {
        abort(new AppError(504, 'UPSTREAM_TIMEOUT', 'The upstream took too long to respond.'));
      }, route.timeoutMs);

      // The client went away: stop the upstream doing work nobody will read.
      res.once('close', () => {
        clearTimeout(deadline);
        if (!res.writableFinished) upstream.destroy();
        done();
      });

      upstream.once('error', (error) => {
        if (res.headersSent) res.destroy();
        else fail(failure ?? (error instanceof AppError ? error : blocked()));
      });

      upstream.once('response', (incoming) => {
        res.writeHead(incoming.statusCode ?? 502, {
          ...responseHeaders(incoming.headers),
          'x-request-id': requestId,
        });
        // Redirects are passed to the client, never followed by the gateway.
        pipeline(incoming, res, () => undefined);
      });

      // Content-Length is checked above; this also catches chunked bodies.
      let received = 0;
      const limit = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          received += chunk.length;
          if (received > maxBodyBytes) {
            abort(tooLarge());
            callback();
          } else {
            callback(null, chunk);
          }
        },
      });
      req.pipe(limit).pipe(upstream);
    });
  };
}
