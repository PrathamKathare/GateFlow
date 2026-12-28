import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateApiKey, hashApiKey } from '@gateflow/shared/api-key';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createGateway } from './app.js';
import { createAuthenticator, type KeyRecord } from './auth.js';
import { createCache, type Route } from './config-cache.js';
import { createForwarder, type ResolveAll } from './forward.js';
import type { Limiter } from './rate-limit.js';
import type { Sample } from './stats.js';

const SECRET = 'test-secret';
const keyTable = new Map<string, KeyRecord>();

/** Creates a key, optionally revoked, expired or from another project. */
function issueKey(overrides: Partial<KeyRecord> = {}): string {
  const { key } = generateApiKey();
  const id = `k${String(keyTable.size)}`;
  const record = {
    id,
    projectId: 'p1',
    expiresAt: null,
    revokedAt: null,
    replacedById: null,
    lineageId: null,
    ...overrides,
  };
  keyTable.set(hashApiKey(key, SECRET), record);
  return key;
}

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

const allowAll: Limiter = () =>
  Promise.resolve({ allowed: true, remaining: 9, retryAfterMs: 0, resetMs: 1000, delayMs: 0 });

interface Extras {
  limiter?: Limiter;
  trustProxy?: 'loopback';
  samples?: Sample[];
}

function gateway(
  overrides: Partial<Route> = {},
  { limiter = allowAll, trustProxy, samples }: Extras = {},
) {
  const base: Route = {
    id: 'api-1',
    projectId: 'p1',
    requireKey: false,
    policies: [],
    upstreamUrl: `http://${origin}`,
    enabled: true,
    timeoutMs: 2000,
    failOpen: false,
  };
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
    limiter,
    defaultPolicy: { algorithm: 'token_bucket', rule: { limit: 10, windowMs: 1000 } },
    authenticate: createAuthenticator({
      secret: SECRET,
      keys: createCache<KeyRecord>((hash) => Promise.resolve(keyTable.get(hash) ?? null)),
    }),
    ...(trustProxy ? { trustProxy } : {}),
    ...(samples
      ? {
          stats: {
            record: (sample: Sample) => {
              samples.push(sample);
            },
          },
        }
      : {}),
    routes: createCache<Route>((slug) => Promise.resolve(routes[slug] ?? null)),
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

describe('rate limiting', () => {
  const rejected = { allowed: false, remaining: 0, retryAfterMs: 2500, resetMs: 9000, delayMs: 0 };
  const broken: Limiter = () => Promise.reject(new Error('redis down'));

  it('answers 429 with retry information and does not call the upstream', async () => {
    const res = await request(gateway({}, { limiter: () => Promise.resolve(rejected) }))
      .get('/shop')
      .expect(429);
    expect(res.headers).toMatchObject({
      'retry-after': '3',
      'ratelimit-limit': '10',
      'ratelimit-remaining': '0',
      'ratelimit-reset': '9',
    });
  });

  it('rejects or allows during a limiter outage, as the API is configured', async () => {
    await request(gateway({ failOpen: false }, { limiter: broken }))
      .get('/shop')
      .expect(503);
    await request(gateway({ failOpen: true }, { limiter: broken }))
      .get('/shop')
      .expect(201);
  });

  it('holds a delayed request before forwarding it', async () => {
    const slow: Limiter = () =>
      Promise.resolve({ ...rejected, allowed: true, retryAfterMs: 0, delayMs: 120 });
    const began = Date.now();
    await request(gateway({}, { limiter: slow }))
      .get('/shop')
      .expect(201);
    expect(Date.now() - began).toBeGreaterThanOrEqual(110);
  });

  it('identifies clients by forwarded address only from a trusted proxy', async () => {
    const keys: string[] = [];
    const spy: Limiter = (name, key, rule) => {
      keys.push(key);
      return allowAll(name, key, rule);
    };
    for (const trustProxy of [undefined, 'loopback'] as const) {
      await request(gateway({}, { limiter: spy, ...(trustProxy ? { trustProxy } : {}) }))
        .get('/shop')
        .set('x-forwarded-for', '203.0.113.7');
    }
    expect(keys[0]).not.toContain('203.0.113.7');
    expect(keys[1]).toBe('api-1:ip:203.0.113.7');
  });
});

describe('API keys', () => {
  const secured = () => gateway({ requireKey: true });

  it('accepts a valid key and does not forward it', async () => {
    const res = await request(secured()).get('/shop').set('x-api-key', issueKey()).expect(201);
    expect((res.body as Echo).headers).not.toHaveProperty('x-api-key');
  });

  it('asks for a key when none is sent', async () => {
    const res = await request(secured()).get('/shop').expect(401);
    expect(res.body).toMatchObject({ error: { code: 'MISSING_API_KEY' } });
  });

  it.each([
    ['unknown', () => generateApiKey().key],
    ['malformed', () => 'nope'],
    ['revoked', () => issueKey({ revokedAt: new Date() })],
    ['expired', () => issueKey({ expiresAt: new Date(Date.now() - 1000) })],
    ["another project's", () => issueKey({ projectId: 'p2' })],
  ])('gives the same refusal for a %s key', async (_label, make) => {
    const res = await request(secured()).get('/shop').set('x-api-key', make()).expect(401);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_API_KEY' } });
  });

  it('counts a rotated key together with its successor', async () => {
    const counters: string[] = [];
    const spy: Limiter = (name, key, rule) => {
      counters.push(key);
      return allowAll(name, key, rule);
    };
    const old = issueKey({ id: 'first', replacedById: 'second' });
    const next = issueKey({ id: 'second', lineageId: 'first' });
    const app = gateway({ requireKey: true }, { limiter: spy });
    for (const key of [old, next]) {
      await request(app).get('/shop').set('x-api-key', key).expect(201);
    }
    expect(counters).toEqual(['api-1:key:first', 'api-1:key:first']);
  });

  it('counts per key, not per address', async () => {
    const counters: string[] = [];
    const spy: Limiter = (name, key, rule) => {
      counters.push(key);
      return allowAll(name, key, rule);
    };
    const app = gateway({ requireKey: true }, { limiter: spy });
    for (const key of [issueKey(), issueKey()]) {
      await request(app).get('/shop').set('x-api-key', key).expect(201);
    }
    expect(counters[0]).toMatch(/^api-1:key:/);
    expect(counters[0]).not.toBe(counters[1]);
  });
});

describe('traffic statistics', () => {
  const refused = () =>
    Promise.resolve({
      allowed: false,
      remaining: 0,
      retryAfterMs: 1000,
      resetMs: 1000,
      delayMs: 0,
    });

  it('records forwarded, rate-limited and unauthorised requests differently', async () => {
    const samples: Sample[] = [];
    await request(gateway({}, { samples })).get('/shop/orders/7').expect(201);
    await request(gateway({}, { samples, limiter: refused }))
      .get('/shop')
      .expect(429);
    await request(gateway({ requireKey: true }, { samples }))
      .get('/shop/secret')
      .expect(401);

    await vi.waitFor(() => {
      expect(samples).toHaveLength(3);
    });
    expect(samples[0]).toMatchObject({ apiId: 'api-1', route: 'GET /orders/:id', outcome: 'ok' });
    expect(samples[0]?.latencyMs).toBeGreaterThan(0);
    expect(samples[1]).toMatchObject({ outcome: 'limited', latencyMs: undefined });
    expect(samples[2]).toMatchObject({ outcome: 'clientError', route: '(refused)' });
  });
});
