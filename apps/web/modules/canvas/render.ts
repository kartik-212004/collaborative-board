import {
  type ResizeHandle,
  RESIZE_HANDLES,
  SELECTION_PADDING,
  canvasFontFamily,
  getBounds,
  handlePosition,
  intersects,
  lineHeight,
  textLines,
  unionBounds,
} from "./geometry";
import {
  BOARD_BACKGROUND,
  type Bounds,
  FONT_FAMILY,
  type PencilShape,
  type Point,
  SELECTION_COLOR,
  type Shape,
  type StrokeStyle,
  type View,
} from "./types";

function dashFor(style: StrokeStyle | undefined, width: number): number[] {
  if (style === "dashed") return [width * 4, width * 3];
  if (style === "dotted") return [0.01, width * 2.5];
  return [];
}

const pencilPaths = new WeakMap<PencilShape, Path2D>();

function pencilPath(shape: PencilShape): Path2D {
  let path = pencilPaths.get(shape);
  if (path) return path;
  path = new Path2D();
  const pts = shape.points;
  path.moveTo(pts[0]!.x, pts[0]!.y);
  if (pts.length === 1) {
    path.lineTo(pts[0]!.x + 0.01, pts[0]!.y);
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i]!.x + pts[i + 1]!.x) / 2;
    const my = (pts[i]!.y + pts[i + 1]!.y) / 2;
    path.quadraticCurveTo(pts[i]!.x, pts[i]!.y, mx, my);
  }
  if (pts.length > 1) path.lineTo(pts[pts.length - 1]!.x, pts[pts.length - 1]!.y);
  pencilPaths.set(shape, path);
  return path;
}

function hasFill(shape: Shape) {
  return Boolean(shape.fillColor && shape.fillColor !== "transparent");
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  fontFamily: string
) {
  ctx.font = `${fontSize}px ${canvasFontFamily(fontFamily)}`;
  const lh = lineHeight(fontSize);
  textLines(text).forEach((line, i) => ctx.fillText(line, x, y + i * lh));
}

function drawLabel(ctx: CanvasRenderingContext2D, shape: Shape) {
  if (!shape.label) return;
  const b = getBounds(shape);
  const fontSize = shape.labelFontSize ?? 20;
  const lines = textLines(shape.label);
  ctx.fillStyle = shape.strokeColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const top = b.y + b.height / 2 - (lines.length * lineHeight(fontSize)) / 2;
  drawText(ctx, shape.label, b.x + b.width / 2, top, fontSize, FONT_FAMILY);
}

function drawArrowhead(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = Math.max(10, width * 4);
  const spread = Math.PI / 7;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(to.x - length * Math.cos(angle - spread), to.y - length * Math.sin(angle - spread));
  ctx.lineTo(to.x, to.y);
  ctx.lineTo(to.x - length * Math.cos(angle + spread), to.y - length * Math.sin(angle + spread));
  ctx.stroke();
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = shape.opacity * alpha;
  ctx.strokeStyle = shape.strokeColor;
  ctx.fillStyle = shape.fillColor ?? "transparent";
  ctx.lineWidth = shape.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(shape.type === "pencil" ? [] : dashFor(shape.strokeStyle, shape.strokeWidth));

  switch (shape.type) {
    case "rectangle": {
      const b = getBounds(shape);
      const radius = Math.min(shape.borderRadius ?? 0, b.width / 2, b.height / 2);
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.width, b.height, radius);
      if (hasFill(shape)) ctx.fill();
      ctx.stroke();
      drawLabel(ctx, shape);
      break;
    }
    case "diamond": {
      const b = getBounds(shape);
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      ctx.beginPath();
      ctx.moveTo(cx, b.y);
      ctx.lineTo(b.x + b.width, cy);
      ctx.lineTo(cx, b.y + b.height);
      ctx.lineTo(b.x, cy);
      ctx.closePath();
      if (hasFill(shape)) ctx.fill();
      ctx.stroke();
      drawLabel(ctx, shape);
      break;
    }
    case "ellipse": {
      ctx.beginPath();
      ctx.ellipse(shape.x, shape.y, Math.abs(shape.radiusX), Math.abs(shape.radiusY), 0, 0, Math.PI * 2);
      if (hasFill(shape)) ctx.fill();
      ctx.stroke();
      drawLabel(ctx, shape);
      break;
    }
    case "line":
    case "arrow": {
      const pts = shape.points;
      if (pts.length < 2) break;
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
      ctx.stroke();
      if (shape.type === "arrow")
        drawArrowhead(ctx, pts[pts.length - 2]!, pts[pts.length - 1]!, shape.strokeWidth);
      break;
    }
    case "pencil": {
      if (shape.points.length === 0) break;
      ctx.stroke(pencilPath(shape));
      break;
    }
    case "text": {
      ctx.fillStyle = shape.strokeColor;
      ctx.textAlign = shape.textAlign;
      ctx.textBaseline = "top";
      drawText(ctx, shape.text, shape.x, shape.y, shape.fontSize, shape.fontFamily);
      break;
    }
  }
  ctx.restore();
}

