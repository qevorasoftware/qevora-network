FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/config/package.json packages/config/
COPY packages/logger/package.json packages/logger/
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/api/package.json apps/api/
COPY apps/edge/package.json apps/edge/
COPY apps/dashboard/package.json apps/dashboard/
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY packages ./packages
COPY apps ./apps
RUN pnpm --filter @qevora/api... run build \
 && pnpm --filter @qevora/edge... run build \
 && pnpm --filter @qevora/dashboard... run build

FROM build AS api
ENV NODE_ENV=production
ENV API_PORT=4000
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]

FROM build AS edge
ENV NODE_ENV=production
ENV EDGE_PORT=8080
EXPOSE 8080
CMD ["node", "apps/edge/dist/main.js"]

FROM build AS dashboard
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["pnpm", "--filter", "@qevora/dashboard", "start"]
