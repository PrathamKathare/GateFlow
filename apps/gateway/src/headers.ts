import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http';

// These describe one connection only and must not travel through a proxy (RFC 9110).
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

function without(headers: IncomingHttpHeaders, extra: readonly string[]): OutgoingHttpHeaders {
  // The Connection header may name further headers that are also hop-by-hop.
  const listed = (headers.connection ?? '').split(',').map((h) => h.trim().toLowerCase());
  const drop = new Set([...HOP_BY_HOP, ...listed, ...extra]);
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !drop.has(name)));
}

interface Client {
  address: string;
  host: string | undefined;
  protocol: string;
  requestId: string;
}

export function requestHeaders(headers: IncomingHttpHeaders, client: Client): OutgoingHttpHeaders {
  return {
    // Cookies are shared by every API on this hostname, so they are never passed on.
    // x-api-key is reserved for GateFlow itself; `expect` was already answered here.
    ...without(headers, ['host', 'cookie', 'x-api-key', 'expect', 'forwarded', 'x-real-ip']),
    // Overwritten, never appended: whatever the client sent here is not trustworthy.
    'x-forwarded-for': client.address,
    'x-forwarded-proto': client.protocol,
    ...(client.host ? { 'x-forwarded-host': client.host } : {}),
    'x-request-id': client.requestId,
  };
}

export const responseHeaders = (headers: IncomingHttpHeaders): OutgoingHttpHeaders =>
  // One tenant's upstream must not set cookies on the shared gateway hostname.
  // The gateway's own rate-limit headers must not be replaced by the upstream's.
  without(headers, [
    'set-cookie',
    'x-request-id',
    'ratelimit-limit',
    'ratelimit-remaining',
    'ratelimit-reset',
  ]);
