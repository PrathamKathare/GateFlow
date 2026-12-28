'use client';

import { useActionState, useState } from 'react';
import { sendThroughGateway, type PlaygroundResult } from '@/app/dashboard/playground/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Api } from '@/lib/projects';

const field = 'h-11 w-full rounded-xl border border-line-strong bg-bg-2 px-3 text-ink';

export function Playground({ projectId, apis }: { projectId: string; apis: Api[] }) {
  const [result, action, pending] = useActionState<PlaygroundResult, FormData>(
    sendThroughGateway,
    {},
  );
  // Controlled, so the values survive a submission.
  const [form, setForm] = useState({
    api: apis[0]?.id ?? '',
    method: 'GET',
    path: '/products',
    key: '',
    body: '',
  });
  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (e: { target: { value: string } }) => {
      setForm({ ...form, [name]: e.target.value });
    },
  });

  return (
    <div className="space-y-4">
      <form action={action} className="card space-y-3 p-4!">
        <input type="hidden" name="project" value={projectId} />
        <label className="block text-sm text-muted">
          API
          <select className={field} {...bind('api')}>
            {apis.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <label className="block text-sm text-muted">
            Method
            <select className={field} {...bind('method')}>
              {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-muted">
            Path
            <Input required {...bind('path')} />
          </label>
        </div>
        <label className="block text-sm text-muted">
          API key (used for this request only, never saved)
          <Input type="password" autoComplete="off" {...bind('key')} />
        </label>
        {form.method !== 'GET' && (
          <label className="block text-sm text-muted">
            JSON body
            <textarea className={`${field} h-24 py-2 font-mono text-sm`} {...bind('body')} />
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" name="times" value="1" disabled={pending}>
            Send
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            name="times"
            value="20"
            disabled={pending}
          >
            Send 20 at once
          </Button>
        </div>
      </form>

      <div aria-live="polite" className="space-y-3">
        {result.error && <p className="card p-4! text-red-300">{result.error}</p>}
        {result.last && (
          <section className="card space-y-2 p-4!">
            <h2 className="font-semibold">
              {Object.entries(result.statuses ?? {})
                .map(([status, n]) => `${String(n)} × ${status}`)
                .join(', ')}
            </h2>
            <p className="text-sm text-muted">
              Showing one {result.last.status} response, {result.last.ms} ms
            </p>
            <pre className="overflow-x-auto text-xs text-muted">
              {result.last.headers.map(([name, value]) => `${name}: ${value}`).join('\n')}
            </pre>
            <pre className="max-h-80 overflow-auto rounded-lg bg-black/30 p-3 text-xs">
              {result.last.body || '(empty body)'}
            </pre>
          </section>
        )}
      </div>
    </div>
  );
}
