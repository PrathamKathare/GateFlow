import type { ReactNode } from 'react';
import { SiteFooter, SiteNav } from '@/components/site';

export function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SiteNav />
      <main className="page-width min-h-[60vh] max-w-2xl! py-20">
        <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
        <div className="mt-6 space-y-4 text-muted">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
