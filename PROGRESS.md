# GateFlow: Progress

**Current phase:** all 15 complete on 2026-12-29. Not deployed. Next: TODO.md.

Landing page rebuilt to the Ascend template on 2026-12-29 (performance not yet measured).

Phase 10 verified on 2026-12-29: 153 unit and 40 integration tests pass; 529 real requests recorded with the same status counts the sender saw.

Phase 9 verified on 2026-12-29: 140 unit and 36 integration tests pass; keys, a per-route policy, rotation and revocation checked in the browser against the running gateway.

Phase 8 verified on 2026-12-28: 112 unit and 30 integration tests pass; three gateways behind Nginx accepted exactly 100 of 300 simultaneous requests; reject and allow checked with Redis stopped.
The dashboard outage dropdown compiles and its API call is tested, but it has not been clicked in a browser.

Phase 7 verified on 2026-12-28: five algorithms with boundary and race tests; comparison in `docs/rate-limiting.md`. They are **not yet connected to the gateway**.

Phase 6 verified on 2026-12-28: 71 unit and 14 integration tests pass; live run through the gateway: forward, 504 timeout, immediate disable, traffic continuing with the management API stopped.
The gateway has **no authentication or rate limiting yet**. Database-outage behaviour is covered by unit tests only.

Phase 5 verified on 2026-12-28: 52 unit and 14 integration tests pass; in the browser: create project, refuse an internal upstream, register and disable an API, phone width without overflow.
Charts, traffic figures and gateway health wait for real data (Phases 6 and 10).

Phase 4 verified on 2026-12-28: production build succeeds; 24 unit and 10 integration tests pass; landing page, redirect, signup and sign-out checked in a browser; phone width has no horizontal overflow.
No automated browser tests yet (Playwright). Documentation page not built, so it is not linked.

Phase 3 verified on 2026-12-28: 24 unit tests and 9 integration tests pass; signup, me, logout and login checked on the live server.
Resource ownership checks (authorization between users) arrive with projects in Phase 5.

Phase 2 verified on 2026-12-28: `pnpm check` passes (24 tests); management API ran against real PostgreSQL and Redis, readiness returned 503 while Redis was stopped and recovered. A live PostgreSQL outage was not tried (covered by a fake in tests).

Phase 1 verified on 2026-12-28: `pnpm check` passes (15 tests); PostgreSQL 18 (port 5434) and Redis 8 (port 6380) run healthy and answer queries.

| Phase | Name | Depends on | Status |
|---|---|---|---|
| 0 | Planning | none | Done |
| 1 | Repository and environment | 0 | Done |
| 2 | Backend foundation | 1 | Done |
| 3 | Database and authentication | 2 | Done |
| 4 | Frontend and public website | 1 (auth pages: 3) | Done |
| 5 | Dashboard and projects | 3, 4 | Done |
| 6 | Gateway foundation | 5 | Done |
| 7 | Algorithms | 1 (pure logic) | Done |
| 8 | Distributed limiting | 6, 7 | Done |
| 9 | API keys and policies | 8 | Done |
| 10 | Analytics | 9 | Done |
| 11 | Observability | 6 (best after 9) | Done |
| 12 | Security and resilience | 9 | Done |
| 13 | Testing and performance | 10, 11, 12 | Done |
| 14 | Deployment | 13 | Done |
| 15 | Documentation and interviews | all | Done |

Not deferred to later phases: tests (from Phase 2), structured logging (from Phase 2), SSRF protection (Phases 5 and 6; Phase 12 only audits it).

Phase 11 (2026-12-29): metrics, Grafana and traces verified against the three-gateway cluster.

Phase 12 (2026-12-29): hardening verified live (98 of 130 guesses refused; gateway role denied the users table).

Playground, docs and overview verified in the browser on 2026-12-29.

Phase 13 (2026-12-29): end-to-end test passed; load tests recorded in docs/testing.md.

Phase 14 (2026-12-29): production setup rehearsed on this machine. Not deployed: that needs a server and domain.

Phase 15 (2026-12-29): README, architecture update and interview guide.

Deployed 2026-12-29: services healthy and the site reaches the API. Live test 2026-12-29: project, API, 5-per-minute policy (5 of 20 passed, 15 got 429), analytics matched, keyless calls refused. A call with a real API key was then confirmed from the playground (5 passed, 15 limited).

2027-01-02: new landing page built on branch `gateflow-landing` (not yet merged or deployed). Next: review it, then merge to `main`.
