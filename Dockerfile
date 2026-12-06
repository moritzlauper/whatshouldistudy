# syntax=docker/dockerfile:1
# whatshouldistudy as a self-contained Node server for the own server (see deploy/README.md).
# GitHub Actions builds it (.github/workflows/wsis-image.yml). The env file is mounted only while
# building, for the NEXT_PUBLIC_* values and read access to the facts store; it ends up in no layer.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
ENV WSIS_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 \
    VERCEL_GIT_REPO_OWNER=moritzlauper VERCEL_GIT_REPO_SLUG=whatshouldistudy
RUN --mount=type=secret,id=env,target=/app/.env.production.local,required=false \
    pnpm build && rm -f .next/standalone/.env*

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN useradd --system --uid 1001 app
COPY --from=build --chown=app /app/.next/standalone ./
COPY --from=build --chown=app /app/.next/static ./.next/static
COPY --from=build --chown=app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=10s --start-period=30s \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
