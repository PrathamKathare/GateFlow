# GateFlow: Interview Notes

Answers are added in the developer's own words. Model answers: [docs/interview-guide.md](docs/interview-guide.md).

- Why separate the control plane from the data plane?
- Why does in-memory rate limiting fail with several instances?
- Why is `GET` then `SET` unsafe, and why does a Lua script fix it?
- What happens when Redis is down, and who chose that behaviour?
- How long can a revoked key keep working, and why?
- Why are passwords and API keys hashed differently?
- Why are liveness and readiness separate endpoints?
- Why does `createApp` receive its dependencies instead of importing them?
- How do you stop two simultaneous signups creating duplicate accounts?
- Why does logout work immediately here but not with a plain JWT?
- Why does the login limiter fail closed?
- Why is `X-Forwarded-For` unsafe to trust, and when is it safe?
- How do you prevent one user reading another's project by guessing IDs?
- Why is validating an upstream URL when it is saved not enough?
- What happens to traffic when the management API is down? When PostgreSQL is down?
- Which headers must a proxy not forward, and why drop cookies here?
- Why not retry a failed upstream request?
- Compare the five algorithms. When would you choose each?
- How can a fixed window admit twice its limit? How does a sliding counter over-admit?
- How does a token bucket refill without a timer?
- How do you know the Lua scripts match your algorithms?
- What does your limiter guarantee, and when can it miscount?
- Fail open or fail closed: who decides, and why differ between login, settings and traffic?
- Why HMAC for API keys but Argon2id for passwords?
- How can a path-based rate limit be bypassed, and how do you prevent it?
- What must rotation preserve?
- Why can't you average percentiles from different servers, and what do you store instead?
- How do you stop URL paths from creating unlimited rows?
