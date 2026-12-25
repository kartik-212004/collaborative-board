"use client";

import { memo } from "react";

import { Minus, Plus, Redo2, Undo2 } from "lucide-react";

import { Hint, IconButton } from "./primitives";

interface ZoomControlsProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onZoomBy: (factor: number) => void;
  onReset: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const ZoomControls = memo(function ZoomControls({
  zoom,
  canUndo,
  canRedo,
  onZoomBy,
  onReset,
  onUndo,
  onRedo,
}: ZoomControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="island flex items-center p-0.5">
        <Hint label="Zoom out" shortcut="Ctrl -" side="top">
          <IconButton size="sm" aria-label="Zoom out" onClick={() => onZoomBy(1 / 1.2)}>
            <Minus />
          </IconButton>
        </Hint>
        <Hint label="Reset zoom" shortcut="Ctrl 0" side="top">
          <button
            type="button"
            onClick={onReset}
            className="h-8 min-w-14 rounded-lg px-1 text-xs font-medium text-board-ink tabular-nums transition-colors hover:bg-board-hover">
            {Math.round(zoom * 100)}%
          </button>
        </Hint>
        <Hint label="Zoom in" shortcut="Ctrl +" side="top">
          <IconButton size="sm" aria-label="Zoom in" onClick={() => onZoomBy(1.2)}>
            <Plus />
          </IconButton>
        </Hint>
      </div>
      <div className="island flex items-center p-0.5">
        <Hint label="Undo" shortcut="Ctrl Z" side="top">
          <IconButton size="sm" aria-label="Undo" disabled={!canUndo} onClick={onUndo}>
            <Undo2 />
          </IconButton>
        </Hint>
        <Hint label="Redo" shortcut="Ctrl Shift Z" side="top">
          <IconButton size="sm" aria-label="Redo" disabled={!canRedo} onClick={onRedo}>
            <Redo2 />
          </IconButton>
        </Hint>
      </div>
    </div>
  );
});
