import Link from 'next/link';
import { KeysManager } from '@/components/dashboard/keys-manager';
import { loadKeys, loadWorkspace } from '@/lib/projects';

export const metadata = { title: 'API keys' };

export default async function KeysPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const { project } = await loadWorkspace(searchParams);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">API keys</h1>
      {project ? (
        // The key resets a shown secret when the selected project changes.
        <KeysManager key={project.id} projectId={project.id} {...await loadKeys(project.id)} />
      ) : (
        <p className="card text-muted">
          <Link className="text-accent" href="/dashboard/projects">
            Create a project
          </Link>{' '}
          before creating a key.
        </p>
      )}
    </div>
  );
}
