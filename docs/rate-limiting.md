# Rate-limiting algorithms

Code: `packages/rate-limiter/src/`. A rule is `limit` per `windowMs`, plus `burst` for the buckets.
Every algorithm is a pure function `(state, rule, now) → (decision, new state)`.

Examples below use **10 requests per second**.

## Fixed window
**Idea:** one counter per clock-aligned second.
**Steps:** find the window start; if it changed, reset the count; accept while `count < limit`.
**State:** start, count. **Time and memory:** O(1).
**Timeline:** 10 requests at 0.999 s and 10 at 1.000 s are all accepted: 20 in 1 ms.
**For:** smallest and simplest. **Against:** the boundary burst.
**Suits:** coarse quotas (per day, per month) and internal endpoints.

## Sliding log
**Idea:** remember when each accepted request happened.
**Steps:** drop entries one window old or older; accept while fewer than `limit` remain; append.
**State:** list of timestamps. **Memory:** O(limit) per key. **Time:** O(limit) here; O(log n) per operation with a Redis sorted set.
**Timeline:** with limit 1, a request at 0 blocks until exactly 1000 ms.
**For:** exact. **Against:** memory and cost grow with the limit (about 100× the others at limit 1000).
**Suits:** low limits where accuracy matters: login, password reset, payments.
**Edge:** rejected requests are not logged, so a flood cannot grow the list.

## Sliding counter
**Idea:** estimate the sliding window as `previous × share still overlapping + current`.
**State:** start, current, previous. **Time and memory:** O(1).
**Timeline:** 10 requests in window 1; halfway through window 2 they count as 5, so 5 more are accepted.
**For:** close to exact at constant cost. **Against:** assumes the previous window was evenly spread.
If it was bunched at the end, it over-admits: 10 at 0.999 s then 5 at 1.500 s is 15 within 501 ms.
If bunched at the start, it is stricter than needed.
**Suits:** general API limits with many keys.

## Token bucket
**Idea:** a bucket holds up to `burst` tokens and refills at `limit / window`. Each request takes one.
**Steps:** add tokens for the elapsed time, cap at `burst`, spend one if available.
**State:** tokens, last update. **Time and memory:** O(1). Refill is computed on demand; there is no timer.
**Timeline:** burst 3: three at once, then one more every 100 ms.
**For:** allows bursts, enforces the average. **Against:** one window can see up to `burst + limit` requests.
**Suits:** public APIs, where clients are naturally bursty. The usual default.

## Leaky bucket (queue form)
**Idea:** requests join a queue that releases one every `window / limit`; a full queue rejects.
**Steps:** drain the backlog for the elapsed time; accept if at most `burst - 1` intervals are waiting; the wait is the delay.
**State:** backlog, last update. **Time and memory:** O(1); nothing is really queued in storage.
**Timeline:** burst 4: four at once leave at 0, 100, 200, 300 ms; the fifth is rejected.
**For:** perfectly smooth traffic to the upstream. **Against:** adds latency and holds connections open.
**Suits:** fragile upstreams that need a steady rate.
**Edge:** the longest delay is `(burst - 1) × window / limit`. At 100 per minute with burst 100 that is 59 s,
longer than most timeouts, so policy validation must cap it (Phase 9).

## Measured comparison
`pnpm --filter @gateflow/rate-limiter compare`, limit 100 per second (2026-12-28, one laptop, in memory).

| Algorithm | Boundary burst of 200: accepted | 200/s for 10 s: accepted | Most in any 1 s | Cost per decision |
|---|---|---|---|---|
| Fixed window | 200 | 1000 | 100 (200 at a boundary) | 0.11 µs |
| Sliding log | 100 | 1000 | 100 | 11.41 µs |
| Sliding counter | 100 | 991 | 100 | 0.69 µs |
| Token bucket | 100 | 1099 | 199 | 0.10 µs |
| Leaky bucket | 100 | 1099 | 100 (added delay up to 990 ms) | 0.10 µs |

The costs are for comparing the algorithms only. In the gateway, a Redis round trip will dominate.

## Choosing
- Clients burst and you care about the average: **token bucket**.
- The upstream must receive a steady flow: **leaky bucket**.
- The limit must never be exceeded and is small: **sliding log**.
- Good accuracy for many keys and large limits: **sliding counter**.
- Simplest possible quota: **fixed window**.

## Concurrency
Each function is safe inside one process, because it runs without yielding. Across gateways, the
state must live in one place, and reading then writing it separately is a race: in
`limiters.test.ts`, 50 simultaneous requests all pass a limit of 10. Phase 8 runs each algorithm as
a Redis Lua script, which executes without interruption.

## Clocks
If time goes backwards, every algorithm treats it as the latest time it has seen, so no extra
allowance appears. In Redis, the time will come from Redis itself (decision D6).
