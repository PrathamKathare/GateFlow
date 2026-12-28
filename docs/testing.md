# Testing

| Layer | Command | Needs |
|---|---|---|
| Types, lint, format, unit tests | `pnpm check` | nothing |
| Integration (real PostgreSQL and Redis) | `pnpm test:integration` | `pnpm infra:up` |
| End to end, in a real browser | `pnpm e2e` | `pnpm infra:up`, ports 3000, 4000, 8088 free, Microsoft Edge |
| Load | `node load/run.mjs` | `pnpm cluster:up` and the management API running |

## Load results, 2026-12-29
One laptop (13th Gen Intel(R) Core(TM) i7-13650HX, 24 GB) running the load generator, Nginx, three gateways, Redis,
PostgreSQL and the upstream together in Docker.

| Test | Result |
|---|---|
| Sliding log, limit 1000; 5000 requests from 100 virtual users | exactly 1000 admitted, 4000 refused |
| 50 virtual users, 45 s, key check + limiter + upstream | 81,077 requests, about 1,800/s, p95 37 ms, p99 48 ms, no failures |

These are not capacity figures. Everything shares one machine, so the numbers include contention, and
the upstream is a small single-process sample service that may well be the bottleneck. What the first
row does show is that the limit holds exactly across instances under concurrency.

## Not covered
No browser test for analytics, key rotation or projects with several members; no soak test.
