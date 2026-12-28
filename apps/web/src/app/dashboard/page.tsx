import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { gatewayHealth } from '@/lib/gateway';
import { loadAnalytics, loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'Overview' };

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const { project, apis } = await loadWorkspace(searchParams);
  if (!project) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Welcome to GateFlow</h1>
        <Button asChild size="sm">
          <Link href="/dashboard/projects">Create your first project</Link>
        </Button>
      </div>
    );
  }

  const [data, health] = await Promise.all([loadAnalytics(project.id, '1h', ''), gatewayHealth()]);
  const query = `?project=${project.id}`;
  const cards = [
    ['Enabled APIs', `${String(apis.filter((a) => a.enabled).length)} of ${String(apis.length)}`],
    ['Requests, last hour', data.totals.total.toLocaleString('en-US')],
    ['Rate limited, last hour', data.totals.limited.toLocaleString('en-US')],
    ['Gateway', health.status === 'ok' ? 'Healthy' : health.status],
  ] as const;
  const actions = [
    ['/dashboard/apis', 'Register an API'],
    ['/dashboard/keys', 'Create a key'],
    ['/dashboard/limits', 'Set a limit'],
    ['/dashboard/playground', 'Try a request'],
  ] as const;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{project.name}</h1>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label} className="card p-4!">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        {actions.map(([href, label], i) => (
          <Button key={href} asChild size="sm" variant={i === 0 ? 'primary' : 'outline'}>
            <Link href={`${href}${query}`}>{label}</Link>
          </Button>
        ))}
      </div>
      <section className="card p-4!">
        <h2 className="font-semibold">Busiest routes, last hour</h2>
        {data.routes.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No traffic yet.</p>
        ) : (
          <ul className="mt-2 text-sm">
            {data.routes.slice(0, 5).map((r) => (
              <li
                key={`${r.api} ${r.route}`}
                className="flex justify-between gap-3 border-t border-line py-1.5"
              >
                <span className="min-w-0 truncate">
                  {r.api} <code className="text-muted">{r.route}</code>
                </span>
                <span className="tabular-nums">{r.requests.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ul>
        )}
        <Link
          className="mt-3 inline-block text-sm text-accent"
          href={`/dashboard/analytics${query}`}
        >
          Open analytics
        </Link>
      </section>
    </div>
  );
}
