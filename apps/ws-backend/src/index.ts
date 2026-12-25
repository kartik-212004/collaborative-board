import { prisma } from "@repo/prisma/client";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import http, { type IncomingMessage } from "node:http";
import { WebSocket, WebSocketServer } from "ws";

import { type ClientMessage, type ServerMessage, parseClientMessage } from "./protocol.js";
import { type Connection, type Room, flushAllRooms, getRoom, leaveRoom, roomStats } from "./rooms.js";

// Render injects PORT and scans that port. Local runs still use WEBSOCKET_PORT.
const PORT = Number(process.env.PORT || process.env.WEBSOCKET_PORT) || 8080;
const SECRET_KEY = process.env.SECRET_KEY;
const HEARTBEAT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;

if (!SECRET_KEY) {
  throw new Error("SECRET_KEY is not set");
}

const server = http.createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
    res.end(JSON.stringify({ success: true, timestamp: new Date().toISOString(), ...roomStats() }));
    return;
  }
  res.writeHead(426, { "Content-Type": "text/plain" });
  res.end("Upgrade Required");
});

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });

interface Identity {
  accountId: string;
  name: string;
  photo: string | null;
}

async function authenticate(req: IncomingMessage): Promise<Identity | null> {
  const token = new URL(req.url ?? "/", "http://localhost").searchParams.get("token");
  if (!token) return null;

  let accountId: unknown;
  try {
    const payload = jwt.verify(token, SECRET_KEY!);
    accountId = typeof payload === "object" ? payload.id : undefined;
  } catch {
    return null;
  }
  if (typeof accountId !== "string") return null;

  const user = await prisma.user.findUnique({
    where: { id: accountId },
    select: { name: true, photo: true },
  });
  return user ? { accountId, name: user.name, photo: user.photo } : null;
}

server.on("upgrade", (req, socket, head) => {
  socket.on("error", () => socket.destroy());

  authenticate(req)
    .catch((error) => {
      console.error("auth failed", error);
      return null;
    })
    .then((identity) => {
      if (!identity) {
        socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, identity));
    });
});

function send(ws: WebSocket, message: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

const connections = new Set<Connection>();

function onConnection(ws: WebSocket, identity: Identity) {
  const conn: Connection = {
    ws,
    accountId: identity.accountId,
    presence: { id: randomUUID(), name: identity.name, photo: identity.photo, isDrawing: false },
    room: null,
    alive: true,
  };
  connections.add(conn);

  ws.on("pong", () => {
    conn.alive = true;
  });

  ws.on("message", (raw, isBinary) => {
    const message = isBinary ? null : parseClientMessage(raw.toString());
    if (!message) {
      send(ws, { type: "error", code: "bad_request", message: "Invalid message" });
      return;
    }
    handleMessage(conn, message).catch((error) => {
      console.error("message failed", error);
      send(ws, { type: "error", code: "server_error", message: "Something went wrong" });
    });
  });

  ws.on("close", () => {
    connections.delete(conn);
    leaveRoom(conn);
  });
}

async function handleMessage(conn: Connection, message: ClientMessage) {
  if (message.type === "join") {
    const room = await getRoom(message.roomId);
    if (conn.ws.readyState !== WebSocket.OPEN) return;
    if (!room) {
      send(conn.ws, { type: "error", code: "room_not_found", message: "Room not found" });
      return;
    }
    if (conn.room !== room) {
      leaveRoom(conn);
      conn.room = room;
      room.clients.add(conn);
      room.broadcast({ type: "presence", users: room.users }, conn);
    }
    send(conn.ws, {
      type: "init",
      roomId: room.slug,
      shapes: Array.from(room.shapes.values()),
      users: room.users,
      self: conn.presence,
      chat: room.chat,
    });
    return;
  }

  const room = conn.room;
  if (!room) return;

  switch (message.type) {
    case "ops": {
      room.applyOps(message.ops);
      room.broadcast({ type: "ops", from: conn.presence.id, ops: message.ops }, conn);
      setDrawing(conn, room, false);
      break;
    }
    case "preview": {
      room.broadcast({ type: "preview", from: conn.presence.id, shapes: message.shapes }, conn);
      setDrawing(conn, room, message.shapes.length > 0);
      break;
    }
    case "cursor": {
      room.broadcast({ type: "cursor", from: conn.presence.id, x: message.x, y: message.y }, conn);
      break;
    }
    case "chat": {
      const chatMessage = {
        id: randomUUID(),
        userId: conn.presence.id,
        userName: conn.presence.name,
        userPhoto: conn.presence.photo,
        message: message.message,
        timestamp: Date.now(),
      };
      room.addChat(chatMessage);
      room.broadcast({ type: "chat", chatMessage });
      break;
    }
  }
}

function setDrawing(conn: Connection, room: Room, isDrawing: boolean) {
  if (conn.presence.isDrawing === isDrawing) return;
  conn.presence.isDrawing = isDrawing;
  room.broadcast({ type: "presence", users: room.users });
}

const heartbeat = setInterval(() => {
  for (const conn of connections) {
    if (!conn.alive) {
      conn.ws.terminate();
      continue;
    }
    conn.alive = false;
    conn.ws.ping();
  }
}, HEARTBEAT_MS);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`WebSocket server listening on 0.0.0.0:${PORT}`);
});

// Render spins idle free instances down; pinging the public URL keeps this one warm.
const publicUrl = process.env.RENDER_EXTERNAL_URL;
if (publicUrl) {
  setInterval(
    () => {
      fetch(`${publicUrl}/health`).catch((error) => console.error("self-ping failed", error));
    },
    4 * 60 * 1000
  );
}

async function shutdown() {
  clearInterval(heartbeat);
  for (const ws of wss.clients) ws.close(1001, "Server restarting");
  server.close();
  await flushAllRooms();
  await prisma.$disconnect();
  process.exit(0);
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
