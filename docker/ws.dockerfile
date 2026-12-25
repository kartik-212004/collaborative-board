FROM node:24-alpine

WORKDIR /collabdraw

RUN corepack enable && corepack prepare pnpm@10.34.10 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/ws-backend ./apps/ws-backend

RUN pnpm install --frozen-lockfile

RUN pnpm --filter ws-backend build

EXPOSE 8080

CMD ["pnpm", "--filter", "ws-backend", "exec", "node", "dist/index.js"]
