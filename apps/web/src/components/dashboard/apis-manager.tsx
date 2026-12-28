'use client';

import { useState, type SyntheticEvent } from 'react';
import { ConfirmDelete } from '@/components/dashboard/confirm-delete';
import { Status } from '@/components/dashboard/status';
import { useAction } from '@/components/dashboard/use-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Api } from '@/lib/projects';

function ApiFields({ api }: { api?: Api }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr_8rem]">
      <label className="text-sm text-muted">
        Name
        <Input name="name" className="mt-1" defaultValue={api?.name} required maxLength={60} />
      </label>
      <label className="text-sm text-muted">
        Upstream URL
        <Input
          name="upstreamUrl"
          className="mt-1"
          type="url"
          placeholder="https://api.example.com"
          defaultValue={api?.upstreamUrl}
          required
        />
      </label>
      <label className="text-sm text-muted">
        Timeout (ms)
        <Input
          name="timeoutMs"
          className="mt-1"
          type="number"
          min={100}
          max={30000}
          defaultValue={api?.timeoutMs ?? 10000}
          required
        />
      </label>
    </div>
  );
}

function read(event: SyntheticEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  return {
    name: data.get('name'),
    upstreamUrl: data.get('upstreamUrl'),
    timeoutMs: Number(data.get('timeoutMs')),
  };
}

export function ApisManager({
  projectId,
  apis,
  gatewayUrl,
}: {
  projectId: string;
  apis: Api[];
  gatewayUrl: string;
}) {
  const { run, pending, result } = useAction();
  const [editing, setEditing] = useState<string>();
  const base = `/projects/${projectId}/apis`;

  async function create(event: SyntheticEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const response = await run('API registered.', 'POST', base, read(event));
    if (response.ok) form.reset();
  }

  async function save(event: SyntheticEvent<HTMLFormElement>, id: string) {
    const response = await run('Changes saved.', 'PATCH', `${base}/${id}`, read(event));
    if (response.ok) setEditing(undefined);
  }

  return (
    <div className="space-y-4">
      <form method="post" onSubmit={(e) => void create(e)} className="card space-y-4 p-5!">
        <h2 className="font-semibold">Register an API</h2>
        <ApiFields />
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Working…' : 'Register API'}
        </Button>
      </form>
      <Status result={result} />
      {apis.length === 0 && <p className="card text-muted">No APIs in this project yet.</p>}
      <ul className="space-y-3">
        {apis.map((api) => (
          <li key={api.id} className="card space-y-3 p-4!">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{api.name}</h3>
              <span className={api.enabled ? 'text-sm text-accent' : 'text-sm text-muted-2'}>
                {api.enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            {editing === api.id ? (
              <form method="post" onSubmit={(e) => void save(e, api.id)} className="space-y-3">
                <ApiFields api={api} />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={pending}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(undefined)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <dl className="grid grid-cols-[8rem_1fr] items-center gap-1 text-sm">
                  <dt className="text-muted">Upstream</dt>
                  <dd className="break-all">{api.upstreamUrl}</dd>
                  <dt className="text-muted">Call it at</dt>
                  <dd className="break-all">
                    <code>{`${gatewayUrl}/${api.slug}`}</code>
                  </dd>
                  <dt className="text-muted">Timeout</dt>
                  <dd>{api.timeoutMs} ms</dd>
                  <dt className="text-muted">Who can call</dt>
                  <dd>
                    <select
                      aria-label={`Who can call ${api.name}`}
                      className="rounded-lg border border-line-strong bg-bg-2 px-2 py-1"
                      value={api.requireKey ? 'key' : 'anyone'}
                      disabled={pending}
                      onChange={(e) =>
                        void run('Access saved.', 'PATCH', `${base}/${api.id}`, {
                          requireKey: e.target.value === 'key',
                        })
                      }
                    >
                      <option value="key">Callers with an API key</option>
                      <option value="anyone">Anyone, no key</option>
                    </select>
                  </dd>
                  <dt className="text-muted">If limiter is down</dt>
                  <dd>
                    <select
                      aria-label={`If the rate limiter is down, ${api.name}`}
                      className="rounded-lg border border-line-strong bg-bg-2 px-2 py-1"
                      value={api.failOpen ? 'allow' : 'reject'}
                      disabled={pending}
                      onChange={(e) =>
                        void run('Outage behaviour saved.', 'PATCH', `${base}/${api.id}`, {
                          failOpen: e.target.value === 'allow',
                        })
                      }
                    >
                      <option value="reject">Reject requests (safe)</option>
                      <option value="allow">Allow without limits</option>
                    </select>
                  </dd>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(api.id)}>
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      void run(
                        api.enabled ? 'API disabled.' : 'API enabled.',
                        'PATCH',
                        `${base}/${api.id}`,
                        { enabled: !api.enabled },
                      )
                    }
                  >
                    {api.enabled ? 'Disable' : 'Enable'}
                  </Button>
                  <ConfirmDelete
                    name={api.name}
                    pending={pending}
                    onConfirm={() => void run('API deleted.', 'DELETE', `${base}/${api.id}`)}
                  />
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
