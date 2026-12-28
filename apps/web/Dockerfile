# Build from the repository root.
FROM node:24-slim
RUN npm install --global pnpm@9.15.9
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "@gateflow/web..."
WORKDIR /repo/apps/web
# Next bakes rewrite targets in at build time.
ARG API_URL=http://management-api:4000
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build && chown -R node:node .next
ENV NODE_ENV=production
USER node
CMD ["node_modules/.bin/next", "start", "--port", "3000"]
