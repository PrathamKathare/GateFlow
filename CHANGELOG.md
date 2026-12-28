# Changelog

## Unreleased
### 2026-12-28
- Added initial planning and project documentation. No application code yet.
- Set up the Git repository, pnpm workspace, TypeScript, lint, format, test tooling and Docker Compose.
- Added the management API foundation: config validation, common error format, request IDs, redacted structured logs, liveness and readiness endpoints, Prisma and Redis connections.
- Added users and sessions tables, signup, login, logout, `me`, CSRF protection, auth rate limits and integration tests.
