export type StoredShape = { id: string; type: string; [key: string]: unknown };

/** A shape upsert (`shape` set) or delete (`shape: null`). */
export type ShapeOp = { id: string; shape: StoredShape | null };

export interface PresenceUser {
  id: string;
  name: string;
  photo?: string | null;
  isDrawing: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string | null;
  message: string;
  timestamp: number;
}

export type ClientMessage =
  | { type: "join"; roomId: string }
  | { type: "ops"; ops: ShapeOp[] }
  | { type: "preview"; shapes: StoredShape[] }
  | { type: "cursor"; x: number; y: number }
  | { type: "cursor"; x: null; y: null }
  | { type: "chat"; message: string };

export type ServerMessage =
  | {
      type: "init";
      roomId: string;
      shapes: StoredShape[];
      users: PresenceUser[];
      self: PresenceUser;
      chat: ChatMessage[];
    }
  | { type: "ops"; from: string; ops: ShapeOp[] }
  | { type: "preview"; from: string; shapes: StoredShape[] }
  | { type: "cursor"; from: string; x: number | null; y: number | null }
  | { type: "presence"; users: PresenceUser[] }
  | { type: "chat"; chatMessage: ChatMessage }
  | { type: "error"; code: "room_not_found" | "bad_request" | "server_error"; message: string };

const SHAPE_TYPES = new Set(["rectangle", "diamond", "ellipse", "arrow", "line", "pencil", "text"]);
const MAX_ID_LENGTH = 64;
const MAX_POINTS = 20_000;
const MAX_OPS = 2_000;
const MAX_PREVIEW_SHAPES = 500;
const MAX_CHAT_LENGTH = 2_000;
const ROOM_CODE = /^[A-Z0-9]{5}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

function isShape(value: unknown): value is StoredShape {
  if (!isRecord(value) || !isId(value.id) || typeof value.type !== "string") return false;
  if (!SHAPE_TYPES.has(value.type)) return false;
  if ("points" in value && (!Array.isArray(value.points) || value.points.length > MAX_POINTS)) return false;
  return true;
}

function isOp(value: unknown): value is ShapeOp {
  if (!isRecord(value) || !isId(value.id)) return false;
  if (value.shape === null) return true;
  return isShape(value.shape) && value.shape.id === value.id;
}

export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  switch (data.type) {
    case "join":
      return typeof data.roomId === "string" && ROOM_CODE.test(data.roomId.toUpperCase())
        ? { type: "join", roomId: data.roomId.toUpperCase() }
        : null;
    case "ops":
      return Array.isArray(data.ops) && data.ops.length <= MAX_OPS && data.ops.every(isOp)
        ? { type: "ops", ops: data.ops }
        : null;
    case "preview":
      return Array.isArray(data.shapes) &&
        data.shapes.length <= MAX_PREVIEW_SHAPES &&
        data.shapes.every(isShape)
        ? { type: "preview", shapes: data.shapes }
        : null;
    case "cursor":
      if (data.x === null && data.y === null) return { type: "cursor", x: null, y: null };
      return Number.isFinite(data.x) && Number.isFinite(data.y)
        ? { type: "cursor", x: data.x as number, y: data.y as number }
        : null;
    case "chat": {
      if (typeof data.message !== "string") return null;
      const message = data.message.trim().slice(0, MAX_CHAT_LENGTH);
      return message ? { type: "chat", message } : null;
    }
    default:
      return null;
  }
}
