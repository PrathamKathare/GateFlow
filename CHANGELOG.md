# Changelog

## Unreleased
### 2026-12-28
- New landing page ("mission control for API traffic"): 3D gate, architecture story, a simulator running the real algorithms, measured results and a request inspector. Replaces the Ascend page.
- Added initial planning and project documentation. No application code yet.
- Set up the Git repository, pnpm workspace, TypeScript, lint, format, test tooling and Docker Compose.
- Added the management API foundation: config validation, common error format, request IDs, redacted structured logs, liveness and readiness endpoints, Prisma and Redis connections.
- Added users and sessions tables, signup, login, logout, `me`, CSRF protection, auth rate limits and integration tests.
- Added the Next.js site: landing page, signup, sign-in, protected dashboard placeholder, and same-origin API proxy.
- Fixed: forged `X-Forwarded-For` headers could bypass login rate limits.
- Added projects and APIs with ownership checks, SSRF-safe upstream validation and the dashboard screens.
- Added the API gateway, route cache with live invalidation, sample FastAPI upstream and shared HTTP package.
- Added the five rate-limiting algorithms, a comparison script and `docs/rate-limiting.md`.
- Added Redis Lua limiters, gateway enforcement with rate-limit headers, per-API outage behaviour and a three-gateway cluster behind Nginx.
- Fixed: settings could not be changed during a Redis outage; Nginx dropped connections under bursts.
- Added API keys (create, rotate, revoke) and per-API rate-limit policies by route, method and key, with dashboard screens.
- Added traffic analytics: per-minute statistics from the gateway, an analytics page with charts and gateway health, and `scripts/send-traffic.mjs`.
- Rebuilt the landing page to follow the Ascend template, including the 3D planet.
- Added Prometheus metrics, a Grafana dashboard and OpenTelemetry traces.
- Hardening: failure limit, limited gateway database role, server deadlines, CSP, session cleanup, patched advisories.
- Added the playground, documentation page and a fuller dashboard overview.
- Added a Playwright end-to-end test and k6 load tests.
- Added production images, a Compose setup with HTTPS and a deployment guide.
- Added the README and interview guide; brought the documents up to date.
- Added free-hosting configuration (`render.yaml`) and guide.
