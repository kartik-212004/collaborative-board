"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  HANDLE_CURSORS,
  type ResizeHandle,
  fitShape,
  getBounds,
  handleAt,
  lineHeight,
  measureText,
  moveShape,
  normalize,
  resetTextMetrics,
  resizeBounds,
  shapeAt,
  snapAngle,
  unionBounds,
} from "../geometry";
import type { LiveLayer } from "../live";
import { renderScene } from "../render";
import {
  type Bounds,
  FONT_FAMILY,
  MAX_ZOOM,
  MIN_ZOOM,
  type Point,
  type Shape,
  type ShapeOp,
  type ShapeStyle,
  type TextShape,
  type Tool,
  type View,
  generateShapeId,
} from "../types";

interface DrawingCanvasProps {
  shapes: Shape[];
  selectedIds: string[];
  tool: Tool;
  style: ShapeStyle;
  view: View;
  live: LiveLayer;
  onViewChange: (view: View) => void;
  onCommit: (ops: ShapeOp[]) => void;
  onSelect: (ids: string[]) => void;
  onToolChange: (tool: Tool) => void;
  onPreview: (shapes: Shape[]) => void;
  onCursor: (point: Point | null) => void;
}

type Interaction =
  | { kind: "pan"; last: Point }
  | { kind: "create"; id: string; start: Point }
  | { kind: "pencil"; id: string; points: Point[] }
  | { kind: "move"; start: Point; originals: Shape[]; duplicate: boolean; moved: boolean }
  | { kind: "resize"; start: Point; original: Shape; bounds: Bounds; handle: ResizeHandle }
  | { kind: "endpoint"; original: Shape & { points: Point[] }; end: "start" | "end" }
  | { kind: "marquee"; start: Point; base: string[] }
  | { kind: "erase" };

interface TextEditor {
  mode: "new" | "text" | "label";
  id: string;
  x: number;
  y: number;
  value: string;
  fontSize: number;
  color: string;
}

const HIT_TOLERANCE = 6;
const TOOL_CURSORS: Record<Tool, string> = {
  select: "default",
  hand: "grab",
  eraser: "cell",
  text: "text",
  rectangle: "crosshair",
  diamond: "crosshair",
  ellipse: "crosshair",
  arrow: "crosshair",
  line: "crosshair",
  pencil: "crosshair",
};
const SHAPE_TOOLS = new Set<Tool>(["rectangle", "diamond", "ellipse", "arrow", "line"]);

function baseStyle(style: ShapeStyle) {
  return {
    strokeColor: style.strokeColor,
    strokeWidth: style.strokeWidth,
    strokeStyle: style.strokeStyle,
    fillColor: style.fillColor,
    opacity: style.opacity,
  };
}

function createShape(
  tool: Tool,
  id: string,
  start: Point,
  end: Point,
  style: ShapeStyle,
  constrain: boolean
): Shape | null {
  let w = end.x - start.x;
  let h = end.y - start.y;
  if (constrain && (tool === "rectangle" || tool === "diamond" || tool === "ellipse")) {
    const size = Math.max(Math.abs(w), Math.abs(h));
    w = size * Math.sign(w || 1);
    h = size * Math.sign(h || 1);
  }
  const b = normalize({ x: start.x, y: start.y, width: w, height: h });
  const base = { id, ...baseStyle(style) };

  switch (tool) {
    case "rectangle":
      return { ...base, type: "rectangle", ...b, borderRadius: style.rounded ? 12 : 0 };
    case "diamond":
      return { ...base, type: "diamond", ...b };
    case "ellipse":
      return {
        ...base,
        type: "ellipse",
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
        radiusX: b.width / 2,
        radiusY: b.height / 2,
      };
    case "arrow":
    case "line": {
      const to = constrain ? snapAngle(start, end) : end;
      return { ...base, fillColor: "transparent", type: tool, x: start.x, y: start.y, points: [start, to] };
    }
    default:
      return null;
  }
}

function isMeaningful(shape: Shape) {
  const b = getBounds(shape);
  return b.width > 2 || b.height > 2;
}

