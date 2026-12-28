import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const apiUrl = process.env['API_URL'] ?? 'http://localhost:4000';

/**
 * For server components. The API decides who the user is; the web app only asks.
 * An API failure throws, so an outage is not mistaken for being signed out.
 */
export async function requireUser(): Promise<{ id: string; email: string }> {
  const res = await fetch(`${apiUrl}/api/auth/me`, {
    headers: { cookie: (await cookies()).toString() },
    cache: 'no-store',
  });
  if (res.status === 401) redirect('/login');
  if (!res.ok) throw new Error(`Management API returned ${String(res.status)}`);
  const body = (await res.json()) as { user: { id: string; email: string } };
  return body.user;
}
