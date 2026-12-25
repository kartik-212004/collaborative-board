import { Prisma, prisma } from "@repo/prisma/client";
import { WebSocket } from "ws";

import type { ChatMessage, PresenceUser, ServerMessage, ShapeOp, StoredShape } from "./protocol.js";

const CHAT_HISTORY = 100;

export interface Connection {
  ws: WebSocket;
  accountId: string;
  presence: PresenceUser;
  room: Room | null;
  alive: boolean;
}

export class Room {
  readonly clients = new Set<Connection>();
  readonly chat: ChatMessage[] = [];
  private persistChain: Promise<void> = Promise.resolve();

  constructor(
    readonly slug: string,
    readonly dbId: string,
    /** Insertion order is z-order, matching `createdAt` order in the database. */
    readonly shapes: Map<string, StoredShape>
  ) {}

  get users(): PresenceUser[] {
    return Array.from(this.clients, (c) => c.presence);
  }

  broadcast(message: ServerMessage, except?: Connection) {
    const data = JSON.stringify(message);
    for (const client of this.clients) {
      if (client !== except && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(data);
      }
    }
  }

  applyOps(ops: ShapeOp[]) {
    for (const op of ops) {
      if (op.shape) this.shapes.set(op.id, op.shape);
      else this.shapes.delete(op.id);
    }
    this.enqueue(() => persistOps(this.dbId, ops));
  }

  addChat(message: ChatMessage) {
    this.chat.push(message);
    if (this.chat.length > CHAT_HISTORY) this.chat.shift();
  }

  /** Resolves once every queued write has reached the database. */
  idle() {
    return this.persistChain;
  }

  private enqueue(task: () => Promise<void>) {
    this.persistChain = this.persistChain.then(task).catch((error) => {
      console.error(`[room ${this.slug}] failed to persist`, error);
    });
  }
}

async function persistOps(roomId: string, ops: ShapeOp[]) {
  await prisma.$transaction(async (tx) => {
    for (const op of ops) {
      if (!op.shape) {
        await tx.shape.deleteMany({ where: { id: op.id, roomId } });
        continue;
      }
      const data = op.shape as Prisma.InputJsonValue;
      const { count } = await tx.shape.updateMany({ where: { id: op.id, roomId }, data: { data } });
      if (count === 0) {
        // skipDuplicates: an id owned by another room is ignored instead of aborting the batch.
        await tx.shape.createMany({ data: [{ id: op.id, roomId, data }], skipDuplicates: true });
      }
    }
  });
}

const rooms = new Map<string, Room>();
const loading = new Map<string, Promise<Room | null>>();

export function roomStats() {
  let connections = 0;
  for (const room of rooms.values()) connections += room.clients.size;
  return { activeRooms: rooms.size, activeConnections: connections };
}

export function getRoom(slug: string): Promise<Room | null> {
  const existing = rooms.get(slug);
  if (existing) return Promise.resolve(existing);

  let pending = loading.get(slug);
  if (!pending) {
    pending = loadRoom(slug).finally(() => loading.delete(slug));
    loading.set(slug, pending);
  }
  return pending;
}

async function loadRoom(slug: string): Promise<Room | null> {
  const record = await prisma.room.findUnique({ where: { slug }, select: { id: true } });
  if (!record) return null;

  const rows = await prisma.shape.findMany({
    where: { roomId: record.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, data: true },
  });
  const shapes = new Map(rows.map((row) => [row.id, row.data as StoredShape]));
  const room = new Room(slug, record.id, shapes);
  rooms.set(slug, room);
  return room;
}

export function leaveRoom(conn: Connection) {
  const room = conn.room;
  if (!room) return;

  room.clients.delete(conn);
  conn.room = null;

  if (room.clients.size > 0) {
    room.broadcast({ type: "preview", from: conn.presence.id, shapes: [] });
    room.broadcast({ type: "cursor", from: conn.presence.id, x: null, y: null });
    room.broadcast({ type: "presence", users: room.users });
    return;
  }

  // Keep the in-memory copy until pending writes land, so a quick rejoin never reads stale rows.
  void room.idle().then(() => {
    if (room.clients.size === 0 && rooms.get(room.slug) === room) rooms.delete(room.slug);
  });
}

export async function flushAllRooms() {
  await Promise.all(Array.from(rooms.values(), (room) => room.idle()));
}
