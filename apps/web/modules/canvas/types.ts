export type Tool =
  "select" | "hand" | "rectangle" | "diamond" | "ellipse" | "arrow" | "line" | "pencil" | "text" | "eraser";

export type ShapeType = "rectangle" | "diamond" | "ellipse" | "arrow" | "line" | "pencil" | "text";

export type StrokeStyle = "solid" | "dashed" | "dotted";

export interface Point {
  x: number;
  y: number;
}

export interface BaseShape {
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  strokeColor: string;
  strokeWidth: number;
  strokeStyle?: StrokeStyle;
  fillColor?: string;
  opacity: number;
  label?: string;
  labelFontSize?: number;
}

export interface RectangleShape extends BaseShape {
  type: "rectangle";
  width: number;
  height: number;
  borderRadius?: number;
}

export interface DiamondShape extends BaseShape {
  type: "diamond";
  width: number;
  height: number;
}

/** `x`/`y` is the center. */
export interface EllipseShape extends BaseShape {
  type: "ellipse";
  radiusX: number;
  radiusY: number;
}

export interface ArrowShape extends BaseShape {
  type: "arrow";
  points: Point[];
}

export interface LineShape extends BaseShape {
  type: "line";
  points: Point[];
}

export interface PencilShape extends BaseShape {
  type: "pencil";
  points: Point[];
}

export interface TextShape extends BaseShape {
  type: "text";
  text: string;
  fontSize: number;
  fontFamily: string;
  textAlign: "left" | "center" | "right";
}

export type Shape =
  RectangleShape | DiamondShape | EllipseShape | ArrowShape | LineShape | PencilShape | TextShape;

export type PointsShape = ArrowShape | LineShape | PencilShape;

/** Upsert when `shape` is set, delete when it is `null`. */
export interface ShapeOp {
  id: string;
  shape: Shape | null;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface View {
  zoom: number;
  pan: Point;
}

/** Style applied to new shapes, and to the selection when changed. */
export interface ShapeStyle {
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  opacity: number;
  rounded: boolean;
  fontSize: number;
}

export interface ConnectedUser {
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

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;

/** Picked for a light board; the dark board inverts the canvas, so these stay legible there too. */
export const STROKE_COLORS = ["#1E1E1E", "#E03131", "#2F9E44", "#1E88D6", "#F08C00", "#C2255C", "#868E96"];
export const FILL_COLORS = ["transparent", "#FFC9C9", "#B2F2BB", "#A5D8FF", "#FFEC99", "#E9ECEF"];
export const STROKE_WIDTHS = [
  { value: 1, label: "Thin" },
  { value: 2, label: "Bold" },
  { value: 4, label: "Extra bold" },
];
export const FONT_SIZES = [
  { value: 16, label: "S" },
  { value: 20, label: "M" },
  { value: 28, label: "L" },
  { value: 40, label: "XL" },
];
export const FONT_FAMILY = "Bricolage Grotesque, sans-serif";

export const DEFAULT_STYLE: ShapeStyle = {
  strokeColor: STROKE_COLORS[0]!,
  fillColor: "transparent",
  strokeWidth: 2,
  strokeStyle: "solid",
  opacity: 1,
  rounded: true,
  fontSize: 20,
};

export const BOARD_BACKGROUND = "#FFFFFF";
export const SELECTION_COLOR = "#1E88D6";

const CURSOR_COLORS = ["#5CC8FF", "#FFD43B", "#51CF66", "#FF922B", "#F783AC", "#FF6B6B", "#63E6BE"];

export function userColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length]!;
}

export function generateShapeId(): string {
  return crypto.randomUUID();
}
