import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const apiUrl = process.env['API_URL'] ?? 'http://localhost:4000';

/**
 * Reads from the API in a server component, as the current visitor. The API decides
 * who that is. A failure throws, so an outage is not mistaken for being signed out.
 */
export async function serverGet<T>(path: string): Promise<T> {
  const res = await fetch(`${apiUrl}/api${path}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: 'no-store',
  });
  if (res.status === 401) redirect('/login');
  if (!res.ok) throw new Error(`Management API returned ${String(res.status)}`);
  return (await res.json()) as T;
}

export const requireUser = async (): Promise<{ id: string; email: string }> =>
  (await serverGet<{ user: { id: string; email: string } }>('/auth/me')).user;
