# Deployment

One server running Docker, with Caddy as the only public entry.

```
internet ── Caddy :443 ─┬─ site name, /api/*  → management API
                        ├─ site name, rest    → web
                        └─ gateway name       → 2 gateways
                 private network: PostgreSQL, Redis
```

## Steps
1. A Linux server with Docker, ports 80 and 443 open, about 2 GB of RAM free.
2. Two DNS records (for example `gateflow.example.com` and `api.gateflow.example.com`) pointing at it.
3. Clone the repository; copy `.env.production.example` to `.env.production` and fill it in
   (`openssl rand -hex 32` makes a good secret).
4. Start:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
   Migrations and the gateway's database account are applied before the services start.
5. Check `https://<site>/` and `https://<gateway>/health/ready`.

## Before real users
- [ ] Confirm you may reuse the landing page's 3D assets, and serve them yourself.
- [ ] Back up PostgreSQL (`pg_dump` on a schedule) and test a restore.
- [ ] Restrict SSH and enable automatic security updates.
- [ ] Decide how long to keep `request_stats`; nothing deletes it yet.
- [ ] Rewrite the placeholder Privacy and Terms pages.

## Updating and rolling back
`git pull`, then the start command again. Containers are replaced one service at a time, with a short
interruption. To roll back, check out the previous commit and run it again. Migrations are not undone
automatically, so make schema changes that the previous version can live with.

## Not covered
One server is a single point of failure. No zero-downtime release, no CI pipeline, no managed
database, and Redis has no password because only the private network reaches it.
