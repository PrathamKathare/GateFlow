import type { NextConfig } from 'next';

const apiUrl = process.env['API_URL'] ?? 'http://localhost:4000';

// The planet's models and Google's Draco decoder are the only other origins the page needs.
const assets = 'https://api.getlayers.ai https://www.gstatic.com';
const dev = process.env['NODE_ENV'] !== 'production';
const csp = [
  "default-src 'self'",
  // Next.js emits inline scripts; a per-request nonce would make every page dynamic.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://www.gstatic.com${dev ? " 'unsafe-eval'" : ''}`,
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data: ${assets}${dev ? ' ws:' : ''}`,
  "img-src 'self' data: blob: https://api.getlayers.ai",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  // The browser only ever talks to this origin, so cookies stay first-party and no CORS is needed.
  rewrites: () => Promise.resolve([{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]),
  headers: () =>
    Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]),
};

export default config;