function DrawingCanvasImpl(props: DrawingCanvasProps) {
  const { shapes, selectedIds, view, live, tool } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const propsRef = useRef(props);
  const size = useRef({ width: 0, height: 0, dpr: 1 });
  const interaction = useRef<Interaction | null>(null);
  const drafts = useRef(new Map<string, Shape | null>());
  const marquee = useRef<Bounds | null>(null);
  const spaceDown = useRef(false);
  const frame = useRef(0);

  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorTool, setCursorTool] = useState(tool);
  if (cursorTool !== tool) {
    setCursorTool(tool);
    setCursor(null);
  }
  const [editor, setEditor] = useState<TextEditor | null>(null);
  const editorRef = useRef(editor);

  useLayoutEffect(() => {
    propsRef.current = props;
    editorRef.current = editor;
  });

  const render = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      const p = propsRef.current;
      const ed = editorRef.current;
      const hidden = new Set<string>();
      let sceneDrafts = drafts.current;
      if (ed?.mode === "text") hidden.add(ed.id);
      if (ed?.mode === "label") {
        const shape = p.shapes.find((s) => s.id === ed.id);
        if (shape) sceneDrafts = new Map(sceneDrafts).set(shape.id, { ...shape, label: undefined });
      }
      renderScene(ctx, size.current.dpr, {
        view: p.view,
        width: size.current.width,
        height: size.current.height,
        shapes: p.shapes,
        drafts: sceneDrafts,
        remote: p.live.remoteShapes(),
        selected: new Set(p.selectedIds),
        hiddenIds: hidden,
        marquee: marquee.current,
        cursors: p.live.cursors.values(),
      });
    });
  }, []);

  useEffect(render, [render, shapes, selectedIds, view, editor]);
  useEffect(() => live.subscribe(render), [live, render]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      size.current = { width, height, dpr };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      render();
    });
    observer.observe(canvas);
    void document.fonts?.ready.then(() => {
      resetTextMetrics();
      render();
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [render]);

  const toBoard = useCallback((clientX: number, clientY: number): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const { zoom, pan } = propsRef.current.view;
    return { x: (clientX - rect.left - pan.x) / zoom, y: (clientY - rect.top - pan.y) / zoom };
  }, []);

  const toScreen = (p: Point) => ({ x: p.x * view.zoom + view.pan.x, y: p.y * view.zoom + view.pan.y });

  const publishPreview = () => {
    const previews: Shape[] = [];
    for (const shape of drafts.current.values()) if (shape) previews.push(shape);
    propsRef.current.onPreview(previews);
  };

  const cancelInteraction = useCallback(() => {
    const hadDrafts = drafts.current.size > 0;
    interaction.current = null;
    drafts.current.clear();
    marquee.current = null;
    if (hadDrafts) propsRef.current.onPreview([]);
    render();
  }, [render]);

  // Space-to-pan and Escape-to-cancel are local to the canvas; other shortcuts live on the page.
  useEffect(() => {
    const isTyping = (e: KeyboardEvent) =>
      e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.key === " " && !spaceDown.current) {
        e.preventDefault();
        spaceDown.current = true;
        setCursor("grab");
      }
      if (e.key === "Escape" && interaction.current) cancelInteraction();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") {
        spaceDown.current = false;
        setCursor(null);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [cancelInteraction]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { zoom, pan } = propsRef.current.view;
      if (e.ctrlKey || e.metaKey) {
        const rect = canvas.getBoundingClientRect();
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * Math.exp(-e.deltaY * 0.01)));
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        propsRef.current.onViewChange({
          zoom: next,
          pan: { x: mx - ((mx - pan.x) * next) / zoom, y: my - ((my - pan.y) * next) / zoom },
        });
      } else {
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
        propsRef.current.onViewChange({ zoom, pan: { x: pan.x - dx, y: pan.y - dy } });
      }
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  const selectedShapes = () => {
    const ids = new Set(propsRef.current.selectedIds);
    return propsRef.current.shapes.filter((s) => ids.has(s.id));
  };

  const eraseAt = (p: Point) => {
    const { shapes: all, view: v } = propsRef.current;
    const visible = all.filter((s) => drafts.current.get(s.id) !== null);
    const hit = shapeAt(visible, p, HIT_TOLERANCE / v.zoom);
    if (hit) {
      drafts.current.set(hit.id, null);
      render();
    }
  };

  const openEditor = (next: TextEditor) => {
    setEditor(next);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const editAt = (p: Point) => {
    const { shapes: all, view: v, style } = propsRef.current;
    const hit = shapeAt(all, p, HIT_TOLERANCE / v.zoom);
    if (hit?.type === "text") {
      openEditor({
        mode: "text",
        id: hit.id,
        x: hit.x,
        y: hit.y,
        value: hit.text,
        fontSize: hit.fontSize,
        color: hit.strokeColor,
      });
      return;
    }
    if (hit && (hit.type === "rectangle" || hit.type === "diamond" || hit.type === "ellipse")) {
      const b = getBounds(hit);
      openEditor({
        mode: "label",
        id: hit.id,
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
        value: hit.label ?? "",
        fontSize: hit.labelFontSize ?? style.fontSize,
        color: hit.strokeColor,
      });
      return;
    }
    openEditor({
      mode: "new",
      id: generateShapeId(),
      x: p.x,
      y: p.y,
      value: "",
      fontSize: style.fontSize,
      color: style.strokeColor,
    });
  };

  const commitEditor = () => {
    const ed = editorRef.current;
    if (!ed) return;
    // Pointer-down and the textarea's blur both commit; clear first so only one wins.
    editorRef.current = null;
    setEditor(null);
    const { shapes: all, style, onCommit, onSelect, onToolChange } = propsRef.current;
    const text = ed.value.replace(/\s+$/, "");
    const existing = all.find((s) => s.id === ed.id);

    if (ed.mode === "new") {
      if (!text.trim()) return;
      const shape: TextShape = {
        id: ed.id,
        type: "text",
        ...baseStyle(style),
        fillColor: "transparent",
        x: ed.x,
        y: ed.y,
        text,
        fontSize: ed.fontSize,
        fontFamily: FONT_FAMILY,
        textAlign: "left",
      };
      onCommit([{ id: shape.id, shape }]);
      onSelect([shape.id]);
      onToolChange("select");
      return;
    }

    if (!existing) return;
    if (ed.mode === "text" && existing.type === "text") {
      if (text === existing.text) return;
      onCommit([{ id: existing.id, shape: text.trim() ? { ...existing, text } : null }]);
      return;
    }

    if (ed.mode === "label") {
      const label = text.trim() ? text : undefined;
      if (label === existing.label) return;
      let next: Shape = { ...existing, label, labelFontSize: label ? ed.fontSize : undefined };
      if (label) {
        const need = measureText(label, ed.fontSize, FONT_FAMILY);
        const b = getBounds(existing);
        const width = Math.max(b.width, need.width + 24);
        const height = Math.max(b.height, need.height + 24);
        if (width !== b.width || height !== b.height) {
          next = fitShape(next, b, {
            x: b.x + (b.width - width) / 2,
            y: b.y + (b.height - height) / 2,
            width,
            height,
          });
        }
      }
      onCommit([{ id: existing.id, shape: next }]);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    if (editorRef.current) {
      commitEditor();
      if (propsRef.current.tool !== "text") return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toBoard(e.clientX, e.clientY);
    const { tool: active, view: v, shapes: all, selectedIds: ids, style, onSelect } = propsRef.current;

    if (e.button === 1 || active === "hand" || spaceDown.current) {
      interaction.current = { kind: "pan", last: { x: e.clientX, y: e.clientY } };
      setCursor("grabbing");
      return;
    }

    if (active === "eraser") {
      interaction.current = { kind: "erase" };
      eraseAt(p);
      return;
    }

    if (active === "text") {
      e.preventDefault();
      editAt(p);
      return;
    }

    if (active === "pencil") {
      const id = generateShapeId();
      interaction.current = { kind: "pencil", id, points: [p] };
      drafts.current.set(id, {
        id,
        type: "pencil",
        ...baseStyle(style),
        fillColor: "transparent",
        x: p.x,
        y: p.y,
        points: [p],
      });
      render();
      return;
    }

    if (SHAPE_TOOLS.has(active)) {
      onSelect([]);
      interaction.current = { kind: "create", id: generateShapeId(), start: p };
      return;
    }

    // Select tool.
    const selected = selectedShapes();
    const tolerance = HIT_TOLERANCE / v.zoom;
    if (selected.length === 1) {
      const only = selected[0]!;
      if (only.type === "line" || only.type === "arrow") {
        const pts = only.points;
        const near = (q: Point) => Math.hypot(q.x - p.x, q.y - p.y) <= 8 / v.zoom;
        const end = near(pts[0]!) ? "start" : near(pts[pts.length - 1]!) ? "end" : null;
        if (end) {
          interaction.current = { kind: "endpoint", original: only, end };
          return;
        }
      } else {
        const handle = handleAt(p, getBounds(only), v.zoom);
        if (handle) {
          interaction.current = { kind: "resize", start: p, original: only, bounds: getBounds(only), handle };
          return;
        }
      }
    }

    const hit = shapeAt(all, p, tolerance);
    const groupBounds = selected.length > 1 ? unionBounds(selected) : null;
    const inGroup =
      groupBounds &&
      p.x >= groupBounds.x &&
      p.x <= groupBounds.x + groupBounds.width &&
      p.y >= groupBounds.y &&
      p.y <= groupBounds.y + groupBounds.height;

    if (!hit && !inGroup) {
      const base = e.shiftKey ? ids : [];
      if (!e.shiftKey) onSelect([]);
      interaction.current = { kind: "marquee", start: p, base };
      return;
    }

    let moving = selected;
    if (hit && !ids.includes(hit.id)) {
      moving = e.shiftKey ? [...selected, hit] : [hit];
      onSelect(moving.map((s) => s.id));
    } else if (hit && e.shiftKey) {
      onSelect(ids.filter((id) => id !== hit.id));
      return;
    }

    if (e.altKey) {
      const copies = moving.map((s) => ({ ...s, id: generateShapeId() }));
      for (const copy of copies) drafts.current.set(copy.id, copy);
      onSelect(copies.map((c) => c.id));
      interaction.current = { kind: "move", start: p, originals: copies, duplicate: true, moved: false };
      render();
      return;
    }
    interaction.current = { kind: "move", start: p, originals: moving, duplicate: false, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toBoard(e.clientX, e.clientY);
    const { onCursor, view: v, onViewChange, tool: active, style } = propsRef.current;
    onCursor(p);
    const current = interaction.current;

    if (!current) {
      if (active === "select" && !spaceDown.current) updateHoverCursor(p);
      return;
    }

    switch (current.kind) {
      case "pan": {
        const dx = e.clientX - current.last.x;
        const dy = e.clientY - current.last.y;
        current.last = { x: e.clientX, y: e.clientY };
        onViewChange({ zoom: v.zoom, pan: { x: v.pan.x + dx, y: v.pan.y + dy } });
        return;
      }
      case "create": {
        const shape = createShape(active, current.id, current.start, p, style, e.shiftKey);
        if (shape) drafts.current.set(current.id, shape);
        break;
      }
      case "pencil": {
        const last = current.points[current.points.length - 1]!;
        if (Math.hypot(p.x - last.x, p.y - last.y) * v.zoom < 1.5) return;
        current.points.push(p);
        const draft = drafts.current.get(current.id);
        if (draft) drafts.current.set(current.id, { ...draft, points: current.points } as Shape);
        break;
      }
      case "move": {
        let dx = p.x - current.start.x;
        let dy = p.y - current.start.y;
        if (e.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        current.moved = current.moved || Math.hypot(dx, dy) * v.zoom > 1;
        for (const s of current.originals) drafts.current.set(s.id, moveShape(s, dx, dy));
        break;
      }
      case "resize": {
        const to = resizeBounds(
          current.bounds,
          current.handle,
          p.x - current.start.x,
          p.y - current.start.y,
          e.shiftKey
        );
        drafts.current.set(current.original.id, fitShape(current.original, current.bounds, to));
        break;
      }
      case "endpoint": {
        const pts = current.original.points.slice();
        const index = current.end === "start" ? 0 : pts.length - 1;
        const anchor = current.end === "start" ? pts[pts.length - 1]! : pts[0]!;
        pts[index] = e.shiftKey ? snapAngle(anchor, p) : p;
        drafts.current.set(current.original.id, {
          ...current.original,
          x: pts[0]!.x,
          y: pts[0]!.y,
          points: pts,
        } as Shape);
        break;
      }
      case "marquee": {
        const box = normalize({
          x: current.start.x,
          y: current.start.y,
          width: p.x - current.start.x,
          height: p.y - current.start.y,
        });
        marquee.current = box;
        const inside = propsRef.current.shapes
          .filter((s) => {
            const b = getBounds(s);
            return (
              b.x >= box.x &&
              b.y >= box.y &&
              b.x + b.width <= box.x + box.width &&
              b.y + b.height <= box.y + box.height
            );
          })
          .map((s) => s.id);
        const next = Array.from(new Set([...current.base, ...inside]));
        const prev = propsRef.current.selectedIds;
        if (next.length !== prev.length || next.some((id, i) => id !== prev[i]))
          propsRef.current.onSelect(next);
        render();
        return;
      }
      case "erase":
        eraseAt(p);
        return;
    }
    render();
    publishPreview();
  };

  const updateHoverCursor = (p: Point) => {
    const { view: v, shapes: all } = propsRef.current;
    const selected = selectedShapes();
    let next: string | null = null;
    if (selected.length === 1 && selected[0]!.type !== "line" && selected[0]!.type !== "arrow") {
      const handle = handleAt(p, getBounds(selected[0]!), v.zoom);
      if (handle) next = HANDLE_CURSORS[handle];
    }
    if (!next && shapeAt(all, p, HIT_TOLERANCE / v.zoom)) next = "move";
    setCursor((c) => (c === next ? c : next));
  };

  const onPointerUp = () => {
    const current = interaction.current;
    if (!current) return;
    const { onCommit, onSelect, onToolChange, shapes: all } = propsRef.current;
    const ops: ShapeOp[] = [];

    switch (current.kind) {
      case "pan":
        setCursor(spaceDown.current ? "grab" : null);
        break;
      case "create": {
        const shape = drafts.current.get(current.id);
        if (shape && isMeaningful(shape)) {
          ops.push({ id: shape.id, shape });
          onSelect([shape.id]);
          onToolChange("select");
        }
        break;
      }
      case "pencil": {
        const shape = drafts.current.get(current.id);
        if (shape) ops.push({ id: shape.id, shape });
        break;
      }
      case "move":
        if (current.moved || current.duplicate) {
          for (const s of current.originals) {
            const moved = drafts.current.get(s.id);
            if (moved) ops.push({ id: s.id, shape: moved });
          }
        }
        break;
      case "resize":
      case "endpoint": {
        const shape = drafts.current.get(current.original.id);
        if (shape) ops.push({ id: shape.id, shape });
        break;
      }
      case "erase":
        for (const [id, shape] of drafts.current)
          if (shape === null && all.some((s) => s.id === id)) ops.push({ id, shape: null });
        break;
    }

    if (ops.length) onCommit(ops);
    cancelInteraction();
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (propsRef.current.tool !== "select") return;
    editAt(toBoard(e.clientX, e.clientY));
  };

  const editorStyle = (): React.CSSProperties | undefined => {
    if (!editor) return undefined;
    const pos = toScreen({ x: editor.x, y: editor.y });
    const fontSize = editor.fontSize * view.zoom;
    return {
      left: pos.x,
      top: pos.y,
      fontSize,
      lineHeight: `${lineHeight(fontSize)}px`,
      color: editor.color,
      transform: editor.mode === "label" ? "translate(-50%, -50%)" : undefined,
      textAlign: editor.mode === "label" ? "center" : "left",
    };
  };

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ cursor: cursor ?? TOOL_CURSORS[tool] }}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelInteraction}
        onPointerLeave={() => propsRef.current.onCursor(null)}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      />
      {editor && (
        <textarea
          ref={textareaRef}
          value={editor.value}
          rows={1}
          spellCheck={false}
          aria-label="Text"
          className="absolute m-0 [field-sizing:content] min-w-4 resize-none overflow-hidden border-0 bg-transparent p-0 font-sans whitespace-pre caret-sky outline-none"
          style={editorStyle()}
          onChange={(e) => setEditor({ ...editor, value: e.target.value })}
          onBlur={commitEditor}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
              e.preventDefault();
              commitEditor();
            }
          }}
        />
      )}
    </div>
  );
}

export const DrawingCanvas = memo(DrawingCanvasImpl);
