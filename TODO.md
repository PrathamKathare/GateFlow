# GateFlow: TODO

## Now (Phase 8)
- [ ] Lua scripts matching the five pure functions, using Redis time
- [ ] Gateway enforcement, rate-limit headers, leaky-bucket delay
- [ ] Configurable fail-open / fail-closed, several instances behind Nginx

## Later
- [ ] Edge proxy that overwrites `X-Forwarded-For`, then enable proxy trust (Phase 14)
- [ ] Playwright tests for signup and login
- [ ] Documentation pages and playground; GitHub link once a repository exists
- [ ] Delete expired session rows periodically
- [ ] Install k6 (needed for Phase 13)
- [ ] Delete the `.broken` Docker folders under AppData\Local (developer's call)
- [ ] Read-only database role for the gateway (Phase 12)
