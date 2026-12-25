"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/hooks/use-auth";

import {
  BoardMenu,
  BoardMessage,
  ChatPanel,
  DrawingCanvas,
  HintProvider,
  PropertiesPanel,
  ReconnectingBanner,
  RoomBar,
  ShortcutsDialog,
  ToolHint,
  Toolbar,
  WelcomeHint,
  ZoomControls,
} from "@/modules/canvas/components";
import { moveShape, unionBounds } from "@/modules/canvas/geometry";
import { useBoard, useKeyboardShortcuts, useRoomSocket } from "@/modules/canvas/hooks";
import { LiveLayer } from "@/modules/canvas/live";
import { exportPng } from "@/modules/canvas/render";
import {
  type ChatMessage,
  type ConnectedUser,
  DEFAULT_STYLE,
  MAX_ZOOM,
  MIN_ZOOM,
  type Point,
  type Shape,
  type ShapeOp,
  type ShapeStyle,
  type Tool,
  type View,
  generateShapeId,
  userColor,
} from "@/modules/canvas/types";

const DRAWING_TOOLS = new Set<Tool>(["rectangle", "diamond", "ellipse", "arrow", "line", "pencil", "text"]);
const LIVE_INTERVAL = 40;
const DOT_GAP = 24;
const THEME_KEY = "board-theme";
/** Same trick Excalidraw uses: one palette, inverted for the dark board. */
const DARK_CANVAS = { filter: "invert(93%) hue-rotate(180deg)" };

/** Leading + trailing throttle; `flush` sends immediately and drops anything pending. */
function throttle<T>(send: (value: T) => void, ms: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: T | undefined;
  const flush = (value: T) => {
    clearTimeout(timer);
    timer = undefined;
    last = Date.now();
    send(value);
  };
  return {
    flush,
    call(value: T) {
      const wait = ms - (Date.now() - last);
      if (wait <= 0) return flush(value);
      pending = value;
      timer ??= setTimeout(() => flush(pending as T), wait);
    },
  };
}

function withStyle(shape: Shape, patch: Partial<ShapeStyle>): Shape {
  const next: Shape = { ...shape };
  if (patch.strokeColor !== undefined) next.strokeColor = patch.strokeColor;
  if (patch.strokeWidth !== undefined) next.strokeWidth = patch.strokeWidth;
  if (patch.strokeStyle !== undefined) next.strokeStyle = patch.strokeStyle;
  if (patch.opacity !== undefined) next.opacity = patch.opacity;
  if (
    patch.fillColor !== undefined &&
    (next.type === "rectangle" || next.type === "diamond" || next.type === "ellipse")
  ) {
    next.fillColor = patch.fillColor;
  }
  if (patch.rounded !== undefined && next.type === "rectangle") next.borderRadius = patch.rounded ? 12 : 0;
  if (patch.fontSize !== undefined) {
    if (next.type === "text") next.fontSize = patch.fontSize;
    else if (next.label) next.labelFontSize = patch.fontSize;
  }
  return next;
}

export default function RoomPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId.toUpperCase();
  const router = useRouter();
  const { token, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !token) router.replace(`/signin?next=${encodeURIComponent(`/rooms/${roomId}`)}`);
  }, [isLoading, token, roomId, router]);

  if (isLoading || !token) return <main className="fixed inset-0 bg-board" />;
  return <Board key={roomId} roomId={roomId} token={token} />;
}

