FROM node:24-bookworm-slim

WORKDIR /app
RUN corepack enable && chown node:node /app
USER node

COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . .

ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000

CMD ["sh", "-c", "pnpm run db:migrate && exec pnpm run dev --hostname 0.0.0.0"]
