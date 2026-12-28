# Build from the repository root. Also used to run database migrations.
FROM node:24-slim
# Prisma's migration engine needs OpenSSL, which the slim image lacks.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@9.15.9
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "@gateflow/management-api..."
ENV NODE_ENV=production
WORKDIR /repo/apps/management-api
USER node
CMD ["node", "--import", "tsx", "src/server.ts"]
