"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Shape, ShapeOp } from "../types";

const MAX_HISTORY = 100;

interface Change {
  id: string;
  before: Shape | null;
  after: Shape | null;
}

/** Map keeps insertion order: updates stay in place, new shapes go on top. */
function applyOps(shapes: Shape[], ops: ShapeOp[]): Shape[] {
  if (ops.length === 0) return shapes;
  const byId = new Map(shapes.map((s) => [s.id, s]));
  for (const op of ops) {
    if (op.shape) byId.set(op.id, op.shape);
    else byId.delete(op.id);
  }
  return Array.from(byId.values());
}

/**
 * Shapes plus per-user undo history. History stores before/after per shape, so undo only
 * reverts this user's own edits and never wipes out shapes other people added meanwhile.
 */
export function useBoard(onLocalOps: (ops: ShapeOp[]) => void) {
  const [shapes, setShapesState] = useState<Shape[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [historySize, setHistorySize] = useState({ past: 0, future: 0 });

  const shapesRef = useRef<Shape[]>([]);
  const past = useRef<Change[][]>([]);
  const future = useRef<Change[][]>([]);
  const onLocalOpsRef = useRef(onLocalOps);
  useEffect(() => {
    onLocalOpsRef.current = onLocalOps;
  });

  const syncHistory = () => setHistorySize({ past: past.current.length, future: future.current.length });

  const write = useCallback((next: Shape[]) => {
    shapesRef.current = next;
    setShapesState(next);
    setSelectedIds((ids) => {
      if (ids.length === 0) return ids;
      const live = new Set(next.map((s) => s.id));
      const kept = ids.filter((id) => live.has(id));
      return kept.length === ids.length ? ids : kept;
    });
  }, []);

  /** Apply a local edit: records history and broadcasts it. */
  const commit = useCallback(
    (ops: ShapeOp[]) => {
      if (ops.length === 0) return;
      const current = new Map(shapesRef.current.map((s) => [s.id, s]));
      const changes: Change[] = ops.map((op) => ({
        id: op.id,
        before: current.get(op.id) ?? null,
        after: op.shape,
      }));
      past.current = [...past.current, changes].slice(-MAX_HISTORY);
      future.current = [];
      write(applyOps(shapesRef.current, ops));
      syncHistory();
      onLocalOpsRef.current(ops);
    },
    [write]
  );

  /** Apply an edit from another user. */
  const applyRemote = useCallback((ops: ShapeOp[]) => write(applyOps(shapesRef.current, ops)), [write]);

  /** Replace everything, e.g. with the server snapshot after (re)connecting. */
  const reset = useCallback(
    (next: Shape[]) => {
      past.current = [];
      future.current = [];
      write(next);
      syncHistory();
    },
    [write]
  );

  const travel = useCallback(
    (from: React.RefObject<Change[][]>, to: React.RefObject<Change[][]>, pick: "before" | "after") => {
      const entry = from.current.at(-1);
      if (!entry) return;
      from.current = from.current.slice(0, -1);
      to.current = [...to.current, entry];
      const ops = entry.map((c) => ({ id: c.id, shape: c[pick] }));
      write(applyOps(shapesRef.current, ops));
      syncHistory();
      onLocalOpsRef.current(ops);
    },
    [write]
  );

  const undo = useCallback(() => travel(past, future, "before"), [travel]);
  const redo = useCallback(() => travel(future, past, "after"), [travel]);

  return {
    shapes,
    shapesRef,
    selectedIds,
    setSelectedIds,
    commit,
    applyRemote,
    reset,
    undo,
    redo,
    canUndo: historySize.past > 0,
    canRedo: historySize.future > 0,
  };
}

export type Board = ReturnType<typeof useBoard>;
