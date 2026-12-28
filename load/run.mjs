// Runs the k6 tests against the three-gateway cluster: `pnpm cluster:up`, start the
// management API, then `node load/run.mjs`.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const management = process.env.MANAGEMENT_URL ?? 'http://localhost:4000';
const email = `load-${randomBytes(4).toString('hex')}@example.test`;
let cookie = '';

async function call(path, body) {
  const res = await fetch(`${management}/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  cookie = res.headers.getSetCookie()[0]?.split(';')[0] ?? cookie;
  return res.json();
}

await call('/auth/signup', { email, password: randomBytes(18).toString('base64url') });
const { project } = await call('/projects', { name: 'Load test' });
const { key } = await call(`/projects/${project.id}/keys`, { name: 'load' });

async function apiWithLimit(name, limit) {
  const { api } = await call(`/projects/${project.id}/apis`, {
    name,
    upstreamUrl: 'http://sample-upstream:8001',
  });
  await call(`/projects/${project.id}/apis/${api.id}/policies`, {
    name,
    algorithm: 'sliding_log',
    limit,
    windowMs: 60_000,
  });
  return api.slug;
}

function k6(mode, slug) {
  console.log(`\n=== ${mode} ===`);
  const result = spawnSync(
    'docker',
    [
      ...['run', '--rm', '-i', '--network', 'gateflow_default'],
      ...['-e', `TARGET=http://load-balancer:8090/${slug}`, '-e', `KEY=${key}`],
      ...['-e', `MODE=${mode}`, '-v', `${process.cwd()}/load:/load:ro`],
      ...['grafana/k6:1.3.0', 'run', '--quiet', '/load/gateway.js'],
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exitCode = 1;
}

try {
  // Set everything up first: a connection left idle during a test run may be dead afterwards.
  const exact = await apiWithLimit('limit-1000', 1000);
  // A limit that is never reached, to measure the whole path: key, limiter, upstream.
  const open = await apiWithLimit('limit-high', 1_000_000);
  k6('accuracy', exact);
  k6('throughput', open);
} finally {
  spawnSync('node', ['scripts/remove-test-user.mjs', email], { stdio: 'inherit' });
}
