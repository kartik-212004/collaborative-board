"use client";

import { memo } from "react";

import { BringToFront, Copy, SendToBack, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  FILL_COLORS,
  FONT_SIZES,
  STROKE_COLORS,
  STROKE_WIDTHS,
  type Shape,
  type ShapeStyle,
  type ShapeType,
  type StrokeStyle,
  type Tool,
} from "../types";
import { Hint, IconButton } from "./primitives";

interface PropertiesPanelProps {
  tool: Tool;
  selection: Shape[];
  style: ShapeStyle;
  onChange: (patch: Partial<ShapeStyle>) => void;
  onLayer: (to: "front" | "back") => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const CLOSED: ShapeType[] = ["rectangle", "diamond", "ellipse"];
const DASHABLE: ShapeType[] = ["rectangle", "diamond", "ellipse", "arrow", "line"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-xs text-board-mute">{title}</legend>
      {children}
    </fieldset>
  );
}

function Swatch({
  color,
  active,
  label,
  onClick,
}: {
  color: string;
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  const transparent = color === "transparent";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative h-6 w-6 rounded-md transition-transform duration-100 hover:scale-110",
        active ? "ring-2 ring-sky ring-offset-2 ring-offset-board-island" : "ring-1 ring-board-line"
      )}
      style={{ background: transparent ? undefined : color }}>
      {transparent && (
        <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <line x1="5" y1="19" x2="19" y2="5" stroke="#FF6B6B" strokeWidth="1.5" />
        </svg>
      )}
    </button>
  );
}

function Segmented<T extends string | number | boolean>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; content: React.ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex gap-1">
      {options.map((option) => (
        <Hint key={String(option.value)} label={option.label} side="right">
          <IconButton
            size="sm"
            active={value === option.value}
            aria-label={option.label}
            onClick={() => onChange(option.value)}>
            {option.content}
          </IconButton>
        </Hint>
      ))}
    </div>
  );
}

function LineGlyph({ width = 2, dash }: { width?: number; dash?: string }) {
  return (
    <svg viewBox="0 0 20 20" className="!size-5" aria-hidden="true">
      <line
        x1="3"
        y1="10"
        x2="17"
        y2="10"
        stroke="currentColor"
        strokeWidth={width}
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  );
}

function current(selection: Shape[], style: ShapeStyle): ShapeStyle {
  const first = selection[0];
  if (!first) return style;
  return {
    strokeColor: first.strokeColor,
    fillColor: first.fillColor ?? "transparent",
    strokeWidth: first.strokeWidth,
    strokeStyle: first.strokeStyle ?? "solid",
    opacity: first.opacity,
    rounded: first.type === "rectangle" ? (first.borderRadius ?? 0) > 0 : style.rounded,
    fontSize: first.type === "text" ? first.fontSize : (first.labelFontSize ?? style.fontSize),
  };
}

