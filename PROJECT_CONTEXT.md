# GateFlow: Project Context

## Purpose
A distributed API gateway and rate-limiting platform. Developers register upstream APIs, issue API keys, define rate-limit policies and watch traffic in a web dashboard. It is also a learning project: success means good engineering **and** a developer who can explain, debug and extend it.

## Developer background
Knows C, C++, Python, Java, JS/TS, React, Next.js, Express, FastAPI, Git, Docker, Linux, PostgreSQL, Redis, DSA, OS, networking, DBMS. Skip basics. Explain distributed systems, concurrency, Redis internals, infrastructure and production architecture.

## Stack
| Area | Choice |
|---|---|
| Web | Next.js, React, TypeScript, Tailwind, shadcn/ui, Recharts |
| Management API and gateway | Node.js, Express, TypeScript (strict) |
| Data | PostgreSQL + Prisma; Redis + Lua |
| Observability | Prometheus, Grafana, OpenTelemetry, structured logs |
| Testing | Vitest, Supertest, Playwright, k6 |
| Sample upstreams | Python FastAPI |
| Infra | Docker, Docker Compose; Nginx only where justified |

Explain any proposed stack change before making it.

## Requirements
- **Web:** landing page, signup/login/logout, dashboard (sidebar, project selector, overview, charts, activity, limit stats, gateway health, quick actions), API management, API keys, policies, analytics, docs, playground.
- **APIs:** project and upstream CRUD, enable/disable, safe delete, input validation, authorization, SSRF protection.
- **Keys:** shown once, stored hashed, revoke, rotate, per project, usage tracking, never logged.
- **Policies:** name, algorithm, limit, window, API/route, key/client, enabled. Precedence explained before implementation.
- **Algorithms:** fixed window, sliding log, sliding counter, token bucket, leaky bucket, behind one interface, selectable by config. For each: concept, steps, data structures, complexity, pros, cons, edge cases, concurrency, workload fit, tests, comparison.
- **Distributed:** several gateways share Redis state; no in-memory counters; atomic operations; configurable fail-open/fail-closed per policy or endpoint.
- **Gateway:** route matching, key auth, rate limiting, forwarding, request IDs, response headers, timeouts, body limits, errors, metrics. Guard against SSRF, header injection, unsafe schemes, secret leakage.
- **Analytics:** totals, success, rejected, RPS, average/P95/P99 latency, error rate, top routes, traffic over time. Demo data is always labelled.
- **Observability:** request, rejection, latency, error, Redis, upstream and health metrics; no high-cardinality labels; no sensitive data.

## Design direction
The landing page follows the GetLayers "Ascend: Scale Smarter, Not Harder" template exactly, including
the 3D planet (developer's decision, 2026-12-29; see `docs/design/ascend-reference.md`). The wording is
GateFlow's. The dashboard favours density and readability. No invented testimonials, logos, uptime or
production claims.

## Learning goals
Be able to explain, debug and extend every important part: problem, mechanism, edge cases, failure
modes, alternatives and the reason for each choice.

## Git
Small focused commits, feature branches, review diffs before merging, pull requests, safe reverts.

## Phase checklist
Start: goal, why, data flow, learning outcomes, tasks, developer's part.
End: run tests, review, explain, update docs, list open issues, confirm completion before moving on.
