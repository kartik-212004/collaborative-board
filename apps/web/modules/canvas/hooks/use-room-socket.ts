"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatMessage, ConnectedUser, Shape, ShapeOp } from "../types";

export type ServerMessage =
  | {
      type: "init";
      roomId: string;
      shapes: Shape[];
      users: ConnectedUser[];
      self: ConnectedUser;
      chat: ChatMessage[];
    }
  | { type: "ops"; from: string; ops: ShapeOp[] }
  | { type: "preview"; from: string; shapes: Shape[] }
  | { type: "cursor"; from: string; x: number | null; y: number | null }
  | { type: "presence"; users: ConnectedUser[] }
  | { type: "chat"; chatMessage: ChatMessage }
  | { type: "error"; code: "room_not_found" | "bad_request" | "server_error"; message: string };

type VolatileMessage =
  | { type: "preview"; shapes: Shape[] }
  | { type: "cursor"; x: number; y: number }
  | { type: "cursor"; x: null; y: null }
  | { type: "chat"; message: string };

export type SocketStatus = "connecting" | "connected" | "reconnecting" | "room_not_found" | "signed_out";

export interface SocketHandlers {
  /** `pending` holds local ops made while offline; they are re-sent right after this call. */
  onInit: (message: Extract<ServerMessage, { type: "init" }>, pending: ShapeOp[]) => void;
  onMessage: (message: Exclude<ServerMessage, { type: "init" }>) => void;
}

function tokenExpired(token: string) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" && payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8080";

export function useRoomSocket(roomId: string, token: string | null, handlers: SocketHandlers) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const socketRef = useRef<WebSocket | null>(null);
  const pendingOps = useRef<ShapeOp[]>([]);
  const joined = useRef(false);
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const [invalidToken] = useState(() => !token || tokenExpired(token));

  useEffect(() => {
    if (!token || invalidToken) return;

    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const connect = () => {
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      socketRef.current = ws;
      joined.current = false;

      ws.onopen = () => ws.send(JSON.stringify({ type: "join", roomId }));

      ws.onmessage = (event) => {
        let message: ServerMessage;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }
        if (message.type === "init") {
          attempt = 0;
          joined.current = true;
          const pending = pendingOps.current;
          pendingOps.current = [];
          handlersRef.current.onInit(message, pending);
          if (pending.length) ws.send(JSON.stringify({ type: "ops", ops: pending }));
          setStatus("connected");
          return;
        }
        if (message.type === "error" && message.code === "room_not_found") {
          disposed = true;
          setStatus("room_not_found");
          ws.close();
          return;
        }
        handlersRef.current.onMessage(message);
      };

      ws.onclose = () => {
        joined.current = false;
        if (disposed) return;
        if (tokenExpired(token)) {
          setStatus("signed_out");
          return;
        }
        setStatus("reconnecting");
        const delay = Math.min(8000, 500 * 2 ** attempt++);
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [roomId, token, invalidToken]);

  const isOpen = () => joined.current && socketRef.current?.readyState === WebSocket.OPEN;

  /** Durable: queued while offline and replayed after reconnecting. */
  const sendOps = useCallback((ops: ShapeOp[]) => {
    if (ops.length === 0) return;
    if (isOpen()) socketRef.current!.send(JSON.stringify({ type: "ops", ops }));
    else pendingOps.current.push(...ops);
  }, []);

  /** Best effort: dropped while offline. */
  const sendVolatile = useCallback((message: VolatileMessage) => {
    if (isOpen()) socketRef.current!.send(JSON.stringify(message));
  }, []);

  return { status: invalidToken ? ("signed_out" as const) : status, sendOps, sendVolatile };
}
