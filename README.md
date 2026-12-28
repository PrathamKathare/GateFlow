# GateFlow

A distributed API gateway and rate limiter. Register an upstream API, issue keys, set limits, and
watch the traffic. Built as a learning project.

**Live demo:** https://gate-flow-kappa.vercel.app (free hosting: the first visit can take a minute to wake).

```mermaid
flowchart LR
  Client[API client] --> LB[Load balancer] --> G[3 gateways] --> Up[Your API]
  G <--> Redis[(Redis: shared counters)]
  Dev[Developer] --> Web[Next.js dashboard] --> Mgmt[Management API] --> PG[(PostgreSQL)]
  G -. config on cache miss .-> PG
```

## What it does
- Five rate-limiting algorithms, enforced atomically in Redis with Lua, so several gateways share one limit.
- API keys (stored as HMACs, shown once, rotation with a grace period) and per-route or per-key policies.
- Configurable behaviour when Redis is down, per API: allow or refuse.
- Analytics with latency percentiles, Prometheus metrics, Grafana, OpenTelemetry traces.
- SSRF protection, a least-privilege database account for the gateway, limits on key guessing.

Measured on one laptop: a limit of 1000 admitted exactly 1000 of 5000 concurrent requests across
three gateways. Method and caveats: [docs/testing.md](docs/testing.md).

## Run it
Needs Node 24, pnpm 9 and Docker.

```bash
pnpm install
cp .env.example .env        # then replace the secrets
pnpm infra:up               # PostgreSQL, Redis, sample upstream
pnpm db:migrate
pnpm dev                    # web :3000, management API :4000, gateway :8088
```
Open http://localhost:3000, sign up, create a project and register `http://localhost:8001` (the
sample upstream). Create a key, then try it in the Playground.

| Also | Command |
|---|---|
| Three gateways behind Nginx on :8090 | `pnpm cluster:up` |
| Grafana :3001, Jaeger :16686, Prometheus :9090 | `pnpm observe:up` |
| Checks and tests | `pnpm check`, `pnpm test:integration`, `pnpm e2e` |
| Stop the containers | `pnpm infra:down` |

## Documentation
| | |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | components and request flow |
| [DECISIONS.md](DECISIONS.md) | why each choice was made, and the alternatives |
| [docs/rate-limiting.md](docs/rate-limiting.md) | the five algorithms compared |
| [docs/security.md](docs/security.md) | threats, defences, known gaps |
| [docs/observability.md](docs/observability.md) | metrics, traces, logs |
| [docs/deployment.md](docs/deployment.md) | production setup |
| [docs/deploy-free.md](docs/deploy-free.md) | free hosting with Vercel, Render and Neon |
| [docs/interview-guide.md](docs/interview-guide.md) | questions and answers about the design |

## Status
Deployed on free tiers as a demo (Vercel, Render, Neon). It has had no
independent security review. Open items are in [TODO.md](TODO.md).

The landing page follows the GetLayers "Ascend" template and loads its 3D assets from their storage;
the right to reuse them has not been confirmed.
