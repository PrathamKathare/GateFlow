import { Suspense, type ReactNode } from 'react';
import { Shell } from '@/components/dashboard/shell';
import type { Project } from '@/lib/projects';
import { requireUser, serverGet } from '@/lib/session';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { projects } = await serverGet<{ projects: Project[] }>('/projects');
  return (
    <Suspense>
      <Shell projects={projects} email={user.email}>
        {children}
      </Shell>
    </Suspense>
  );
}
