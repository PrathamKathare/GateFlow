# Interview guide

Model answers to the questions in [INTERVIEW_NOTES.md](../INTERVIEW_NOTES.md), based on what the code
does. Read the code, then answer in your own words: an interviewer will ask "why" again.

## Thirty-second pitch
"GateFlow is an API gateway with distributed rate limiting. Gateway instances are stateless; limits
live in Redis and are checked by Lua scripts, so they hold exactly under concurrency. A separate
management API and dashboard handle keys, policies and analytics."

## Architecture and failure
**Why separate control plane and data plane?** The gateway is on every customer request and must be
fast, small and scalable; configuration is rare and can be slow. A dashboard outage then does not stop
traffic.

**Management API down? PostgreSQL down?** Management down: traffic continues, configuration cannot
change. PostgreSQL down: cached routes are served for up to 5 minutes and cached keys for 1 minute;
anything uncached gets 503.

**Redis down?** Each API chooses: fail open (serve unlimited) or closed (503). Login limits fail
closed, because unlimited password guessing is worse than a short login outage. Settings writes fail
open, so the operator can still change that choice during the outage.

**How long can a revoked key work?** Normally a moment: a pub/sub message clears the caches. If the
message is lost, up to 10 s (cache lifetime). If PostgreSQL is also down, up to 60 s.

**Liveness and readiness?** Liveness asks "should I restart this process?" and checks nothing
external. Readiness asks "should traffic come here?" and checks dependencies. Known weakness: the
gateway reports unready without Redis even though fail-open APIs could still be served.

## Rate limiting
**Why not count in memory?** With three gateways each would allow the full limit: up to 3x, depending
on how the load balancer spreads requests.

**Why is GET then SET unsafe?** At 99 of 100, A reads 99, B reads 99, both decide to allow, both write
100: 101 admitted. A Lua script runs without interruption, so read, decide and write are one step.

**The five algorithms?** Fixed window: cheapest, but 2x the limit can pass around a boundary. Sliding
log: exact, memory grows with the limit. Sliding counter: weighted estimate of two windows, constant
memory, wrong when the previous window was bunched. Token bucket: allows a burst, then a steady rate.
Leaky bucket: delays requests to smooth what the upstream receives.

**Refill without a timer?** Store tokens and the last update time; on each request add
`elapsed x rate`, capped at the burst. Integer scaling avoids floating-point drift.

**How do you know Lua matches the algorithms?** Differential tests run both on the same sequence with
injected times and compare every decision.

**When can it miscount?** A Redis failover can lose recent writes. A call that times out may still
have been counted, so it is never retried. During a Redis outage, fail-open APIs are unlimited.

**Whose clock?** Redis's, so gateways with drifting clocks agree.

## Security
**HMAC for keys, Argon2id for passwords?** Passwords are guessable, so hashing must be slow and
salted. API keys are long random strings that cannot be guessed, and are checked on every request, so
a fast keyed hash is right; the server secret makes a stolen table useless alone. Session tokens are
random too and are stored as SHA-256.

**Sessions instead of JWT?** Logout deletes a row and takes effect immediately; a plain JWT stays
valid until it expires.

**Duplicate signups?** A unique index; checking first and then inserting has a race.

**Reading another user's project by ID?** Every query includes the owner, and the answer is 404, not
403, so existence is not revealed.

**X-Forwarded-For?** The client can send anything. Trust it only behind a proxy you control that
overwrites it, as Caddy and Nginx do here.

**Why check upstream addresses twice?** DNS rebinding: a name can resolve to a public address when
saved and a private one when used, so the address is checked as each connection opens.

**Path limit bypasses?** `/%6Frders`, `//orders`, `/ORDERS` and dot segments. Decode, fold slashes,
ignore case, reject `..`.

**Headers a proxy drops?** Hop-by-hop ones (Connection and those it names, Transfer-Encoding,
Upgrade). Cookies are dropped because all APIs share one hostname; `x-api-key` belongs to GateFlow.

**Why not retry a failed upstream request?** It may have been processed already; repeating a POST can
charge someone twice.

**What must rotation preserve?** The policies aimed at the key and its used allowance, or rotating
would be a way to reset a limit.

## Data and operations
**Why not average percentiles?** The p95 of two servers is not the mean of their p95s. Store
histogram bucket counts, which add up, and estimate the percentile from the total.

**Unbounded rows from URL paths?** Route labels replace IDs with `:id` and are capped; refused callers
are recorded under one label. Metrics carry no path or key labels at all.

## Likely follow-ups
**What breaks first at 100x traffic?** Probably Redis, since every request makes a round trip and one
instance runs scripts on one thread: shard by counter key. Statistics upserts would follow. This is
reasoning, not a measurement.

**What would you do next?** Circuit breaker, data retention, CORS, backups, a CI pipeline, and a load
test on separate machines.

**What did you build yourself?** Answer honestly: this project was implemented with an AI assistant.
Say which parts you have since studied, changed or rebuilt, and be able to defend them. Rebuilding one
algorithm and its Lua script yourself is a good way to prepare.
