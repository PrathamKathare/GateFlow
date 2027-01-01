/** Every outside link and measured figure on the landing page lives here. */
export const LINKS = {
  site: 'https://gate-flow-kappa.vercel.app',
  github: 'https://github.com/PrathamKathare/GateFlow',
  dashboard: '/dashboard',
};

// From docs/testing.md. Two separate k6 runs on one laptop: change them only after re-measuring.
export const BENCHMARK = {
  sent: 5000,
  admitted: 1000,
  users: 100,
  requestsPerSecond: '~1,800',
  p95: '37 ms',
  failures: '0',
};
