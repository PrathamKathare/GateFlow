import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { LINKS } from '@/features/gateflow/config';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  // Social preview images need absolute addresses.
  metadataBase: new URL(LINKS.site),
  title: { default: 'GateFlow: API gateway and rate limiting', template: '%s · GateFlow' },
  description: 'A distributed API gateway with rate limiting, API keys and traffic analytics.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
