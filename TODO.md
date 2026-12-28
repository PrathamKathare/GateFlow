# GateFlow: TODO

## Now (Phase 7)
- [ ] Common limiter interface, then fixed window, sliding log, sliding counter, token bucket, leaky bucket
- [ ] Decide leaky bucket variant: reject or delay

## Later
- [ ] Edge proxy that overwrites `X-Forwarded-For`, then enable proxy trust (Phase 14)
- [ ] Playwright tests for signup and login
- [ ] Documentation pages and playground; GitHub link once a repository exists
- [ ] Delete expired session rows periodically
- [ ] Install k6 (needed for Phase 13)
- [ ] Delete the `.broken` Docker folders under AppData\Local (developer's call)
- [ ] Read-only database role for the gateway (Phase 12)
