# GateFlow: Learning Log

"Introduced" means explained, not yet practised.

## 2026-12-28, Phase 0
Introduced: control plane vs data plane; why counters must be shared across gateway instances; config staleness versus lookup cost.

Also introduced (Phase 1): Compose healthchecks, loopback-only port binding, Redis eviction policy.

Debugging case, Docker would not start: CLI could not connect, engine stopped, dialog and log named a socket it could not remove. Stale socket files; renaming their folders fixed it. Fixing one revealed the next. Then a port conflict: another project's containers restarted with the engine.

Input validation: `parseInt("4000abc")` is 4000 and `Number("")` is 0, so check the whole string first.

Phase 2: validate config at startup; liveness vs readiness; dependency injection (`createApp` takes its checks, so tests need no database); time out every dependency call; request IDs tie a response to its log line.

Phase 3: slow hashes for passwords, fast hashes for random tokens; HttpOnly, SameSite, CSRF; unique index instead of check-then-insert; atomic INCR+PEXPIRE in Lua (a first fixed window); account enumeration and timing.
Bug found by tests: a bodiless POST sends `Content-Length: 0`, so logout was rejected with 415.

Phase 4: server vs client components; same-origin rewrites instead of CORS; client-controlled headers.
Security bug found by testing through the real proxy: unit tests on the API alone could not show it.

Phase 5: authorization inside the query, not after it; 404 vs 403; SSRF and why IP ranges are checked after DNS resolution; DNS rebinding.

Phase 6: hop-by-hop headers; streaming and backpressure with `pipe`; connection reuse; 502 vs 504; cache TTL, single flight and the invalidate-during-load race; checking addresses at connect time.

Phase 7: the five algorithms; lazy refill; integer scaling to avoid float drift; pure functions for exact testing; why correct logic still races when storage is read and written separately.

Phase 8: atomic Lua scripts; differential testing; fail-open vs fail-closed; retries and double counting; key expiry.
Debugging: 600 simultaneous requests lost 192. Nginx logged only answered ones and hid the warning by default; `worker_connections` (512) was the cause, confirmed by raising it.

Phase 9: keyed hashing; showing a secret once; rotation with a grace period; policy precedence; normalising paths before matching.
Two bugs found by tracing rotation by hand, after tests passed: the old key lost its limit, then the new key got a fresh allowance.

Phase 10: pre-aggregation; histograms and percentiles; upserts that add; bounding label cardinality.
Bug found only in the browser: a server component imported a value from a `'use client'` file and received a placeholder.

Phase 11: metrics (numbers over time), traces (one request's steps) and logs answer different questions; label cardinality.

Phase 12: least privilege; limiting failures without a round trip per request; Content-Security-Policy.

Phase 13: end-to-end tests with real services; what a load test on one machine can and cannot claim.
Debugging: `tsx watch` hangs when another program launches it; a connection left idle during a long step was reused after it died.

Phase 14: TLS termination, one trusted proxy, migrations as a one-shot job.

Questions to answer in your own words:
1. Limit is 100/min, three gateways each count in memory. What can one client get through, and what does the answer depend on?
2. Two gateways run `GET`, compare, then `SET`. Limit 100, counter at 99. Write the interleaving that admits both.
3. The management API is down for an hour. What still works, and what does not?
