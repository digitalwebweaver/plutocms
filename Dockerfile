# One image for the web app, the worker and one-off scripts (migrate, seed, backups).
# ponytail: ships dev dependencies (tsx, drizzle-kit) so the worker and scripts run without a separate bundle step;
# switch to output: 'standalone' + a bundled worker if image size ever matters.
FROM node:22-bookworm-slim

# mariadb-client: mysqldump/mysql for backups (7A). tini: clean signal handling for node.
RUN apt-get update \
 && apt-get install -y --no-install-recommends mariadb-client tini ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && corepack enable

WORKDIR /app
ENV HUSKY=0 NEXT_TELEMETRY_DISABLED=1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

ENV NODE_ENV=production PORT=3000
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["pnpm", "exec", "next", "start", "-p", "3000"]
