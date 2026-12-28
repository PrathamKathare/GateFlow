'use client';

import { useState, type SyntheticEvent } from 'react';
import { Status } from '@/components/dashboard/status';
import { useAction } from '@/components/dashboard/use-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ApiKey } from '@/lib/projects';

const date = (value: string) => new Date(value).toISOString().slice(0, 16).replace('T', ' ');

function state(key: ApiKey, now: number) {
  if (key.revokedAt) return { label: 'Revoked', usable: false };
  if (key.expiresAt && Date.parse(key.expiresAt) <= now) return { label: 'Expired', usable: false };
  if (key.expiresAt) {
    return { label: `Replaced, works until ${date(key.expiresAt)} UTC`, usable: true };
  }
  return { label: 'Active', usable: true };
}

export function KeysManager({
  projectId,
  keys,
  now,
}: {
  projectId: string;
  keys: ApiKey[];
  /** From the server, so server and browser render the same states. */
  now: number;
}) {
  const { run, pending, result } = useAction();
  const [issued, setIssued] = useState<string>();
  const [confirming, setConfirming] = useState<string>();
  const [copied, setCopied] = useState(false);
  const base = `/projects/${projectId}/keys`;

  async function issue(success: string, path: string, body: unknown) {
    const response = await run(success, 'POST', path, body);
    if (response.ok) {
      setIssued((response.data as { key: string }).key);
      setCopied(false);
    }
    return response;
  }

  async function create(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const response = await issue('Key created.', base, { name: new FormData(form).get('name') });
    if (response.ok) form.reset();
  }

  return (
    <div className="space-y-4">
      <form method="post" onSubmit={(e) => void create(e)} className="card space-y-3 p-5!">
        <label className="block text-sm text-muted">
          Key name
          <Input name="name" className="mt-1" placeholder="Production server" required />
        </label>
        <Button type="submit" size="sm" disabled={pending}>
          Create key
        </Button>
      </form>
      <Status result={result} />

      {issued && (
        <div role="alert" className="card space-y-3 border-accent/50! p-5!">
          <p className="font-semibold">Copy this key now. It will not be shown again.</p>
          <code className="block rounded-lg bg-black/40 p-3 text-sm break-all">{issued}</code>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => void navigator.clipboard.writeText(issued).then(() => setCopied(true))}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIssued(undefined)}>
              I have saved it
            </Button>
          </div>
        </div>
      )}

      {keys.length === 0 && <p className="card text-muted">No keys in this project yet.</p>}
      <ul className="space-y-3">
        {keys.map((key) => {
          const { label, usable } = state(key, now);
          return (
            <li key={key.id} className="card space-y-2 p-4!">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{key.name}</h2>
                <span className={usable ? 'text-sm text-accent' : 'text-sm text-muted-2'}>
                  {label}
                </span>
              </div>
              <p className="text-sm text-muted">
                <code>{key.prefix}…</code> · created {date(key.createdAt)} UTC ·{' '}
                {key.lastUsedAt ? `last used ${date(key.lastUsedAt)} UTC` : 'never used'}
              </p>
              {usable && (
                <div className="flex flex-wrap gap-2">
                  {(!key.replacedById ||
                    keys.some((k) => k.id === key.replacedById && k.revokedAt)) && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        void issue(
                          'Key rotated. The old one works for 24 more hours.',
                          `${base}/${key.id}/rotate`,
                          {
                            graceHours: 24,
                          },
                        )
                      }
                    >
                      Rotate
                    </Button>
                  )}
                  {confirming === key.id ? (
                    <>
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() => void run('Key revoked.', 'DELETE', `${base}/${key.id}`)}
                      >
                        Revoke now, breaks callers
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setConfirming(undefined)}>
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setConfirming(key.id)}>
                      Revoke
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
