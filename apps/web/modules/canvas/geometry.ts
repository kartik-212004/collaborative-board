import type { Bounds, Point, PointsShape, Shape, TextShape } from "./types";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const RESIZE_HANDLES: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
export const HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
};

/** Screen-space padding between a shape and its selection outline. */
export const SELECTION_PADDING = 6;
const LINE_HEIGHT = 1.25;

export function isPointsShape(shape: Shape): shape is PointsShape {
  return shape.type === "arrow" || shape.type === "line" || shape.type === "pencil";
}

let measureCtx: CanvasRenderingContext2D | null = null;
function measure(): CanvasRenderingContext2D | null {
  if (!measureCtx && typeof document !== "undefined") {
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  return measureCtx;
}

export function textLines(text: string) {
  return text.split("\n");
}

export function lineHeight(fontSize: number) {
  return fontSize * LINE_HEIGHT;
}

let brandFamily: string | null = null;

/** Canvas `font` can't read CSS variables, so map the brand family to next/font's generated name. */
export function canvasFontFamily(family: string): string {
  if (!family.includes("Bricolage")) return family;
  if (brandFamily === null && typeof document !== "undefined") {
    brandFamily =
      getComputedStyle(document.documentElement).getPropertyValue("--font-bricolage").trim() || "sans-serif";
  }
  return brandFamily ?? "sans-serif";
}

export function measureText(text: string, fontSize: number, fontFamily: string) {
  const ctx = measure();
  const lines = textLines(text);
  let width = 0;
  if (ctx) {
    ctx.font = `${fontSize}px ${canvasFontFamily(fontFamily)}`;
    for (const line of lines) width = Math.max(width, ctx.measureText(line).width);
  } else {
    width = Math.max(...lines.map((line) => line.length)) * fontSize * 0.6;
  }
  return { width: Math.max(width, fontSize * 0.5), height: lines.length * lineHeight(fontSize) };
}

let boundsCache = new WeakMap<Shape, Bounds>();

/** Text bounds measured before the web font loaded are wrong; call once fonts are ready. */
export function resetTextMetrics() {
  boundsCache = new WeakMap();
}

/** Axis-aligned bounds in board coordinates. Shapes are immutable, so results are cached per object. */
export function getBounds(shape: Shape): Bounds {
  const cached = boundsCache.get(shape);
  if (cached) return cached;
  const bounds = computeBounds(shape);
  boundsCache.set(shape, bounds);
  return bounds;
}

function computeBounds(shape: Shape): Bounds {
  switch (shape.type) {
    case "rectangle":
    case "diamond":
      return normalize({ x: shape.x, y: shape.y, width: shape.width, height: shape.height });
    case "ellipse": {
      const rx = Math.abs(shape.radiusX);
      const ry = Math.abs(shape.radiusY);
      return { x: shape.x - rx, y: shape.y - ry, width: rx * 2, height: ry * 2 };
    }
    case "text": {
      const size = measureText(shape.text, shape.fontSize, shape.fontFamily);
      const x =
        shape.textAlign === "center"
          ? shape.x - size.width / 2
          : shape.textAlign === "right"
            ? shape.x - size.width
            : shape.x;
      return { x, y: shape.y, width: size.width, height: size.height };
    }
    default: {
      const { points } = shape;
      if (points.length === 0) return { x: shape.x, y: shape.y, width: 0, height: 0 };
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
  }
}

export function normalize(b: Bounds): Bounds {
  return {
    x: b.width < 0 ? b.x + b.width : b.x,
    y: b.height < 0 ? b.y + b.height : b.y,
    width: Math.abs(b.width),
    height: Math.abs(b.height),
  };
}

export function unionBounds(shapes: Iterable<Shape>): Bounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    const b = getBounds(shape);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return minX === Infinity ? null : { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function intersects(a: Bounds, b: Bounds) {
  return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

export function inflate(b: Bounds, by: number): Bounds {
  return { x: b.x - by, y: b.y - by, width: b.width + by * 2, height: b.height + by * 2 };
}

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** `tolerance` is in board units, so callers pass a screen distance divided by zoom. */
export function hitTest(point: Point, shape: Shape, tolerance: number): boolean {
  const slack = tolerance + shape.strokeWidth / 2;
  if (!intersects(inflate(getBounds(shape), slack), { x: point.x, y: point.y, width: 0, height: 0 })) {
    return false;
  }

  if (isPointsShape(shape)) {
    const { points } = shape;
    if (points.length === 1) return Math.hypot(point.x - points[0]!.x, point.y - points[0]!.y) <= slack;
    for (let i = 0; i < points.length - 1; i++) {
      if (distanceToSegment(point, points[i]!, points[i + 1]!) <= slack) return true;
    }
    return false;
  }

  if (shape.type === "ellipse") {
    const rx = Math.abs(shape.radiusX) + slack;
    const ry = Math.abs(shape.radiusY) + slack;
    const nx = (point.x - shape.x) / rx;
    const ny = (point.y - shape.y) / ry;
    return nx * nx + ny * ny <= 1;
  }

  if (shape.type === "diamond") {
    const b = getBounds(shape);
    const hw = b.width / 2 + slack;
    const hh = b.height / 2 + slack;
    return Math.abs(point.x - (b.x + b.width / 2)) / hw + Math.abs(point.y - (b.y + b.height / 2)) / hh <= 1;
  }

  return true;
}

/** Topmost shape under `point`. */
export function shapeAt(shapes: Shape[], point: Point, tolerance: number): Shape | null {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (hitTest(point, shapes[i]!, tolerance)) return shapes[i]!;
  }
  return null;
}

export function moveShape<T extends Shape>(shape: T, dx: number, dy: number): T {
  if (isPointsShape(shape)) {
    return {
      ...shape,
      x: shape.x + dx,
      y: shape.y + dy,
      points: shape.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
    };
  }
  return { ...shape, x: shape.x + dx, y: shape.y + dy };
}

export function handlePosition(b: Bounds, handle: ResizeHandle, pad: number): Point {
  const left = b.x - pad;
  const top = b.y - pad;
  const right = b.x + b.width + pad;
  const bottom = b.y + b.height + pad;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  switch (handle) {
    case "nw":
      return { x: left, y: top };
    case "n":
      return { x: cx, y: top };
    case "ne":
      return { x: right, y: top };
    case "e":
      return { x: right, y: cy };
    case "se":
      return { x: right, y: bottom };
    case "s":
      return { x: cx, y: bottom };
    case "sw":
      return { x: left, y: bottom };
    case "w":
      return { x: left, y: cy };
  }
}

export function handleAt(point: Point, b: Bounds, zoom: number): ResizeHandle | null {
  const pad = SELECTION_PADDING / zoom;
  const radius = 7 / zoom;
  for (const handle of RESIZE_HANDLES) {
    const p = handlePosition(b, handle, pad);
    if (Math.abs(point.x - p.x) <= radius && Math.abs(point.y - p.y) <= radius) return handle;
  }
  return null;
}

/** Bounds after dragging `handle` by (dx, dy). Shift keeps the original aspect ratio. */
export function resizeBounds(
  b: Bounds,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  keepAspect: boolean
): Bounds {
  let { x, y, width, height } = b;
  if (handle.includes("w")) {
    x += dx;
    width -= dx;
  }
  if (handle.includes("e")) width += dx;
  if (handle.includes("n")) {
    y += dy;
    height -= dy;
  }
  if (handle.includes("s")) height += dy;

  if (keepAspect && b.width > 0 && b.height > 0 && handle.length === 2) {
    const scale = Math.max(Math.abs(width) / b.width, Math.abs(height) / b.height);
    const newW = b.width * scale * Math.sign(width || 1);
    const newH = b.height * scale * Math.sign(height || 1);
    if (handle.includes("w")) x = b.x + b.width - newW;
    if (handle.includes("n")) y = b.y + b.height - newH;
    width = newW;
    height = newH;
  }
  return normalize({ x, y, width, height });
}

/** Fit `shape` (whose bounds were `from`) into `to`. */
export function fitShape(shape: Shape, from: Bounds, to: Bounds): Shape {
  switch (shape.type) {
    case "rectangle":
    case "diamond":
      return { ...shape, x: to.x, y: to.y, width: Math.max(1, to.width), height: Math.max(1, to.height) };
    case "ellipse":
      return {
        ...shape,
        x: to.x + to.width / 2,
        y: to.y + to.height / 2,
        radiusX: Math.max(0.5, to.width / 2),
        radiusY: Math.max(0.5, to.height / 2),
      };
    case "text": {
      const scale = from.height > 0 ? to.height / from.height : 1;
      const fontSize = Math.min(400, Math.max(6, shape.fontSize * scale));
      return { ...(shape as TextShape), x: to.x, y: to.y, fontSize, textAlign: "left" };
    }
    default: {
      const sx = from.width > 0 ? to.width / from.width : 1;
      const sy = from.height > 0 ? to.height / from.height : 1;
      const points = shape.points.map((p) => ({
        x: to.x + (p.x - from.x) * sx,
        y: to.y + (p.y - from.y) * sy,
      }));
      return { ...shape, x: points[0]?.x ?? to.x, y: points[0]?.y ?? to.y, points };
    }
  }
}

/** Snap an angle to 15° steps, used for shift-dragging lines and arrows. */
export function snapAngle(origin: Point, p: Point): Point {
  const angle = Math.atan2(p.y - origin.y, p.x - origin.x);
  const step = Math.PI / 12;
  const snapped = Math.round(angle / step) * step;
  const length = Math.hypot(p.x - origin.x, p.y - origin.y);
  return { x: origin.x + Math.cos(snapped) * length, y: origin.y + Math.sin(snapped) * length };
}
