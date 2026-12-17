FROM oven/bun:1.4.0 AS base
WORKDIR /usr/src/app

FROM base AS prune
RUN bun install --global turbo@2.10.13
COPY . .
RUN turbo prune @leonardo/api --docker

FROM base AS install
WORKDIR /usr/src/app

COPY --from=prune /usr/src/app/out/json/ .
COPY --from=prune /usr/src/app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile --ignore-scripts

FROM base AS build
COPY --from=install /usr/src/app/ .
COPY --from=prune /usr/src/app/out/full/ .
COPY --from=prune /usr/src/app/out/bun.lock ./bun.lock
ENV NODE_ENV=production
RUN bun run build --filter=@leonardo/api

FROM oven/bun:1.4.0-slim AS release
WORKDIR /usr/src/app
COPY --from=build /usr/src/app/apps/api/dist ./apps/api/dist
COPY --from=build /usr/src/app/packages/db/drizzle ./drizzle
COPY --from=install /usr/src/app/node_modules ./node_modules
COPY --from=install /usr/src/app/apps/api/node_modules ./apps/api/node_modules

ARG APP_VERSION=unknown
ARG GIT_SHA=unknown
ENV APP_VERSION=$APP_VERSION
ENV GIT_SHA=$GIT_SHA

USER bun
EXPOSE 4000/tcp
ENTRYPOINT ["sh", "-c", "bun run ./apps/api/dist/migrate.js && bun run ./apps/api/dist/index.js"]

