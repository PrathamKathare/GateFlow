# GateFlow: TODO

## Now (Phase 4)
- [ ] Developer provides the Ascend GetLayers prompt (`docs/design/`)
- [ ] Next.js, Tailwind, shadcn/ui, design tokens, landing page, auth pages
- [ ] Proxy `/api` through Next.js; then set Express `trust proxy` so login limits see the real client address

## Later
- [ ] Add the Ascend GetLayers prompt to `docs/design/` (needed before Phase 4)
- [ ] Install k6 (needed for Phase 13)
- [ ] Delete `run.broken`, `run.broken2` and `docker-secrets-engine.broken` under AppData\Local once Docker has stayed healthy (developer's call)
- [ ] Delete expired session rows periodically
