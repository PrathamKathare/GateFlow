'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { Api } from '@/lib/projects';

const select = 'rounded-lg border border-line-strong bg-bg-2 px-2 py-1.5 text-ink';

export function AnalyticsControls({
  projectId,
  apis,
  apiId,
  range,
}: {
  projectId: string;
  apis: Api[];
  apiId: string;
  range: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // Gateways report every 10 seconds, so there is no point asking more often.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 15_000);
    return () => clearInterval(timer);
  }, [router]);

  function show(next: { range?: string; api?: string }) {
    const query = new URLSearchParams({ project: projectId, range: next.range ?? range });
    const api = next.api ?? apiId;
    if (api) query.set('api', api);
    router.push(`${pathname}?${query.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
      <label className="flex items-center gap-2">
        Period
        <select className={select} value={range} onChange={(e) => show({ range: e.target.value })}>
          <option value="1h">Last hour</option>
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
        </select>
      </label>
      <label className="flex items-center gap-2">
        API
        <select className={select} value={apiId} onChange={(e) => show({ api: e.target.value })}>
          <option value="">All APIs</option>
          {apis.map((api) => (
            <option key={api.id} value={api.id}>
              {api.name}
            </option>
          ))}
        </select>
      </label>
      <span>Updates every 15 s</span>
    </div>
  );
}
