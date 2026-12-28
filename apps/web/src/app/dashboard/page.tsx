import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'Overview' };

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const { projects, project, apis } = await loadWorkspace(searchParams);
  const cards = [
    ['Projects', projects.length],
    ['APIs in this project', apis.length],
    ['Enabled APIs', apis.filter((api) => api.enabled).length],
  ] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{project ? project.name : 'Welcome to GateFlow'}</h1>
      <dl className="grid gap-3 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="card p-4!">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm">
          <Link href={project ? `/dashboard/apis?project=${project.id}` : '/dashboard/projects'}>
            {project ? 'Register an API' : 'Create your first project'}
          </Link>
        </Button>
      </div>
      <section className="card p-5!">
        <h2 className="font-semibold">Traffic and gateway health</h2>
        <p className="mt-2 text-sm text-muted">
          <Link
            className="text-accent"
            href={`/dashboard/analytics${project ? `?project=${project.id}` : ''}`}
          >
            Open analytics
          </Link>{' '}
          to see requests, rate limiting, latency and whether the gateway is healthy.
        </p>
      </section>
    </div>
  );
}
