import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-[0.14em]">
      <span aria-hidden className="text-sm text-accent">
        ▲
      </span>
      GateFlow
    </Link>
  );
}

export function SiteNav() {
  return (
    <nav aria-label="Main" className="page-width flex items-center justify-between gap-4 py-5">
      <Brand />
      <div className="hidden gap-8 text-sm text-muted md:flex">
        <a className="hover:text-ink" href="/#features">
          Features
        </a>
        <a className="hover:text-ink" href="/#platform">
          Platform
        </a>
        <a className="hover:text-ink" href="/#architecture">
          Architecture
        </a>
      </div>
      <div className="flex items-center gap-3">
        <Link className="text-sm text-muted hover:text-ink" href="/login">
          Sign in
        </Link>
        <Button asChild variant="outline" size="sm">
          <Link href="/signup">Get started</Link>
        </Button>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="page-width border-t border-line py-12 text-sm text-muted">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <Brand />
        <div className="flex flex-wrap gap-6">
          <a href="/#features">Features</a>
          <a href="/#architecture">Architecture</a>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>
      <p className="mt-8 text-muted-2">GateFlow is a learning project in active development.</p>
    </footer>
  );
}
