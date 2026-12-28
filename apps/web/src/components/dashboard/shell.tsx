'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoutButton } from '@/components/logout-button';
import { Brand } from '@/components/site';
import type { Project } from '@/lib/projects';
import { cn } from '@/lib/utils';

const links = [
  ['/dashboard', 'Overview'],
  ['/dashboard/apis', 'APIs'],
  ['/dashboard/keys', 'API keys'],
  ['/dashboard/limits', 'Rate limits'],
  ['/dashboard/projects', 'Projects'],
] as const;
const upcoming = ['Analytics'];

export function Shell({
  projects,
  email,
  children,
}: {
  projects: Project[];
  email: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const selected = useSearchParams().get('project');
  const current = projects.find((p) => p.id === selected) ?? projects[0];
  const query = current ? `?project=${current.id}` : '';

  return (
    <div className="min-h-screen md:grid md:grid-cols-[13rem_1fr]">
      <aside className="border-b border-line bg-bg-2 p-4 md:border-r md:border-b-0">
        <Brand />
        <nav aria-label="Dashboard" className="mt-5 flex flex-wrap gap-1 md:flex-col">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={`${href}${query}`}
              aria-current={pathname === href ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3 py-2 text-sm text-muted hover:text-ink',
                pathname === href && 'bg-white/8 text-ink',
              )}
            >
              {label}
            </Link>
          ))}
          {upcoming.map((label) => (
            <span key={label} className="px-3 py-2 text-sm text-muted-2 max-md:hidden">
              {label} <span className="text-xs">(soon)</span>
            </span>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          {current ? (
            <label className="flex items-center gap-2 text-sm text-muted">
              Project
              <select
                className="rounded-lg border border-line-strong bg-bg-2 px-2 py-1.5 text-ink"
                value={current.id}
                onChange={(e) => {
                  router.push(`${pathname}?project=${e.target.value}`);
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="text-sm text-muted">No project yet</span>
          )}
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted max-sm:hidden">{email}</span>
            <LogoutButton />
          </div>
        </header>
        <main className="max-w-4xl p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
