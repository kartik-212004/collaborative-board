"use client";

import { useEffect, useRef } from "react";

import type { Tool } from "../types";

export const TOOL_KEYS: Record<string, Tool> = {
  h: "hand",
  v: "select",
  "1": "select",
  r: "rectangle",
  "2": "rectangle",
  d: "diamond",
  "3": "diamond",
  o: "ellipse",
  "4": "ellipse",
  a: "arrow",
  "5": "arrow",
  l: "line",
  "6": "line",
  p: "pencil",
  "7": "pencil",
  t: "text",
  "8": "text",
  e: "eraser",
  "0": "eraser",
};

export interface ShortcutActions {
  setTool: (tool: Tool) => void;
  undo: () => void;
  redo: () => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  selectAll: () => void;
  escape: () => void;
  nudge: (dx: number, dy: number) => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  zoomToFit: () => void;
  toggleHelp: () => void;
}

const NUDGE: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

export function useKeyboardShortcuts(actions: ShortcutActions) {
  const ref = useRef(actions);
  useEffect(() => {
    ref.current = actions;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable=true]")) return;
      const a = ref.current;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod) {
        const handlers: Record<string, () => void> = {
          z: () => (e.shiftKey ? a.redo() : a.undo()),
          y: a.redo,
          a: a.selectAll,
          d: a.duplicateSelection,
          "=": () => a.zoomBy(1.2),
          "+": () => a.zoomBy(1.2),
          "-": () => a.zoomBy(1 / 1.2),
          "0": a.resetZoom,
        };
        const handler = handlers[key];
        if (handler) {
          e.preventDefault();
          handler();
        }
        return;
      }
      if (e.altKey) return;

      if (e.shiftKey && e.code === "Digit1") {
        e.preventDefault();
        a.zoomToFit();
        return;
      }
      if (e.key === "?") {
        a.toggleHelp();
        return;
      }
      const nudge = NUDGE[e.key];
      if (nudge) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        a.nudge(nudge[0] * step, nudge[1] * step);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        a.deleteSelection();
        return;
      }
      if (e.key === "Escape") {
        a.escape();
        return;
      }
      const tool = !e.shiftKey ? TOOL_KEYS[key] : undefined;
      if (tool) {
        e.preventDefault();
        a.setTool(tool);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
