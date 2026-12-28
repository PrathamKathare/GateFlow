import Link from 'next/link';
import { ApisManager } from '@/components/dashboard/apis-manager';
import { loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'APIs' };

// The address customers use, which in production differs from the internal one.
const gatewayUrl =
  process.env['PUBLIC_GATEWAY_URL'] ?? process.env['GATEWAY_URL'] ?? 'http://localhost:8088';

export default async function ApisPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const { project, apis } = await loadWorkspace(searchParams);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">APIs</h1>
      {project ? (
        // The key resets form state when the selected project changes.
        <ApisManager key={project.id} projectId={project.id} apis={apis} gatewayUrl={gatewayUrl} />
      ) : (
        <p className="card text-muted">
          <Link className="text-accent" href="/dashboard/projects">
            Create a project
          </Link>{' '}
          before registering an API.
        </p>
      )}
    </div>
  );
}
