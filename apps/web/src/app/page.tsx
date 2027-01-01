import type { Metadata } from 'next';
import { IBM_Plex_Mono, Space_Grotesk } from 'next/font/google';
import { GateflowHome } from '@/features/gateflow/home';
import '@/features/gateflow/styles/theme.css';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--gf-display' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--gf-mono' });

const title = 'GateFlow: every request meets the gate';
const description =
  'A distributed API gateway with five rate-limiting algorithms and one shared limit, enforced atomically in Redis.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: { title, description, url: '/', type: 'website' },
};

export default function HomePage() {
  return (
    <div className={`theme-gateflow ${display.variable} ${mono.variable}`}>
      <a className="gateflow-skip" href="#gateflow-main">
        Skip to content
      </a>
      <GateflowHome />
    </div>
  );
}
