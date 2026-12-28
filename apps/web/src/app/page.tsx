import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AscendEffects } from '@/components/ascend/effects';
import { icons } from '@/components/ascend/icons';
import './ascend.css';

// Layout and motion follow the Ascend template; the words describe GateFlow.

/** Props for an element that fades up, `ms` after it comes into view. */
const reveal = (ms = 0) => ({
  'data-reveal': true,
  style: { '--rd': `${String(ms)}ms` } as CSSProperties,
});

const technologies = ['Next.js', 'Express', 'Redis', 'PostgreSQL', 'FastAPI', 'Docker'];

const features = [
  [
    icons.workflow,
    'Clever policies',
    'Set limits per route, method or key, with one clear rule deciding which policy applies.',
  ],
  [
    icons.analytics,
    'Live analytics',
    'Charts turn raw traffic into the numbers that tell you what to do next.',
  ],
  [
    icons.leads,
    'Seamless keys',
    'Issue, rotate and revoke API keys. Only their hashes are stored — no leak, no lag.',
  ],
  [
    icons.bolt,
    'Instant changes',
    'New limits and revoked keys reach every gateway in moments, with no redeploy.',
  ],
  [
    icons.shield,
    'Secure by default',
    'Protected sessions, ownership checks and defences against unsafe upstreams baked in.',
  ],
  [
    icons.globe,
    'Shared everywhere',
    'Every gateway instance counts against one limit, wherever a request lands.',
  ],
] as const;

const bars = [62, 88, 47, 95, 71, 80, 58];
const rows = [
  ['GET /products', 90],
  ['GET /orders', 72],
  ['POST /orders', 48],
  ['GET /users', 34],
] as const;
// Each figure was measured or is a property of the code.
const stats = [
  ['5', 'Rate-limiting algorithms'],
  ['3', 'Gateways sharing one limit'],
  ['0', 'Extra requests in a 300-request burst test'],
  ['10s', 'Reporting interval for analytics'],
] as const;

const Brand = () => (
  <Link href="/" className="brand">
    <span aria-hidden className="brand-mark">
      ▲
    </span>
    GateFlow
  </Link>
);

export default function HomePage() {
  return (
    <div className="ascend">
      <AscendEffects />
      <div className="page" id="top">
        <header className="hero">
          <nav className="nav" aria-label="Main">
            <Brand />
            <div className="nav-links">
              <a href="#features">Features</a>
              <a href="#solutions">Solutions</a>
              <a href="#cta">Get started</a>
              <Link href="/about">About</Link>
            </div>
            <Link className="btn btn-ghost" href="/signup">
              Sign Up
            </Link>
          </nav>
          <div className="hero-inner">
            <h1 className="hero-title" {...reveal(60)}>
              Scale Smarter,
              <br />
              Not <em>Harder</em>
            </h1>
            <p className="hero-sub" {...reveal(180)}>
              Drive your API traffic forward with distributed rate limiting, API keys, and live
              analytics — all in one immersive command center.
            </p>
            <div className="hero-actions" {...reveal(300)}>
              <Link className="btn btn-primary" href="/signup">
                Start Free Right Now {icons.arrow}
              </Link>
              <Link className="btn btn-outline" href="/login">
                Sign In
              </Link>
            </div>
          </div>
        </header>
        <div className="logos" {...reveal(420)}>
          <p className="logos-label">Built with proven technology</p>
          <div className="logos-row">
            {technologies.map((name) => (
              <span key={name} className="logo">
                {name}
              </span>
            ))}
          </div>
        </div>

        <section className="section features" id="features">
          <div className="section-head">
            <span className="eyebrow" {...reveal()}>
              Everything in orbit
            </span>
            <h2 {...reveal(80)}>One platform to run all of your API traffic</h2>
            <p {...reveal(160)}>
              Stop stitching tools together. GateFlow unifies routing, rate limiting, and insight
              into a single surface your whole team actually enjoys using.
            </p>
          </div>
          <div className="feature-grid">
            {features.map(([icon, title, text], i) => (
              <article key={title} className="card" {...reveal(i * 90)}>
                <div className="card-icon">{icon}</div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section showcase" id="solutions">
          <div className="showcase-grid">
            <div className="showcase-copy">
              <span className="eyebrow" {...reveal()}>
                Built for momentum
              </span>
              <h2 {...reveal(90)}>See your traffic move in real time</h2>
              <p {...reveal(180)}>
                Every route, every limit, every millisecond — charted as it happens. GateFlow gives
                operators the altitude to spot what’s working and the controls to act instantly.
              </p>
              <div {...reveal(270)}>
                <Link className="btn btn-primary" href="/signup">
                  Explore the platform {icons.arrow}
                </Link>
              </div>
            </div>
            <div className="dashboard" {...reveal(160)}>
              <div className="dash-top">
                <span>Traffic · Last hour</span>
                <span className="dash-live">
                  <i />
                  Sample data
                </span>
              </div>
              <div className="dash-bars">
                {bars.map((height, i) => (
                  <span
                    key={height}
                    className="dash-bar"
                    style={{
                      height: `${String(height)}%`,
                      animationDelay: `${String(i * 90)}ms`,
                    }}
                  />
                ))}
              </div>
              <div className="dash-rows">
                {rows.map(([label, width]) => (
                  <div key={label} className="dash-row">
                    <span>{label}</span>
                    <span className="dash-track">
                      <span
                        className="dash-fill"
                        style={{ '--w': `${String(width)}%` } as CSSProperties}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="stats">
            {stats.map(([value, label], i) => (
              <div key={label} className="stat" {...reveal(i * 80)}>
                <span className="stat-value">{value}</span>
                <span className="stat-label">{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="section cta" id="cta">
          <div className="cta-card">
            <span className="eyebrow" {...reveal(60)}>
              Ready when you are
            </span>
            <h2 {...reveal(140)}>Put your API on a new trajectory</h2>
            <p {...reveal(220)}>
              Set up in minutes. No credit card. Register your first API and put GateFlow in front
              of it.
            </p>
            <div className="hero-actions" {...reveal(300)}>
              <Link className="btn btn-primary" href="/signup">
                Start Free Right Now {icons.arrow}
              </Link>
              <Link className="btn btn-outline" href="/login">
                Sign In
              </Link>
            </div>
          </div>
          <footer className="footer">
            <div className="footer-brand">
              <Brand />
              <p>The traffic command center for ambitious APIs.</p>
            </div>
            <div className="footer-cols">
              <div className="footer-col">
                <h4>Product</h4>
                <a href="#features">Features</a>
                <a href="#solutions">Solutions</a>
                <a href="#cta">Get started</a>
                <Link href="/docs">Docs</Link>
              </div>
              <div className="footer-col">
                <h4>Company</h4>
                <Link href="/about">About</Link>
                <Link href="/login">Sign In</Link>
                <Link href="/signup">Sign Up</Link>
              </div>
              <div className="footer-col">
                <h4>Legal</h4>
                <Link href="/privacy">Privacy</Link>
                <Link href="/terms">Terms</Link>
              </div>
            </div>
          </footer>
          <p className="copyright">
            © {new Date().getFullYear()} GateFlow — Built among the stars.
          </p>
        </section>
      </div>
    </div>
  );
}
