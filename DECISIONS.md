# GateFlow: Decisions

D1 to D8 **accepted** by the developer on 2026-12-28.

## D1. pnpm workspaces
Why: strict dependency resolution catches undeclared imports, `workspace:*` links, fast shared store. Already installed (9.15.9).
Alternatives: npm workspaces (hoisting hides missing dependencies), Turborepo/Nx (add later only if builds become slow).

## D2. Separate gateway and management API processes
Why: different load, latency and failure needs. Cost: config must travel between them.

## D3. Gateway configuration
Gateway reads PostgreSQL (read-only role), caches in memory with a short TTL; management API publishes invalidations on Redis pub/sub.
Pub/sub can lose messages, so the TTL is the upper bound on staleness, including key revocation.
Alternatives: query per request (slow, DB becomes a hot dependency); config snapshots pushed to Redis (more moving parts); gateway calls management API (couples the data plane to the control plane).

## D4. Hashing
Passwords: Argon2id (slow by design, passwords are guessable).
API keys: long random value, stored as HMAC-SHA-256 with a server secret plus a visible prefix. Fast, indexable, and brute force is infeasible at that entropy.

## D5. Sessions
Opaque random token in an HttpOnly, Secure, SameSite cookie; hashed session row in PostgreSQL. Instantly revocable. Web proxies `/api` so the browser sees one origin; CSRF protection is still required.
Alternative: JWT (revocation needs extra state).

## D6. Time source for limits
Use Redis `TIME` inside Lua so gateway clock drift cannot change decisions.

## D7. Load balancer
Nginx only to spread traffic across several gateway instances (Phase 8). Not before.

## D8. No 3D globe initially
A static or CSS network visual for the hero. Revisit after the landing page works.

## D9. TypeScript 6.0, not 7
`typescript-eslint` 8.77 supports TypeScript below 6.1. Revisit when it supports 7.

## D10. Local ports and Redis memory policy
PostgreSQL is published on 5434 and Redis on 6380 (5432, 5433 and 6379 are used by other local services), bound to 127.0.0.1. Redis uses `noeviction` so memory pressure causes visible errors, not silently reset limits.

## D11. Prisma 7.10.1, not 8
Prisma 8 is a rebuilt product with different packages, and `@prisma/client` still tags 7 as latest. Use matched 7.10.1 with the `pg` driver adapter.

## D12. Authentication details
Sessions last 7 days, not extended on use. CSRF: SameSite=Lax, Origin check, JSON-only bodies.
Login limits: 30 per address and 5 per address+email in 15 minutes; fail closed if Redis is down.
Signup reports a taken email (409). This reveals that an account exists; hiding it needs email verification, which the project does not have.

## D13. Forwarded client addresses are not trusted by default
Next.js rewrites pass a client's `X-Forwarded-For` through, so trusting it let anyone reset rate limits.
`TRUST_PROXY=false` by default. Cost: behind the rewrite, all web users share one address, so the per-address limit is shared and someone could lock an account out for 15 minutes.
Deployment must put a proxy in front that overwrites the header (Phase 14).

## D14. Web design and auth calls
Ascend is a visual reference only (`docs/design/`): CSS horizon and stars, no 3D or smooth-scroll library, CSS scroll reveal.
The browser reaches the API through a same-origin Next.js rewrite; server components ask `/api/auth/me`.

## D15. Projects and APIs
Every query includes the owner; others' resources return 404. API slugs are generated (name plus random suffix) and globally unique, for gateway routing.
Limits: 20 projects per user, 50 APIs per project, 60 writes per minute. The two count limits are check-then-insert and can be slightly exceeded by simultaneous requests.

## D16. SSRF protection
`packages/shared/src/upstream.ts`: http/https only, no credentials, every resolved address must be public. `UPSTREAM_ALLOW_HOSTS` exempts exact host:port values for local development.
Saving-time checks do not stop DNS rebinding. The gateway must check the address again at connect time and must not follow redirects blindly (Phase 6).
