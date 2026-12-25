# CollabDraw

A real-time collaborative whiteboard application built with Next.js, WebSockets,
PostgreSQL, and HTML5 Canvas. Create rooms, invite collaborators, and draw
together in real-time — like Excalidraw, but self-hostable.

## Architecture

![Collabdraw](./apps/web/public/collabdraw.png)

## Monorepo Structure

This project uses **Turborepo** + **pnpm workspaces** for monorepo management.

### Apps

| App               | Description                                             | Port |
| ----------------- | ------------------------------------------------------- | ---- |
| `apps/web`        | Next.js 16 frontend + API routes (Auth, Rooms)          | 3000 |
| `apps/ws-backend` | Standalone WebSocket server for real-time collaboration | 8080 |

### Shared Packages

| Package                   | Description                           |
| ------------------------- | ------------------------------------- |
| `@repo/prisma`            | Prisma client, schema, and migrations |
| `@repo/typescript-config` | Shared TypeScript configurations      |
| `@repo/eslint-config`     | Shared ESLint configurations          |

## API Endpoints

| Method | Route         | Auth | Description                    |
| ------ | ------------- | ---- | ------------------------------ |
| POST   | `/api/signup` | No   | Create a new user              |
| POST   | `/api/signin` | No   | Authenticate and get JWT token |
| POST   | `/api/room`   | Yes  | Create a room, or check a code |
| GET    | `/api/health` | No   | Health check                   |
| GET    | `/api/ping`   | No   | Ping WebSocket server status   |

## Drawing Tools & Shortcuts

| Key       | Tool              |
| --------- | ----------------- |
| `H`       | Hand (pan)        |
| `V` / `1` | Select            |
| `R` / `2` | Rectangle         |
| `D` / `3` | Diamond           |
| `O` / `4` | Ellipse           |
| `A` / `5` | Arrow             |
| `L` / `6` | Line              |
| `P` / `7` | Pencil (freehand) |
| `T` / `8` | Text              |
| `E` / `0` | Eraser            |

**Actions:** `Ctrl+Z` undo, `Ctrl+Shift+Z` redo, `Ctrl+A` select all, `Ctrl+D`
duplicate, `Delete` remove, arrow keys nudge, `Ctrl +/-` zoom, `Ctrl+0` reset
zoom, `Shift+1` fit everything, `Space`+drag pan, `Alt`+drag duplicate, `?` all
shortcuts.

## Tech Stack

| Layer            | Technology                                      |
| ---------------- | ----------------------------------------------- |
| Monorepo         | Turborepo + pnpm workspaces                     |
| Frontend         | Next.js 16 (App Router), React 19, Tailwind CSS |
| UI Components    | Base UI, Lucide icons, shadcn/ui                |
| Canvas           | Raw HTML5 Canvas 2D API                         |
| WebSocket Server | Node.js `ws` library                            |
| Database         | PostgreSQL 16                                   |
| ORM              | Prisma 7                                        |
| Auth             | JWT (`jsonwebtoken`)                            |
| Validation       | Zod                                             |
| Containerization | Docker + Docker Compose                         |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+)
- [pnpm](https://pnpm.io/) package manager
- [Docker](https://www.docker.com/) & Docker Compose

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/your-username/collaborative-board.git
   cd collaborative-board
   ```

2. **Install dependencies:**

   ```bash
   pnpm install
   ```

3. **Set up environment variables:**

   ```bash
   cp .env.example .env
   ln -sfn ../../.env apps/web/.env.local
   ```

   Then set `SECRET_KEY` to a long random string. If port 8080 is already in
   use, change `WEBSOCKET_PORT` and `NEXT_PUBLIC_WS_URL` to a free port.

4. **Start the database:**

   ```bash
   docker compose up -d database
   ```

5. **Run database migrations:**

   ```bash
   pnpm --filter @repo/prisma db:push
   ```

6. **Generate Prisma client:**

   ```bash
   pnpm --filter @repo/prisma build
   ```

7. **Start development servers:**

   ```bash
   pnpm dev
   ```

   This starts both the Next.js app (port 3000) and the WebSocket server (port
   8080).

### Docker Deployment

Use the provided `Makefile` for containerized deployment:

| Command              | Description                                       |
| -------------------- | ------------------------------------------------- |
| `make start`         | Build images and start all services               |
| `make build`         | Build both frontend and backend Docker images     |
| `make build-web`     | Build frontend image only                         |
| `make build-backend` | Build backend image only                          |
| `make run`           | Start database, run migrations, launch containers |
| `make stop`          | Stop and remove all containers                    |
| `make clean`         | Remove containers, images, and network            |
| `make help`          | Show all available commands                       |

**Services after `make start`:**

| Service    | URL                   |
| ---------- | --------------------- |
| Frontend   | http://localhost:3000 |
| WebSocket  | ws://localhost:8080   |
| PostgreSQL | localhost:5432        |
