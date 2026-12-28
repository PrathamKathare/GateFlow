# Security and resilience

## What is defended
| Threat | Defence |
|---|---|
| Stolen database: passwords, sessions, keys | Argon2id password hashes; only hashes of session tokens and API keys (HMAC with a server secret) |
| Cross-site request forgery | SameSite cookie, Origin check, JSON-only writes |
| Script injection, framing | React escaping, Content-Security-Policy, X-Frame-Options |
| Upstream URL used to reach internal services (SSRF) | address checks on save and again on every new connection; no redirects followed |
| Spoofed client address | `X-Forwarded-For` trusted only behind a proxy that overwrites it |
| Guessing keys or API names | 30 failures a minute per address, then 429 |
| Limit dodging by path spelling | decoding, slash folding and case-insensitive prefixes |
| Slow or huge requests | header and request deadlines, body cap, upstream deadline |
| Compromised gateway | its database account cannot read users or sessions (cluster setup) |
| Redis outage | per-API choice of fail open or closed; login limits fail closed |
| Database outage | gateway serves cached routes for a bounded time |

## Trade-offs to know
- The failure block applies to the whole address, so people behind one NAT share it.
- Requests already in flight can overshoot the failure limit; each gateway learns of a block on its
  own next failure.
- The CSP allows inline scripts, because a nonce would stop Next.js caching pages. It blocks other
  origins, but not injected inline script.
- `pnpm dev` runs the gateway with the full database account; the limited one applies to the cluster.

## Not done
No circuit breaker for a failing upstream (timeouts bound the damage), no CORS on the gateway, no
alerting, no email verification or password reset, and no independent security review.