export const PropertiesPanel = memo(function PropertiesPanel({
  tool,
  selection,
  style,
  onChange,
  onLayer,
  onDuplicate,
  onDelete,
}: PropertiesPanelProps) {
  const types = new Set<ShapeType>(
    selection.length ? selection.map((s) => s.type) : [tool === "pencil" ? "pencil" : (tool as ShapeType)]
  );
  const has = (list: ShapeType[]) => list.some((t) => types.has(t));
  const value = current(selection, style);
  const onlyText = types.size === 1 && types.has("text");
  const showFont = types.has("text") || selection.some((s) => s.label);

  return (
    <aside aria-label="Shape properties" className="island w-[14.5rem] space-y-3.5 p-3">
      <Section title="Stroke">
        <div className="flex flex-wrap gap-1.5">
          {STROKE_COLORS.map((color) => (
            <Swatch
              key={color}
              color={color}
              label={`Stroke ${color}`}
              active={value.strokeColor === color}
              onClick={() => onChange({ strokeColor: color })}
            />
          ))}
        </div>
      </Section>

      {has(CLOSED) && (
        <Section title="Background">
          <div className="flex flex-wrap gap-1.5">
            {FILL_COLORS.map((color) => (
              <Swatch
                key={color}
                color={color}
                label={color === "transparent" ? "No background" : `Background ${color}`}
                active={value.fillColor === color}
                onClick={() => onChange({ fillColor: color })}
              />
            ))}
          </div>
        </Section>
      )}

      {!onlyText && (
        <Section title="Stroke width">
          <Segmented
            value={value.strokeWidth}
            onChange={(strokeWidth) => onChange({ strokeWidth })}
            options={STROKE_WIDTHS.map((w) => ({
              value: w.value,
              label: w.label,
              content: <LineGlyph width={w.value + 0.5} />,
            }))}
          />
        </Section>
      )}

      {has(DASHABLE) && (
        <Section title="Stroke style">
          <Segmented<StrokeStyle>
            value={value.strokeStyle}
            onChange={(strokeStyle) => onChange({ strokeStyle })}
            options={[
              { value: "solid", label: "Solid", content: <LineGlyph /> },
              { value: "dashed", label: "Dashed", content: <LineGlyph dash="4 3" /> },
              { value: "dotted", label: "Dotted", content: <LineGlyph dash="0.1 4" /> },
            ]}
          />
        </Section>
      )}

      {types.has("rectangle") && (
        <Section title="Edges">
          <Segmented
            value={value.rounded}
            onChange={(rounded) => onChange({ rounded })}
            options={[
              {
                value: false,
                label: "Sharp",
                content: (
                  <svg viewBox="0 0 20 20" className="!size-5" aria-hidden="true">
                    <path d="M4 16V4h12" fill="none" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                ),
              },
              {
                value: true,
                label: "Round",
                content: (
                  <svg viewBox="0 0 20 20" className="!size-5" aria-hidden="true">
                    <path d="M4 16V10a6 6 0 0 1 6-6h6" fill="none" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                ),
              },
            ]}
          />
        </Section>
      )}

      {showFont && (
        <Section title="Font size">
          <Segmented
            value={value.fontSize}
            onChange={(fontSize) => onChange({ fontSize })}
            options={FONT_SIZES.map((f) => ({
              value: f.value,
              label: `${f.value}px`,
              content: <span className="text-xs font-semibold">{f.label}</span>,
            }))}
          />
        </Section>
      )}

      <Section title="Opacity">
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={10}
            max={100}
            step={10}
            value={Math.round(value.opacity * 100)}
            onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
            aria-label="Opacity"
            className="h-1 flex-1 cursor-pointer accent-sky"
          />
          <span className="w-8 text-right text-xs text-board-mute tabular-nums">
            {Math.round(value.opacity * 100)}
          </span>
        </div>
      </Section>

      {selection.length > 0 && (
        <Section title="Actions">
          <div className="flex gap-1">
            <Hint label="Send to back" side="bottom">
              <IconButton size="sm" aria-label="Send to back" onClick={() => onLayer("back")}>
                <SendToBack />
              </IconButton>
            </Hint>
            <Hint label="Bring to front" side="bottom">
              <IconButton size="sm" aria-label="Bring to front" onClick={() => onLayer("front")}>
                <BringToFront />
              </IconButton>
            </Hint>
            <Hint label="Duplicate" shortcut="Ctrl D" side="bottom">
              <IconButton size="sm" aria-label="Duplicate" onClick={onDuplicate}>
                <Copy />
              </IconButton>
            </Hint>
            <Hint label="Delete" shortcut="Del" side="bottom">
              <IconButton
                size="sm"
                aria-label="Delete"
                onClick={onDelete}
                className="hover:text-board-danger">
                <Trash2 />
              </IconButton>
            </Hint>
          </div>
        </Section>
      )}
    </aside>
  );
});
