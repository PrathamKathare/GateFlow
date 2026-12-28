import Link from 'next/link';
import { Playground } from '@/components/dashboard/playground';
import { loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'Playground' };

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const { project, apis } = await loadWorkspace(searchParams);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Playground</h1>
      <p className="text-sm text-muted">
        Sends real requests through your gateway. They count towards your limits and analytics.
      </p>
      {project && apis.length > 0 ? (
        <Playground key={project.id} projectId={project.id} apis={apis} />
      ) : (
        <p className="card text-muted">
          <Link className="text-accent" href="/dashboard/apis">
            Register an API
          </Link>{' '}
          first.
        </p>
      )}
    </div>
  );
}
