# Free deployment

| Part | Host |
|---|---|
| Website | Vercel (Hobby) |
| Management API, gateway, sample upstream, Redis | Render (free) |
| PostgreSQL | Neon (free) |

Do the steps in order. Sign up to each with your GitHub account.

## 1. Database: Neon
1. https://neon.com → new project, region close to you (for India: Singapore).
2. **Connect** → turn **Connection pooling off** → copy the connection string.

It contains a password: paste it only into the host's settings, never into the repository or a chat.

## 2. Services: Render
1. https://render.com → **New → Blueprint** → choose this repository. Render reads `render.yaml`.
2. When asked, paste the Neon string as `DATABASE_URL` for both `gateflow-api` and `gateflow-gateway`.
   For `WEB_ORIGIN` enter `https://example.com` for now.
3. Deploy, then note the three `https://….onrender.com` addresses.

If your services are in a different region from the database, every uncached lookup is slower. Set
`region: singapore` on each service in `render.yaml` before creating the blueprint if you chose
Singapore.

## 3. Website: Vercel
1. https://vercel.com → **Add New → Project** → import the repository.
2. **Root Directory:** `apps/web`.
3. Environment variables:

| Name | Value |
|---|---|
| `API_URL` | the `gateflow-api` address |
| `GATEWAY_URL` | the `gateflow-gateway` address |

4. Deploy and note the website address.

## 4. Connect them
In Render, set `gateflow-api` → Environment → `WEB_ORIGIN` to the website address, exactly, with no
trailing slash. Sign-up fails with "Cross-site request refused" if it differs.

## 5. Try it
Sign up, create a project, register the `gateflow-upstream` address as an API, create a key and use
the Playground.

## What free costs you
- **Sleeping:** Render's free services stop after about 15 idle minutes, and waking takes up to about a
  minute. Open the site and the gateway a minute before showing it to anyone.
- **Shared hours:** the free services draw on one monthly pool of instance hours, so do not use a
  pinger to keep them all awake.
- **One gateway**, not three, and no Prometheus, Grafana or Jaeger. Demonstrate those locally.
- **Shared visitor address:** behind the hosts' proxies, visitors can appear to have the same address,
  so the sign-up, login and bad-key limits may be shared between them.
- **The gateway uses the database owner account.** To use the limited one, run
  `infra/postgres/gateway-role.sql` with `psql` against Neon and give the gateway that account.
- **Vercel Hobby is for non-commercial use only.**
- Plans change; check each host's current limits.
