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

## D17. Gateway forwarding (port 8088; 8080 is taken on this machine)
- Node `http` directly: streaming, no automatic redirects, address check inside DNS lookup at connect time.
- Routes are `/<slug>/...`. Cache TTL 10 s, invalidated over Redis pub/sub; stale entries served for up to 5 minutes if PostgreSQL is unreachable (a change made just before an outage may be delayed that long).
- `cookie` and `set-cookie` are dropped, because all tenants share one hostname.
- One deadline covers the whole exchange, so long streaming responses are cut off. No WebSockets.
- No retries: repeating a non-idempotent request could apply it twice.
- Binds to 127.0.0.1 until API keys and rate limits exist.

## D18. `packages/http`
Logging, error handling and health endpoints shared by both services. Logs omit query strings and request headers.

## D19. Algorithm design
Pure functions with integer arithmetic; rejected requests consume nothing. Leaky bucket is the queue
(delaying) form, because the rejecting form decides the same as a token bucket.

## D20. Distributed limiting
- One Lua script per algorithm, using Redis `TIME`; a differential test keeps them equal to the pure functions.
- Until Phase 9: one policy from environment variables, counted per API and client address.
- Redis outage: per API, `reject` (default) or `allow`. Limiter calls time out after 250 ms and are never retried, to avoid counting twice.
- Management write limiter fails open (settings must be changeable during an outage); auth limiter stays closed.
- Nginx: overwrites `X-Forwarded-For`, `proxy_next_upstream off`, 4096 connections per worker (512 dropped connections at 600 simultaneous requests).

## Guarantees and limits
One Redis gives exact counting across gateways. It does not promise exactly-once: a call that times out may still be counted, and counters can be lost if Redis restarts without its latest snapshot or fails over to a replica.

## D21. API keys
- `gf_` + 256 random bits; shown once; stored as HMAC-SHA-256 with `API_KEY_SECRET` plus a 10-character prefix. A slow password hash is unnecessary for random keys and would cost every request.
- Belong to a project; APIs require one by default. All refusals give the same answer.
- Rotation: the old key works for a grace period. `replacedById` makes it follow the successor's policies; `lineageId` keeps one counter, so rotating never grants a fresh allowance.
- Gateway caches key lookups for 10 s, cleared by pub/sub; during a database outage for at most 60 s.

## D22. Policy matching
One policy applies: names the key > longer path prefix > names the method > stricter rate > ID. No match: gateway default. Paths are percent-decoded and slashes collapsed before matching. Policies are replaced, not edited.

Alternative considered: apply every matching policy. Rejected for now: several counters per request and harder to explain to users.

## D23. Analytics storage
- The gateway sums requests in memory per API, route and minute, and every 10 s adds the totals to PostgreSQL with one upsert each, safe across instances.
- Latency is a fixed-bucket histogram: buckets add up across minutes and instances; percentiles are estimates.
- A failed write is dropped, not retried, to avoid counting twice.
- Route labels mask IDs and are capped per API per minute; callers without a valid key cannot create them.
- Latency covers forwarded requests only, including upstream time and any leaky-bucket delay.
- Rejected alternatives: one row per request (write per request, fast growth); Redis counters plus a worker (more moving parts).

## D24. Landing page follows the Ascend template exactly
Superseded: see "Landing page: Relay foundation, real algorithms" below.

Supersedes the earlier "CSS only" choice, at the developer's request. Three.js pinned to 0.143.0 (the
shader injection depends on it) and loaded after the page text. Cost: a heavier landing page and a
dependency on remote assets. The dashboard is unaffected.

## D25. Metrics on a private port, traces off by default
Metrics reveal traffic and internals, so they are not routes on the public listener. Tracing is manual
spans around the four gateway steps, not auto-instrumentation: fewer packages, and every span is one we
can explain. Alternative: an OpenTelemetry collector between services and Jaeger; one hop is enough here.

## D26. Hardening choices
Failure counting lives in Redis so all gateways share it, but the block is cached per instance to
avoid a Redis round trip on every request. Policy paths ignore case: on a case-sensitive upstream that
can apply a limit to one more path than written, which is safer than letting it be dodged.
The gateway role is created by a one-shot SQL script rather than a migration, so no password is committed.

## D27. Playground requests go through the web server
The browser cannot call the gateway (no CORS, and the CSP allows only this origin). A server action
checks the API belongs to the user, builds the address from the configured gateway plus that API's
slug, and does not follow redirects. Alternative: CORS on the gateway, which widens its surface.
Known cost: the gateway sees the web server's address, so one user's repeated bad keys can block the
playground for everyone for a minute.

## D28. One server, Compose and Caddy
Caddy gives HTTPS with no certificate management and overwrites client-sent forwarding headers. It
routes `/api/*` straight to the management API so login limits see the real address (the Next.js
rewrite could not). Alternatives: Nginx with certbot (more moving parts), or a managed platform with
hosted PostgreSQL and Redis (less operating work, more cost and vendor setup).

## Landing page: Relay foundation, real algorithms
The landing page adapts the MIT-licensed Relay template (see THIRD_PARTY_NOTICES.md) and replaced
the earlier Ascend page, whose 3D files were hosted by a third party. Its simulator imports the
algorithm files from `packages/rate-limiter` and shows the Lua from `lua.ts`, so the page cannot
drift from the product. Alternative: copy the logic into the web app (simpler imports, but two
versions to keep in step). Figures on the page come only from `features/gateflow/config.ts`.
