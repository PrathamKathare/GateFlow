# GateFlow: Glossary

- **API gateway:** single entry point that authenticates, limits and routes API traffic.
- **Reverse proxy:** server that receives requests on behalf of backends and forwards them.
- **Upstream:** the backend API that the gateway forwards to.
- **Control plane:** the part that manages configuration.
- **Data plane:** the part that processes live traffic.
- **Rate limiting:** capping how many requests an identity may make over time.
- **Atomic operation:** runs as one indivisible step; no other client sees or interleaves with a partial state.
- **Race condition:** result depends on the timing of concurrent operations.
- **TTL:** lifetime after which a key expires.
- **Fail-open / fail-closed:** when a dependency is down, allow / reject requests.
- **SSRF:** tricking a server into requesting destinations the attacker could not reach directly.
- **P95 latency:** 95% of requests completed at or below this time.
- **Cardinality:** number of distinct label combinations in a metric.
- **Liveness:** is the process running? Failing it causes a restart.
- **Readiness:** can it serve traffic now? Failing it removes the instance from the load balancer.
- **Middleware:** a function that runs on a request before or after the route handler.
