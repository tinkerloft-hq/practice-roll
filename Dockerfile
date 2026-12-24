# syntax=docker/dockerfile:1
FROM node:24.23.0-alpine3.24 AS build
COPY --from=oven/bun:1.5.0-alpine /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /repo
# Manifests first, so the dependency layer is reused until the lockfile changes.
COPY --parents package.json bun.lock bunfig.toml apps/*/package.json packages/*/package.json ./
# --ignore-scripts skips lefthook's git hook install, which needs a .git folder.
RUN --mount=type=cache,id=bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --filter @practice-roll/web
COPY . .
ARG PUBLIC_ENGINE_URL=melon-limon/practice-roll
ENV PUBLIC_ENGINE_URL=$PUBLIC_ENGINE_URL
RUN bun run --filter @practice-roll/web build

FROM caddy:2.11.9-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/build /srv
ENV XDG_CONFIG_HOME=/tmp/config XDG_DATA_HOME=/tmp/data
USER 65534:65534
EXPOSE 8080