function drawSelectionBox(ctx: CanvasRenderingContext2D, b: Bounds, zoom: number, handles: boolean) {
  const pad = SELECTION_PADDING / zoom;
  ctx.save();
  ctx.strokeStyle = SELECTION_COLOR;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);
  if (handles) {
    const size = 8 / zoom;
    ctx.fillStyle = BOARD_BACKGROUND;
    for (const handle of RESIZE_HANDLES) {
      const p = handlePosition(b, handle as ResizeHandle, pad);
      ctx.beginPath();
      ctx.roundRect(p.x - size / 2, p.y - size / 2, size, size, 2 / zoom);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEndpointHandles(ctx: CanvasRenderingContext2D, points: Point[], zoom: number) {
  ctx.save();
  ctx.strokeStyle = SELECTION_COLOR;
  ctx.fillStyle = BOARD_BACKGROUND;
  ctx.lineWidth = 1.5 / zoom;
  for (const p of [points[0]!, points[points.length - 1]!]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5 / zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export interface RemoteCursor {
  x: number;
  y: number;
  name: string;
  color: string;
}

export interface SceneOptions {
  view: View;
  width: number;
  height: number;
  shapes: Shape[];
  /** Local in-progress edits keyed by id; `null` hides the shape (e.g. pending erase). */
  drafts: Map<string, Shape | null>;
  remote: Shape[];
  selected: Set<string>;
  hiddenIds: Set<string>;
  marquee: Bounds | null;
  cursors: Iterable<RemoteCursor>;
}

export function renderScene(ctx: CanvasRenderingContext2D, dpr: number, o: SceneOptions) {
  const { zoom, pan } = o.view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * pan.x, dpr * pan.y);

  const viewport: Bounds = {
    x: -pan.x / zoom,
    y: -pan.y / zoom,
    width: o.width / zoom,
    height: o.height / zoom,
  };
  const margin = 50 / zoom;
  viewport.x -= margin;
  viewport.y -= margin;
  viewport.width += margin * 2;
  viewport.height += margin * 2;
  const visible = (s: Shape) => intersects(getBounds(s), viewport);

  const remoteIds = new Set(o.remote.map((s) => s.id));
  const committedIds = new Set<string>();
  const live: Shape[] = [];
  for (const shape of o.shapes) {
    committedIds.add(shape.id);
    if (o.hiddenIds.has(shape.id) || remoteIds.has(shape.id)) continue;
    const draft = o.drafts.get(shape.id);
    if (draft === null) {
      if (visible(shape)) drawShape(ctx, shape, 0.25);
      continue;
    }
    const current = draft ?? shape;
    live.push(current);
    if (visible(current)) drawShape(ctx, current);
  }
  for (const [id, draft] of o.drafts) {
    if (draft && !committedIds.has(id)) {
      live.push(draft);
      drawShape(ctx, draft);
    }
  }
  for (const shape of o.remote) if (visible(shape)) drawShape(ctx, shape);

  const selected = live.filter((s) => o.selected.has(s.id));
  if (selected.length === 1 && (selected[0]!.type === "line" || selected[0]!.type === "arrow")) {
    drawEndpointHandles(ctx, (selected[0] as { points: Point[] }).points, zoom);
  } else if (selected.length > 0) {
    if (selected.length > 1) {
      for (const shape of selected) drawSelectionBox(ctx, getBounds(shape), zoom, false);
    }
    const b = unionBounds(selected);
    if (b) drawSelectionBox(ctx, b, zoom, selected.length === 1);
  }

  if (o.marquee) {
    ctx.save();
    ctx.fillStyle = "rgba(30,136,214,0.08)";
    ctx.strokeStyle = SELECTION_COLOR;
    ctx.lineWidth = 1 / zoom;
    ctx.fillRect(o.marquee.x, o.marquee.y, o.marquee.width, o.marquee.height);
    ctx.strokeRect(o.marquee.x, o.marquee.y, o.marquee.width, o.marquee.height);
    ctx.restore();
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const cursor of o.cursors) drawCursor(ctx, cursor.x * zoom + pan.x, cursor.y * zoom + pan.y, cursor);
}

function drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number, cursor: RemoteCursor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = cursor.color;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 15);
  ctx.lineTo(4, 11.5);
  ctx.lineTo(7, 18);
  ctx.lineTo(9.5, 17);
  ctx.lineTo(6.5, 10.5);
  ctx.lineTo(11.5, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = `600 12px ${canvasFontFamily(FONT_FAMILY)}`;
  const label = cursor.name.length > 18 ? `${cursor.name.slice(0, 17)}…` : cursor.name;
  const width = ctx.measureText(label).width + 12;
  ctx.beginPath();
  ctx.roundRect(10, 18, width, 20, 6);
  ctx.fill();
  ctx.fillStyle = "#0A1626";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 16, 28.5);
  ctx.restore();
}

/** Render every shape onto a padded PNG with the board background. */
export function exportPng(shapes: Shape[], scale = 2): string | null {
  const b = unionBounds(shapes);
  if (!b) return null;
  const pad = 32;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((b.width + pad * 2) * scale);
  canvas.height = Math.ceil((b.height + pad * 2) * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = BOARD_BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (pad - b.x) * scale, (pad - b.y) * scale);
  for (const shape of shapes) drawShape(ctx, shape);
  return canvas.toDataURL("image/png");
}
