# GateFlow: Architecture

Status: **accepted** (2026-12-28).

## System overview
```mermaid
flowchart LR
  subgraph Control["Control plane"]
    Web[Next.js web] --> Mgmt[Management API]
  end
  subgraph Data["Data plane"]
    LB[Load balancer] --> G1[Gateway A]
    LB --> G2[Gateway B]
    LB --> G3[Gateway C]
  end
  Browser[Developer] --> Web
  Client[API client] --> LB
  Mgmt --> PG[(PostgreSQL)]
  Mgmt -. invalidate config .-> Redis[(Redis)]
  G1 & G2 & G3 <--> Redis
  G1 & G2 & G3 -. load config on cache miss .-> PG
  G1 & G2 & G3 --> Up[Upstream APIs]
  Prom[Prometheus] -. scrapes .-> G1 & G2 & G3 & Mgmt
  Graf[Grafana] --> Prom
```

## Control plane and data plane
| | Control plane | Data plane |
|---|---|---|
| Job | Decides how traffic should be handled | Handles the traffic |
| Parts | Web, management API | Gateway instances |
| Load | Low, human-driven | High, every client request |
| Latency budget | Hundreds of ms acceptable | Each added ms matters |
| If down | Cannot change config | Client APIs are down |

Separation gives independent scaling, fault isolation and a smaller attack surface.

The browser calls only the Next.js origin; `/api/*` is rewritten to the management API.

## Request flow
```mermaid
sequenceDiagram
  participant C as Client
  participant G as Gateway
  participant R as Redis
  participant U as Upstream
  C->>G: request + API key
  G->>G: resolve route, verify key, match policy (cached config)
  G->>R: run Lua script (check and consume)
  alt allowed
    R-->>G: allowed, remaining
    G->>U: forward
    U-->>G: response
    G-->>C: response + rate-limit headers
  else rejected
    R-->>G: rejected, retry after
    G-->>C: 429 + Retry-After
  end
  G->>G: record metrics after responding
```

## Monorepo layout (pnpm workspaces)
```
apps/web              Next.js: public site and dashboard
apps/management-api   Express control plane
apps/gateway          Express data plane
packages/shared       Error format, API keys, upstream address checks, latency histograms
packages/http         Logging, errors, health, metrics, tracing
packages/db           Prisma schema, migrations, client
packages/rate-limiter Algorithms and their Lua scripts
services/sample-upstream  FastAPI test target
infra/                Nginx, Caddy, Prometheus, Grafana, database role
e2e/  load/           Playwright and k6
```
Apps may import packages. Packages never import apps. Apps never import each other.
Unit and integration tests sit beside the code they cover.

## Settled behaviour
| Question | Answer |
|---|---|
| How does configuration reach gateways? | cached 10 s, cleared early by Redis pub/sub |
| Longest leaky-bucket delay | capped by `MAX_DELAY_MS` |
| Percentiles | estimated from latency histograms |
| Redis unavailable | per API: fail open or closed |

## Request checks in the gateway
Route (cached) → API key (cached by hash) → one policy → Redis script → forward.

## Analytics
Gateway memory → (every 10 s) `request_stats` → management API sums by time bucket → dashboard (refreshes every 15 s).
