import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGateway } from './app.js';
import { createRouteCache, type Route } from './config-cache.js';
import { createForwarder, type ResolveAll } from './forward.js';

let abortedUpstream = 0;
let origin = '';

/** A real upstream that echoes what it received. */
const upstream = http.createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on('data', (chunk: Buffer) => chunks.push(chunk));
  req.on('end', () => {
    if (req.url?.startsWith('/hang')) {
      res.on('close', () => abortedUpstream++);
      return;
    }
    if (req.url?.startsWith('/redirect')) {
      res.writeHead(302, { location: 'http://169.254.169.254/' }).end();
      return;
    }
    res.writeHead(201, {
      'content-type': 'application/json',
      'set-cookie': 'tenant=1',
      'x-custom': 'kept',
    });
    const body = Buffer.concat(chunks).toString();
    res.end(JSON.stringify({ method: req.method, url: req.url, headers: req.headers, body }));
  });
});

beforeAll(async () => {
  await new Promise<void>((done) => upstream.listen(0, '127.0.0.1', done));
  origin = `127.0.0.1:${String((upstream.address() as AddressInfo).port)}`;
});
afterAll(() => {
  upstream.closeAllConnections();
  upstream.close();
});

// Every name "resolves" to loopback, as in a DNS rebinding attack.
const rebound: ResolveAll = (_hostname, callback) => {
  callback(null, [{ address: '127.0.0.1', family: 4 }]);
};

function gateway(overrides: Partial<Route> = {}) {
  const base: Route = { upstreamUrl: `http://${origin}`, enabled: true, timeoutMs: 2000 };
  const routes: Record<string, Route> = {
    shop: { ...base, ...overrides },
    off: { ...base, enabled: false },
    based: { ...base, upstreamUrl: `http://${origin}/v1` },
    rebound: { ...base, upstreamUrl: `http://public.example.com:${origin.split(':')[1] ?? ''}` },
    literal: { ...base, upstreamUrl: 'http://10.0.0.1' },
    closed: { ...base, upstreamUrl: 'http://127.0.0.1:1' },
  };
  return createGateway({
    logger: pino({ level: 'silent' }),
    checks: {},
    routes: createRouteCache((slug) => Promise.resolve(routes[slug] ?? null)),
    forward: createForwarder({
      allowHosts: [origin, '127.0.0.1:1'],
      maxBodyBytes: 1000,
      resolve: rebound,
    }),
  });
}

interface Echo {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

describe('forwarding', () => {
  it('passes method, path, query and body through unchanged', async () => {
    const res = await request(gateway())
      .put('/based/items/a%20b?tag=1&tag=2')
      .type('text')
      .send('hello')
      .expect(201);
    expect(res.body).toMatchObject({
      method: 'PUT',
      url: '/v1/items/a%20b?tag=1&tag=2',
      body: 'hello',
    });
    expect(res.headers['x-custom']).toBe('kept');
  });

  it('removes unsafe headers and rewrites forwarding headers', async () => {
    const res = await request(gateway())
      .get('/shop')
      .set('cookie', 'session=secret')
      .set('x-api-key', 'gateway-key')
      .set('x-forwarded-for', '1.2.3.4')
      .set('connection', 'close, x-internal')
      .set('x-internal', '1')
      .set('authorization', 'Bearer upstream-token')
      .expect(201);
    const { headers, url } = res.body as Echo;
    expect(url).toBe('/');
    expect(headers).not.toHaveProperty('cookie');
    expect(headers).not.toHaveProperty('x-api-key');
    expect(headers).not.toHaveProperty('x-internal');
    expect(headers['x-forwarded-for']).not.toContain('1.2.3.4');
    expect(headers['authorization']).toBe('Bearer upstream-token');
    expect(headers['host']).toBe(origin);
    expect(headers['x-request-id']).toBe(res.headers['x-request-id']);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('hands redirects to the client without following them', async () => {
    const res = await request(gateway()).get('/shop/redirect').expect(302);
    expect(res.headers['location']).toBe('http://169.254.169.254/');
  });
});

describe('refusals and failures', () => {
  it.each(['/unknown', '/off/x', '/'])('answers 404 for %s', async (path) => {
    await request(gateway()).get(path).expect(404);
  });

  it.each(['/based/../admin', '/based/%2e%2e/admin', '/based/a%2F..%2Fadmin'])(
    'refuses the traversal %s',
    async (path) => {
      // http.request sends the path as written; supertest would tidy it first.
      const server = gateway().listen(0);
      const { port } = server.address() as AddressInfo;
      const status = await new Promise((done) => {
        http.get({ port, path }, (res) => {
          done(res.statusCode);
        });
      });
      server.close();
      expect(status).toBe(400);
    },
  );

  it.each(['rebound', 'literal'])('will not connect to a private address (%s)', async (slug) => {
    const res = await request(gateway()).get(`/${slug}/x`).expect(502);
    expect(res.text).not.toMatch(/10\.0|127\.0/);
  });

  it('answers 502 when the upstream is down', async () => {
    await request(gateway()).get('/closed/x').expect(502);
  });

  it('answers 504 at the deadline and drops the upstream request', async () => {
    const before = abortedUpstream;
    await request(gateway({ timeoutMs: 150 }))
      .get('/shop/hang')
      .expect(504);
    await expect.poll(() => abortedUpstream).toBeGreaterThan(before);
  });

  it('refuses a large body, whether or not its length is declared', async () => {
    const app = gateway();
    await request(app).post('/shop').type('text').send('x'.repeat(2000)).expect(413);
    const res = request(app).post('/shop').set('transfer-encoding', 'chunked').type('text');
    res.write('x'.repeat(2000));
    await res.expect(413);
  });
});
