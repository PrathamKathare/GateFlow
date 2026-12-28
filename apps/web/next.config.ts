import type { NextConfig } from 'next';

const apiUrl = process.env['API_URL'] ?? 'http://localhost:4000';

const config: NextConfig = {
  // The browser only ever talks to this origin, so cookies stay first-party and no CORS is needed.
  rewrites: () => Promise.resolve([{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]),
  headers: () =>
    Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]),
};

export default config;
