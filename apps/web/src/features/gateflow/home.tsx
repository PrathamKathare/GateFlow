import type { AlgorithmName } from '@gateflow/rate-limiter';
import { luaScripts } from '@gateflow/rate-limiter/lua';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { Hero } from './components/hero';
import { Inspector } from './components/inspector';
import { Playground } from './components/playground';
import { ScrollStory } from './components/scroll-story';
import { Telemetry } from './components/telemetry';
import { LINKS } from './config';
import { luaExcerpt } from './lib/lua-excerpt';
import { algorithmNames } from './lib/simulation';

const Logo = () => (
  <Link className="gateflow-logo" href="/">
    <span aria-hidden="true" />
    GateFlow
  </Link>
);

export function GateflowHome() {
  // Read on the server from the scripts the gateway really runs.
  const scripts = Object.fromEntries(
    algorithmNames.map((name) => [name, luaExcerpt(luaScripts[name])]),
  ) as Record<AlgorithmName, string>;

  return (
    <>
      <header className="gateflow-nav">
        <Logo />
        <nav aria-label="Main">
          <a href="#gateflow-system">System</a>
          <a href="#gateflow-simulator">Simulator</a>
          <a href="#gateflow-results">Results</a>
          <Link href="/docs">Docs</Link>
          <Link className="gateflow-nav-cta" href="/login">
            Sign in
          </Link>
        </nav>
      </header>
      <main id="gateflow-main">
        <Hero />
        <ScrollStory />
        <Playground scripts={scripts} />
        <Telemetry />
        <Inspector />
        <section className="gateflow-final">
          <h2>Go on. Try to get past it.</h2>
          <div className="gateflow-actions">
            <a className="gateflow-button" href={LINKS.github}>
              GitHub <ArrowUpRight size={16} />
            </a>
            <Link className="gateflow-link" href={LINKS.dashboard}>
              Open the dashboard <ArrowUpRight size={14} />
            </Link>
          </div>
          <p>Built by Pratham S Kathare</p>
        </section>
      </main>
      <footer className="gateflow-footer">
        <nav aria-label="Footer">
          <Link href="/about">About</Link>
          <Link href="/docs">Docs</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/signup">Sign up</Link>
          <a href="#gateflow-main">Back to top</a>
        </nav>
        <p>Visual foundation adapted from Relay by Somnath Khadanga (MIT).</p>
      </footer>
    </>
  );
}
