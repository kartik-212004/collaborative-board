"use client";

import { memo } from "react";

import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  type LucideIcon,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  Type,
} from "lucide-react";

import type { Tool } from "../types";
import { Hint, IconButton } from "./primitives";

const TOOLS: { id: Tool; icon: LucideIcon; label: string; key: string; badge?: string }[] = [
  { id: "hand", icon: Hand, label: "Hand", key: "H" },
  { id: "select", icon: MousePointer2, label: "Select", key: "V", badge: "1" },
  { id: "rectangle", icon: Square, label: "Rectangle", key: "R", badge: "2" },
  { id: "diamond", icon: Diamond, label: "Diamond", key: "D", badge: "3" },
  { id: "ellipse", icon: Circle, label: "Ellipse", key: "O", badge: "4" },
  { id: "arrow", icon: ArrowRight, label: "Arrow", key: "A", badge: "5" },
  { id: "line", icon: Minus, label: "Line", key: "L", badge: "6" },
  { id: "pencil", icon: Pencil, label: "Draw", key: "P", badge: "7" },
  { id: "text", icon: Type, label: "Text", key: "T", badge: "8" },
  { id: "eraser", icon: Eraser, label: "Eraser", key: "E", badge: "0" },
];

export const Toolbar = memo(function Toolbar({
  tool,
  onChange,
}: {
  tool: Tool;
  onChange: (tool: Tool) => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="island flex max-w-[calc(100vw-7rem)] [scrollbar-width:none] items-center gap-0.5 overflow-x-auto p-1">
      {TOOLS.map(({ id, icon: Icon, label, key, badge }, i) => (
        <div key={id} className="flex items-center">
          {i === 2 && <div className="mx-1 h-5 w-px bg-board-line" aria-hidden="true" />}
          <Hint label={label} shortcut={badge ? `${key} or ${badge}` : key}>
            <IconButton active={tool === id} aria-label={label} onClick={() => onChange(id)}>
              <Icon strokeWidth={tool === id ? 2.25 : 1.75} />
              {badge && (
                <span
                  className={`absolute right-1 bottom-0.5 text-[9px] leading-none ${tool === id ? "text-night/70" : "text-board-mute"}`}>
                  {badge}
                </span>
              )}
            </IconButton>
          </Hint>
        </div>
      ))}
    </div>
  );
});
