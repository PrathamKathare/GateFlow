# Observability

Three questions, three tools.

| Question | Tool | Where |
|---|---|---|
| Is something wrong, and since when? | Prometheus + Grafana (numbers over time) | http://localhost:3001 |
| Why was this request slow? | Jaeger (the steps of one request) | http://localhost:16686 |
| What exactly happened? | Structured logs, with `requestId` and `trace_id` | service output |

```powershell
$env:OTEL_EXPORTER_OTLP_ENDPOINT = "http://jaeger:4318"
```
```powershell
pnpm cluster:up
```
```powershell
pnpm observe:up
```
Sign in to Grafana as `admin` with `GRAFANA_PASSWORD` from `.env`. Dashboard: "GateFlow gateway".

## Metrics
Each service serves `/metrics` on a private port (gateway 9464, management API 9465), never on the
public one. Labels are only outcome, method, status class and reason. An API ID, path or key as a label
would create a new time series per value and exhaust Prometheus (high cardinality); per-API numbers
live in PostgreSQL and the dashboard's analytics page instead.

## Traces
One trace per request: `gateway.request` with children `route`, `authenticate`, `rate_limit`,
`upstream`. The `traceparent` header is passed to the upstream so it can join. Off unless
`OTEL_EXPORTER_OTLP_ENDPOINT` is set. Every request is sampled, which suits a demo, not heavy traffic.

## Limits
Prometheus keeps its data inside the container, so it is lost on `pnpm infra:down`. No alerts yet.
