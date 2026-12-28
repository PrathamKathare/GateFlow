import { ChartColumn, Gauge, KeyRound, Route, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { Fragment, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';

const delay = (ms: number) => ({ '--delay': `${String(ms)}ms` }) as CSSProperties;

export function Hero() {
  return (
    <header className="relative overflow-hidden">
      <div aria-hidden className="stars absolute inset-0" />
      <div className="page-width relative pt-20 pb-16 text-center sm:pt-28">
        <p className="eyebrow enter">Distributed API gateway · In development</p>
        <h1
          className="enter mx-auto mt-5 max-w-[15ch] text-4xl leading-[1.04] font-extrabold tracking-tight sm:text-6xl"
          style={delay(60)}
        >
          Control Your APIs. Scale <span className="accent-text">Without Limits.</span>
        </h1>
        <p className="enter mx-auto mt-6 max-w-xl text-lg text-muted" style={delay(180)}>
          One API gateway for distributed rate limiting, traffic control, API security and real-time
          observability.
        </p>
        <div className="enter mt-9 flex flex-wrap justify-center gap-3" style={delay(300)}>
          <Button asChild>
            <Link href="/signup">Get started</Link>
          </Button>
          <Button asChild variant="outline">
            <a href="#platform">Explore the platform</a>
          </Button>
        </div>
      </div>
      <div aria-hidden className="relative h-40 sm:h-56">
        <div className="horizon absolute top-8 left-1/2 -translate-x-1/2" />
      </div>
    </header>
  );
}

const features = [
  [
    Gauge,
    'Distributed rate limiting',
    'Five algorithms, with counters shared across every gateway instance through Redis.',
  ],
  [
    Route,
    'API gateway',
    'Route requests to your upstream services, with timeouts and clear errors.',
  ],
  [KeyRound, 'API key management', 'Issue, rotate and revoke keys. Only their hashes are stored.'],
  [
    SlidersHorizontal,
    'Dynamic rate policies',
    'Set limits per API, route or client, and change them without redeploying.',
  ],
  [
    ChartColumn,
    'Traffic analytics',
    'See request volume, rejections, latency percentiles and error rates.',
  ],
  [
    ShieldCheck,
    'Security and access control',
    'Protected sessions, authorization checks and defences against unsafe upstreams.',
  ],
] as const;

export function Features() {
  return (
    <section id="features" className="page-width py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Features</p>
        <h2 className="heading">Everything between your client and your API</h2>
        <p className="mt-4 text-muted">
          What GateFlow is being built to do. Accounts work today; the rest is arriving in stages.
        </p>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([Icon, title, text]) => (
          <li key={title} className="card reveal">
            <Icon aria-hidden className="size-6 text-accent" strokeWidth={1.6} />
            <h3 className="mt-5 text-lg font-bold">{title}</h3>
            <p className="mt-2 text-[15px] text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const metrics = [
  ['Total requests', '1,284,390'],
  ['Requests / sec', '412'],
  ['Blocked', '9,127'],
  ['Average latency', '18 ms'],
  ['Error rate', '0.4%'],
] as const;
const routes = [
  ['GET /products', 58],
  ['POST /orders', 27],
  ['GET /users/:id', 15],
] as const;

export function Platform() {
  return (
    <section id="platform" className="page-width py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Platform preview</p>
        <h2 className="heading">See what your traffic is doing</h2>
      </div>
      <figure className="card reveal mt-14 !border-line-strong">
        <figcaption className="flex items-center justify-between gap-3">
          <span className="font-semibold">Traffic overview</span>
          <span className="rounded-full border border-amber-300/40 px-3 py-1 text-xs text-amber-200">
            Sample data, not live
          </span>
        </figcaption>
        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {metrics.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-black/25 p-4">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-8 text-sm text-muted">Traffic distribution</h3>
        <ul className="mt-3 space-y-3">
          {routes.map(([route, share]) => (
            <li key={route} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 text-sm">
              <code className="truncate text-muted">{route}</code>
              <span className="h-2 overflow-hidden rounded-full bg-white/5">
                <span className="block h-full bg-accent-2" style={{ width: `${String(share)}%` }} />
              </span>
              <span className="text-right tabular-nums">{share}%</span>
            </li>
          ))}
        </ul>
      </figure>
    </section>
  );
}

const steps = [
  'Client',
  'GateFlow gateway',
  'Authentication',
  'Redis rate limiter',
  'Upstream API',
];

export function Architecture() {
  return (
    <section id="architecture" className="page-width py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Architecture</p>
        <h2 className="heading">The path of one request</h2>
      </div>
      <ol className="reveal mt-14 flex flex-col items-center gap-2 lg:flex-row lg:justify-between">
        {steps.map((step, index) => (
          <Fragment key={step}>
            {index > 0 && (
              <li aria-hidden className="rotate-90 text-accent lg:rotate-0">
                →
              </li>
            )}
            <li className="rounded-xl border border-line-strong bg-glass px-5 py-4 text-center text-sm font-semibold">
              {step}
            </li>
          </Fragment>
        ))}
      </ol>
      <div className="card reveal mx-auto mt-10 max-w-xl text-center">
        <div className="grid grid-cols-3 gap-3 text-sm">
          {['Gateway A', 'Gateway B', 'Gateway C'].map((name) => (
            <div key={name} className="rounded-lg border border-line p-3">
              {name}
            </div>
          ))}
        </div>
        <p aria-hidden className="py-2 text-accent">
          ↓
        </p>
        <div className="rounded-lg border border-accent/40 p-3 text-sm font-semibold">
          One shared Redis
        </div>
        <p className="mt-4 text-sm text-muted">
          Every instance reads and updates the same counters, so a client cannot gain extra requests
          by hitting a different gateway.
        </p>
      </div>
    </section>
  );
}

export function CallToAction() {
  return (
    <section className="page-width py-24">
      <div className="card reveal mx-auto max-w-3xl !border-line-strong py-14 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Start with an account
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-muted">
          Create your account now. Registering and protecting your first API is the next milestone.
        </p>
        <Button asChild className="mt-8">
          <Link href="/signup">Create account</Link>
        </Button>
      </div>
    </section>
  );
}
