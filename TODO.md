# GateFlow: TODO

## Later
- [ ] Edge proxy that overwrites `X-Forwarded-For`, then enable proxy trust (Phase 14)
- [ ] Playwright tests for signup and login
- [ ] Documentation pages and playground; GitHub link once a repository exists
- [ ] Install k6 (needed for Phase 13)
- [ ] Delete the `.broken` Docker folders under AppData\Local (developer's call)
- [ ] Gateway readiness fails when Redis is down, which would pull fail-open instances out of an orchestrator; revisit (Phase 14)
- [ ] Click through the outage dropdown in a browser
- [ ] No CORS support: browsers cannot call the gateway from another origin
- [ ] Revoking a replacement leaves the older key valid until its grace period ends; say so in the UI
- [ ] `request_stats` is never pruned: decide a retention period and add cleanup (Phase 14)
- [ ] Stacked chart segments have no 2px gap between them
- [ ] Before deploying: confirm the planet assets may be reused, and host them ourselves (Phase 14)
- [ ] Measure landing page frame rate and load time on a visible window and a phone
- [ ] Circuit breaker for failing upstreams (optional)
