// Creates a throwaway account, project and API on a local stack, sends traffic, then
// prints how to remove it. Local use only.
// Usage: node scripts/smoke.mjs <management URL> <gateway URL> [seconds]
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const [management = 'http://localhost:4000', gateway = 'http://localhost:8090', seconds = '20'] =
  process.argv.slice(2);
const email = `smoke-${randomBytes(4).toString('hex')}@example.test`;
let cookie = '';

async function call(path, body, method = 'POST') {
  const res = await fetch(`${management}${path}`, {
    method,
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  cookie = res.headers.getSetCookie()[0]?.split(';')[0] ?? cookie;
  return res.json();
}

await call('/api/auth/signup', { email, password: randomBytes(18).toString('base64url') });
const { project } = await call('/api/projects', { name: 'Smoke test' });
const { api } = await call(`/api/projects/${project.id}/apis`, {
  name: 'Sample shop',
  upstreamUrl: 'http://sample-upstream:8001',
});
await call(`/api/projects/${project.id}/apis/${api.id}`, { requireKey: false }, 'PATCH');

spawnSync('node', ['scripts/send-traffic.mjs', `${gateway}/${api.slug}`, '', seconds], {
  stdio: 'inherit',
});
console.log(`Created ${email}. Remove it with: node scripts/remove-test-user.mjs ${email}`);
