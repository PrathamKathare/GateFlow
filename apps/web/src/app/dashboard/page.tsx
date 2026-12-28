import { LogoutButton } from '@/components/logout-button';
import { Brand } from '@/components/site';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();
  return (
    <>
      <header className="page-width flex items-center justify-between py-5">
        <Brand />
        <LogoutButton />
      </header>
      <main className="page-width py-12">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-2 text-muted">Signed in as {user.email}.</p>
        <div className="card mt-8 text-muted">
          No projects yet. Project and API management arrive in the next phase.
        </div>
      </main>
    </>
  );
}