function Board({ roomId, token }: { roomId: string; token: string }) {
  const router = useRouter();
  const [live] = useState(() => new LiveLayer());
  const sendOpsRef = useRef<(ops: ShapeOp[]) => void>(() => {});
  const board = useBoard((ops) => sendOpsRef.current(ops));
  const { shapes, shapesRef, selectedIds, setSelectedIds, commit, applyRemote, reset, undo, redo } = board;

  const [tool, setTool] = useState<Tool>("select");
  const [style, setStyle] = useState<ShapeStyle>(DEFAULT_STYLE);
  const [view, setView] = useState<View>({ zoom: 1, pan: { x: 0, y: 0 } });
  const [users, setUsers] = useState<ConnectedUser[]>([]);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === "dark");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("board-dark", dark);
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    return () => root.classList.remove("board-dark");
  }, [dark]);

  const usersRef = useRef(users);
  const chatOpenRef = useRef(chatOpen);
  const selfRef = useRef(selfId);
  useEffect(() => {
    usersRef.current = users;
    chatOpenRef.current = chatOpen;
    selfRef.current = selfId;
  });

  const { status, sendOps, sendVolatile } = useRoomSocket(roomId, token, {
    onInit(message, pending) {
      reset(message.shapes);
      if (pending.length) applyRemote(pending);
      live.clear();
      setUsers(message.users);
      setSelfId(message.self.id);
      setChat(message.chat);
    },
    onMessage(message) {
      switch (message.type) {
        case "ops":
          applyRemote(message.ops);
          live.setPreview(message.from, []);
          break;
        case "preview":
          live.setPreview(message.from, message.shapes);
          break;
        case "cursor": {
          const user = usersRef.current.find((u) => u.id === message.from);
          live.setCursor(
            message.from,
            message.x === null || message.y === null || !user
              ? null
              : { x: message.x, y: message.y, name: user.name, color: userColor(user.id) }
          );
          break;
        }
        case "presence":
          setUsers(message.users);
          live.retain(new Set(message.users.map((u) => u.id)));
          break;
        case "chat":
          setChat((prev) => [...prev, message.chatMessage].slice(-100));
          if (!chatOpenRef.current && message.chatMessage.userId !== selfRef.current) setUnread((n) => n + 1);
          break;
        case "error":
          console.warn(`[board] ${message.code}: ${message.message}`);
          break;
      }
    },
  });

  useEffect(() => {
    sendOpsRef.current = sendOps;
  }, [sendOps]);

  useEffect(() => {
    if (status === "signed_out") router.replace(`/signin?next=${encodeURIComponent(`/rooms/${roomId}`)}`);
  }, [status, roomId, router]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  const previewThrottle = useMemo(
    () => throttle<Shape[]>((shapes) => sendVolatile({ type: "preview", shapes }), LIVE_INTERVAL),
    [sendVolatile]
  );
  const cursorThrottle = useMemo(
    () =>
      throttle<Point | null>(
        (p) => sendVolatile(p ? { type: "cursor", x: p.x, y: p.y } : { type: "cursor", x: null, y: null }),
        LIVE_INTERVAL
      ),
    [sendVolatile]
  );
  const onPreview = useCallback(
    (s: Shape[]) => (s.length ? previewThrottle.call(s) : previewThrottle.flush(s)),
    [previewThrottle]
  );
  const onCursor = useCallback(
    (p: Point | null) => (p ? cursorThrottle.call(p) : cursorThrottle.flush(null)),
    [cursorThrottle]
  );

  const selection = useMemo(() => {
    const ids = new Set(selectedIds);
    return shapes.filter((s) => ids.has(s.id));
  }, [shapes, selectedIds]);

  const changeStyle = useCallback(
    (patch: Partial<ShapeStyle>) => {
      setStyle((s) => ({ ...s, ...patch }));
      if (selection.length) commit(selection.map((s) => ({ id: s.id, shape: withStyle(s, patch) })));
    },
    [selection, commit]
  );

  const deleteSelection = useCallback(
    () => commit(selection.map((s) => ({ id: s.id, shape: null }))),
    [selection, commit]
  );

  const duplicateSelection = useCallback(() => {
    if (!selection.length) return;
    const copies = selection.map((s) => ({ ...moveShape(s, 16, 16), id: generateShapeId() }));
    commit(copies.map((s) => ({ id: s.id, shape: s })));
    setSelectedIds(copies.map((s) => s.id));
  }, [selection, commit, setSelectedIds]);

  /** New shapes go on top, so reordering is a delete + re-add of whichever side should move up. */
  const reorder = useCallback(
    (to: "front" | "back") => {
      const ids = new Set(selectedIds);
      const lift = shapesRef.current.filter((s) => (to === "front" ? ids.has(s.id) : !ids.has(s.id)));
      commit(
        lift.flatMap((s) => [
          { id: s.id, shape: null },
          { id: s.id, shape: s },
        ])
      );
    },
    [selectedIds, shapesRef, commit]
  );

  const zoomTo = useCallback((target: (zoom: number) => number) => {
    setView((v) => {
      const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, target(v.zoom)));
      const k = zoom / v.zoom;
      return {
        zoom,
        pan: { x: center.x - (center.x - v.pan.x) * k, y: center.y - (center.y - v.pan.y) * k },
      };
    });
  }, []);
  const zoomBy = useCallback((factor: number) => zoomTo((z) => z * factor), [zoomTo]);
  const resetZoom = useCallback(() => zoomTo(() => 1), [zoomTo]);
  const zoomToFit = useCallback(() => {
    const b = unionBounds(shapesRef.current);
    if (!b) return setView({ zoom: 1, pan: { x: 0, y: 0 } });
    const pad = 96;
    const zoom = Math.min(
      2,
      Math.max(
        MIN_ZOOM,
        Math.min((window.innerWidth - pad * 2) / b.width, (window.innerHeight - pad * 2) / b.height)
      )
    );
    setView({
      zoom,
      pan: {
        x: window.innerWidth / 2 - (b.x + b.width / 2) * zoom,
        y: window.innerHeight / 2 - (b.y + b.height / 2) * zoom,
      },
    });
  }, [shapesRef]);

  const copyLink = useCallback(async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/rooms/${roomId}`);
    setNotice("Invite link copied");
  }, [roomId]);

  const exportImage = useCallback(() => {
    const url = exportPng(shapesRef.current);
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `board-${roomId}.png`;
    a.click();
  }, [shapesRef, roomId]);

  const clearBoard = useCallback(() => {
    commit(shapesRef.current.map((s) => ({ id: s.id, shape: null })));
    setNotice("Board cleared. Press Ctrl Z to bring it back.");
  }, [shapesRef, commit]);

  useKeyboardShortcuts({
    setTool,
    undo,
    redo,
    deleteSelection,
    duplicateSelection,
    selectAll: () => {
      setTool("select");
      setSelectedIds(shapesRef.current.map((s) => s.id));
    },
    escape: () => (selectedIds.length ? setSelectedIds([]) : setTool("select")),
    nudge: (dx, dy) =>
      selection.length && commit(selection.map((s) => ({ id: s.id, shape: moveShape(s, dx, dy) }))),
    zoomBy,
    resetZoom,
    zoomToFit,
    toggleHelp: () => setHelpOpen((open) => !open),
  });

  const toggleTheme = useCallback(() => setDark((d) => !d), []);
  const toggleChat = useCallback(() => {
    setChatOpen((open) => !open);
    setUnread(0);
  }, []);
  const sendChat = useCallback((message: string) => sendVolatile({ type: "chat", message }), [sendVolatile]);

  if (status === "room_not_found") {
    return (
      <BoardMessage
        title={`There's no room ${roomId}`}
        body="Check the code with whoever invited you, or start a new room of your own."
        action={{ href: "/rooms", label: "Go to rooms" }}
      />
    );
  }

  const showProperties = selection.length > 0 || DRAWING_TOOLS.has(tool);
  const ready = status === "connected" || status === "reconnecting";
  let dotGap = DOT_GAP * view.zoom;
  while (dotGap < 12) dotGap *= 2;

  return (
    <HintProvider delay={400}>
      <main className="fixed inset-0 overflow-hidden bg-board text-board-ink">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(var(--board-dot) 1px, transparent 1.2px)",
            backgroundSize: `${dotGap}px ${dotGap}px`,
            backgroundPosition: `${view.pan.x}px ${view.pan.y}px`,
          }}
        />

        <div className="absolute inset-0" style={dark ? DARK_CANVAS : undefined}>
          <DrawingCanvas
            shapes={shapes}
            selectedIds={selectedIds}
            tool={tool}
            style={style}
            view={view}
            live={live}
            onViewChange={setView}
            onCommit={commit}
            onSelect={setSelectedIds}
            onToolChange={setTool}
            onPreview={onPreview}
            onCursor={onCursor}
          />
        </div>

        {ready && shapes.length === 0 && <WelcomeHint roomId={roomId} />}
        {!ready && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-board-mute">
            Joining room {roomId}
          </div>
        )}

        <div className="absolute top-3 left-3 sm:top-4 sm:left-4">
          <BoardMenu
            canClear={shapes.length > 0}
            dark={dark}
            onToggleTheme={toggleTheme}
            onCopyLink={copyLink}
            onExport={exportImage}
            onClear={clearBoard}
            onShortcuts={() => setHelpOpen(true)}
            onLeave={() => router.push("/rooms")}
          />
        </div>

        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col-reverse items-center gap-2 sm:top-4 sm:bottom-auto sm:flex-col">
          <div className="relative">
            <Toolbar tool={tool} onChange={setTool} />
            {ready && shapes.length === 0 && <ToolHint />}
          </div>
          {status === "reconnecting" && <ReconnectingBanner />}
        </div>

        <div className="absolute top-3 right-3 sm:top-4 sm:right-4">
          <RoomBar
            roomId={roomId}
            users={users}
            selfId={selfId}
            chatOpen={chatOpen}
            unread={unread}
            onToggleChat={toggleChat}
          />
        </div>

        {showProperties && (
          <div className="absolute top-16 left-3 max-h-[calc(100vh-9rem)] [scrollbar-width:thin] [scrollbar-color:#2A2D33_transparent] overflow-y-auto rounded-xl sm:top-[4.5rem] sm:left-4">
            <PropertiesPanel
              tool={tool}
              selection={selection}
              style={style}
              onChange={changeStyle}
              onLayer={reorder}
              onDuplicate={duplicateSelection}
              onDelete={deleteSelection}
            />
          </div>
        )}

        <div className="absolute bottom-4 left-4 hidden sm:block">
          <ZoomControls
            zoom={view.zoom}
            canUndo={board.canUndo}
            canRedo={board.canRedo}
            onZoomBy={zoomBy}
            onReset={resetZoom}
            onUndo={undo}
            onRedo={redo}
          />
        </div>

        {chatOpen && (
          <div className="absolute inset-x-3 top-16 bottom-20 sm:inset-x-auto sm:top-[4.5rem] sm:right-4 sm:bottom-4 sm:w-80">
            <ChatPanel messages={chat} selfId={selfId} onSend={sendChat} onClose={toggleChat} />
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="island absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 text-sm text-board-ink sm:bottom-4">
            {notice}
          </div>
        )}

        <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
      </main>
    </HintProvider>
  );
}
