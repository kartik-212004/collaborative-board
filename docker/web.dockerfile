FROM node:24-alpine

WORKDIR /collabdraw

RUN corepack enable && corepack prepare pnpm@10.34.10 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm install --frozen-lockfile

RUN pnpm build:packages
RUN pnpm --filter web build

EXPOSE 3000

CMD ["sh", "-c", "pnpm --filter web exec next start --hostname 0.0.0.0 --port ${PORT:-3000}"]
