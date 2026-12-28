import { ProjectsManager } from '@/components/dashboard/projects-manager';
import type { Project } from '@/lib/projects';
import { serverGet } from '@/lib/session';

export const metadata = { title: 'Projects' };

export default async function ProjectsPage() {
  const { projects } = await serverGet<{ projects: Project[] }>('/projects');
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Projects</h1>
      <ProjectsManager projects={projects} />
    </div>
  );
}
