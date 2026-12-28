# Build from the repository root: the gateway depends on workspace packages.
FROM node:24-slim
RUN npm install --global pnpm@9.15.9
WORKDIR /repo
COPY . .
# Installs the gateway and what it depends on; generates the Prisma client.
RUN pnpm install --frozen-lockfile --filter "@gateflow/gateway..."
WORKDIR /repo/apps/gateway
USER node
CMD ["node", "--import", "tsx", "src/server.ts"]
