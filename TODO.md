# GateFlow: TODO

## Now (Phase 9)
- [ ] API keys: generate, show once, store HMAC hash, revoke, rotate
- [ ] Policies per API, route and key, with matching and precedence; cap leaky-bucket delay

## Later
- [ ] Edge proxy that overwrites `X-Forwarded-For`, then enable proxy trust (Phase 14)
- [ ] Playwright tests for signup and login
- [ ] Documentation pages and playground; GitHub link once a repository exists
- [ ] Delete expired session rows periodically
- [ ] Install k6 (needed for Phase 13)
- [ ] Delete the `.broken` Docker folders under AppData\Local (developer's call)
- [ ] Read-only database role for the gateway (Phase 12)
- [ ] Gateway readiness fails when Redis is down, which would pull fail-open instances out of an orchestrator; revisit (Phase 14)
- [ ] Click through the outage dropdown in a browser
