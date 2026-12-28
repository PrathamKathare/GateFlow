'use client';

import { useRouter } from 'next/navigation';
import type { SyntheticEvent } from 'react';
import { Status } from '@/components/dashboard/status';
import { useAction } from '@/components/dashboard/use-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Api, ApiKey, Policy } from '@/lib/projects';

const algorithms = {
  token_bucket: 'Token bucket (allows short bursts)',
  sliding_counter: 'Sliding window counter',
  sliding_log: 'Sliding window log (exact, more memory)',
  fixed_window: 'Fixed window',
  leaky_bucket: 'Leaky bucket (delays to a steady pace)',
};

const field = 'mt-1 h-11 w-full rounded-xl border border-line-strong bg-bg-2 px-3 text-ink';

export function LimitsManager({
  projectId,
  apis,
  apiId,
  keys,
  policies,
}: {
  projectId: string;
  apis: Api[];
  apiId: string;
  keys: ApiKey[];
  policies: Policy[];
}) {
  const { run, pending, result } = useAction();
  const router = useRouter();
  const base = `/projects/${projectId}/apis/${apiId}/policies`;
  const liveKeys = keys.filter((k) => !k.revokedAt && !k.replacedById);
  const keyName = (id: string) => keys.find((k) => k.id === id)?.name ?? 'a key';

  async function create(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => {
      const value = data.get(name);
      return typeof value === 'string' && value.trim() ? value.trim() : null;
    };
    const response = await run('Policy added.', 'POST', base, {
      name: text('name') ?? '',
      algorithm: text('algorithm'),
      limit: Number(data.get('limit')),
      windowMs: Number(data.get('windowSeconds')) * 1000,
      burst: text('burst') === null ? null : Number(text('burst')),
      method: text('method'),
      pathPrefix: text('pathPrefix'),
      keyId: text('keyId'),
    });
    if (response.ok) form.reset();
  }

  return (
    <div className="space-y-4">
      <label className="block text-sm text-muted">
        API
        <select
          className={field}
          value={apiId}
          onChange={(e) =>
            router.push(`/dashboard/limits?project=${projectId}&api=${e.target.value}`)
          }
        >
          {apis.map((api) => (
            <option key={api.id} value={api.id}>
              {api.name}
            </option>
          ))}
        </select>
      </label>

      <form method="post" onSubmit={(e) => void create(e)} className="card space-y-3 p-5!">
        <h2 className="font-semibold">Add a policy</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-muted">
            Name
            <Input name="name" className="mt-1" required maxLength={60} />
          </label>
          <label className="text-sm text-muted">
            Algorithm
            <select name="algorithm" className={field}>
              {Object.entries(algorithms).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-muted">
            Requests
            <Input name="limit" className="mt-1" type="number" min={1} defaultValue={60} required />
          </label>
          <label className="text-sm text-muted">
            Every (seconds)
            <Input
              name="windowSeconds"
              className="mt-1"
              type="number"
              min={1}
              max={86400}
              defaultValue={60}
              required
            />
          </label>
          <label className="text-sm text-muted">
            Burst (buckets only, optional)
            <Input name="burst" className="mt-1" type="number" min={1} />
          </label>
          <label className="text-sm text-muted">
            Method
            <select name="method" className={field}>
              <option value="">Any</option>
              {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-muted">
            Path starts with (optional)
            <Input name="pathPrefix" className="mt-1" placeholder="/orders" />
          </label>
          <label className="text-sm text-muted">
            Only for key
            <select name="keyId" className={field}>
              <option value="">Any caller</option>
              {liveKeys.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name} ({k.prefix}…)
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          Add policy
        </Button>
      </form>
      <Status result={result} />

      <p className="text-sm text-muted">
        One policy applies to each request: one naming the key wins, then the longest path, then a
        named method, then the stricter rate. With no match, the gateway default applies.
      </p>
      {policies.length === 0 && <p className="card text-muted">No policies for this API yet.</p>}
      <ul className="space-y-3">
        {policies.map((p) => (
          <li key={p.id} className="card space-y-2 p-4!">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{p.name}</h3>
              <span className={p.enabled ? 'text-sm text-accent' : 'text-sm text-muted-2'}>
                {p.enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <p className="text-sm text-muted">
              {p.limit} requests every {p.windowMs / 1000}s
              {p.burst ? `, burst ${String(p.burst)}` : ''} · {algorithms[p.algorithm]} ·{' '}
              {p.method ?? 'any method'} {p.pathPrefix ?? 'any path'} ·{' '}
              {p.keyId ? `only ${keyName(p.keyId)}` : 'any caller'}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() =>
                  void run('Policy updated.', 'PATCH', `${base}/${p.id}`, { enabled: !p.enabled })
                }
              >
                {p.enabled ? 'Disable' : 'Enable'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => void run('Policy removed.', 'DELETE', `${base}/${p.id}`)}
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
