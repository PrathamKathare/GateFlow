# GateFlow: TODO

## Later
- [ ] Delete the `.broken` Docker folders under AppData\Local (developer's call)
- [ ] Gateway readiness fails when Redis is down, which would pull fail-open instances out of an orchestrator; revisit
- [ ] Click through the outage dropdown in a browser
- [ ] No CORS support: browsers cannot call the gateway from another origin
- [ ] Revoking a replacement leaves the older key valid until its grace period ends; say so in the UI
- [ ] `request_stats` is never pruned: decide a retention period and add cleanup
- [ ] Stacked chart segments have no 2px gap between them
- [ ] Before deploying: confirm the planet assets may be reused, and host them ourselves
- [ ] Measure landing page frame rate and load time on a visible window and a phone
- [ ] Circuit breaker for failing upstreams (optional)
- [ ] Deploy: needs a server and domain (developer)

- [ ] Push to GitHub and add the repository link to the site (developer decides)
- [ ] CI pipeline running `pnpm check` and the tests
