import Link from 'next/link';
import { AnalyticsControls } from '@/components/dashboard/analytics-controls';
import { TrafficCharts } from '@/components/dashboard/traffic-charts';
import { gatewayHealth } from '@/lib/gateway';
import { formatTime, OUTCOMES } from '@/lib/outcomes';
import { loadAnalytics, loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'Analytics' };

const count = (n: number) => n.toLocaleString('en-US');
const ms = (n: number | null) => (n === null ? '–' : `${count(n)} ms`);

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; api?: string; range?: string }>;
}) {
  const { project, apis } = await loadWorkspace(searchParams);
  const query = await searchParams;
  const range = query.range === '24h' || query.range === '7d' ? query.range : '1h';
  const apiId = apis.find((a) => a.id === query.api)?.id ?? '';

  if (!project) {
    return (
      <p className="card text-muted">
        <Link className="text-accent" href="/dashboard/projects">
          Create a project
        </Link>{' '}
        to see its traffic.
      </p>
    );
  }

  const [data, health] = await Promise.all([
    loadAnalytics(project.id, range, apiId),
    gatewayHealth(),
  ]);
  const t = data.totals;
  const tiles = [
    ['Requests', count(t.total)],
    ['Successful', count(t.ok)],
    ['Rate limited', count(t.limited)],
    ['Server error rate', t.errorRate === null ? '–' : `${(t.errorRate * 100).toFixed(1)}%`],
    ['Peak requests/s', t.peakPerSecond.toFixed(t.peakPerSecond < 10 ? 2 : 0)],
    ['Average latency', ms(t.averageMs)],
    ['p95 latency', ms(t.p95Ms)],
    ['p99 latency', ms(t.p99Ms)],
  ] as const;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Analytics</h1>
      <AnalyticsControls projectId={project.id} apis={apis} apiId={apiId} range={range} />

      <p className="text-sm">
        <span className={health.status === 'ok' ? 'text-accent' : 'text-red-300'}>
          ● Gateway {health.status === 'ok' ? 'healthy' : health.status}
        </span>
        <span className="text-muted">
          {Object.entries(health.checks)
            .map(([name, state]) => ` · ${name} ${state}`)
            .join('')}
        </span>
      </p>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="card p-4!">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {t.total === 0 ? (
        <p className="card text-muted">
          No traffic in this period. Send a request through the gateway; it appears within about 15
          seconds.
        </p>
      ) : (
        <>
          <TrafficCharts data={data} />
          <section className="card overflow-x-auto p-4!">
            <h2 className="font-semibold">Top routes</h2>
            <table className="mt-2 w-full text-left text-sm tabular-nums">
              <thead className="text-muted">
                <tr>
                  {['API', 'Route', 'Requests', 'Rate limited', 'Errors', 'Average'].map((h) => (
                    <th key={h} className="py-1 pr-4 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.routes.map((r) => (
                  <tr key={`${r.api} ${r.route}`} className="border-t border-line">
                    <td className="py-1 pr-4">{r.api}</td>
                    <td className="py-1 pr-4">
                      <code>{r.route}</code>
                    </td>
                    <td className="py-1 pr-4">{count(r.requests)}</td>
                    <td className="py-1 pr-4">{count(r.limited)}</td>
                    <td className="py-1 pr-4">{count(r.errors)}</td>
                    <td className="py-1 pr-4">{ms(r.averageMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <details className="card overflow-x-auto p-4!">
            <summary className="cursor-pointer font-semibold">Chart data as a table</summary>
            <table className="mt-2 w-full text-left text-sm tabular-nums">
              <thead className="text-muted">
                <tr>
                  {['Time (UTC)', ...OUTCOMES.map((o) => o.label), 'p95'].map((h) => (
                    <th key={h} className="py-1 pr-4 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.series
                  .filter((p) => OUTCOMES.some((o) => p[o.key] > 0))
                  .map((p) => (
                    <tr key={p.time} className="border-t border-line">
                      <td className="py-1 pr-4">{formatTime(p.time, data.range)}</td>
                      {OUTCOMES.map((o) => (
                        <td key={o.key} className="py-1 pr-4">
                          {count(p[o.key])}
                        </td>
                      ))}
                      <td className="py-1 pr-4">{ms(p.p95Ms)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </div>
  );
}
