import Link from 'next/link';
import { LimitsManager } from '@/components/dashboard/limits-manager';
import { loadKeys, loadPolicies, loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'Rate limits' };

export default async function LimitsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; api?: string }>;
}) {
  const { project, apis } = await loadWorkspace(searchParams);
  const wanted = (await searchParams).api;
  const api = apis.find((a) => a.id === wanted) ?? apis[0];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Rate limits</h1>
      {project && api ? (
        <LimitsManager
          key={api.id}
          projectId={project.id}
          apis={apis}
          apiId={api.id}
          keys={(await loadKeys(project.id)).keys}
          policies={await loadPolicies(project.id, api.id)}
        />
      ) : (
        <p className="card text-muted">
          <Link className="text-accent" href="/dashboard/apis">
            Register an API
          </Link>{' '}
          before adding a rate limit.
        </p>
      )}
    </div>
  );
}
