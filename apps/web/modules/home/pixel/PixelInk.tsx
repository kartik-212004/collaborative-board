"use client";

import { useEffect, useRef, useState } from "react";

import { hash2, useReducedMotion } from "./useReducedMotion";

interface PixelInkProps {
  text: string;
  /** ms before the first pixel lands. */
  delay?: number;
  /** ms for the brush to sweep the whole word. */
  duration?: number;
  ink?: string;
  flash?: string;
  cursor?: { name: string; color: string };
  onDone?: () => void;
  /** Draw the finished word immediately, with no paint-in. */
  instant?: boolean;
}

interface Cell {
  x: number;
  y: number;
  /** 0..1 position in the reveal order. */
  t: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

const POP_MS = 220;
const PUSH_RADIUS = 5;

const easeOutBack = (p: number) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;

/** Rasterise the element's own text with its computed font and keep the cells that are mostly ink. */
function sample(el: HTMLElement, text: string) {
  const cs = getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize);
  const cell = Math.max(3, Math.round(fontSize / 13));
  const width = Math.ceil(el.offsetWidth) + cell * 2;
  const height = Math.ceil(el.offsetHeight) + cell * 2;

  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const ctx = off.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
  if (cs.letterSpacing !== "normal") ctx.letterSpacing = cs.letterSpacing;
  const metrics = ctx.measureText(text);
  const ascent = metrics.fontBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent;
  const baseline = cell + (el.offsetHeight - (ascent + descent)) / 2 + ascent;
  ctx.fillText(text, cell, baseline);

  const data = ctx.getImageData(0, 0, width, height).data;
  const alpha = (x: number, y: number) =>
    data[(Math.min(height - 1, y) * width + Math.min(width - 1, x)) * 4 + 3]!;
  const cells: Cell[] = [];
  for (let y = 0; y + cell <= height; y += cell) {
    for (let x = 0; x + cell <= width; x += cell) {
      const q = cell / 4;
      let ink = 0;
      for (const dx of [q, cell / 2, cell - q])
        for (const dy of [q, cell / 2, cell - q]) ink += alpha(Math.floor(x + dx), Math.floor(y + dy));
      if (ink / 9 < 115) continue;
      const jitter = hash2(x, y, 3);
      cells.push({ x, y, t: Math.min(1, (x / width) * 0.86 + jitter * 0.14), ox: 0, oy: 0, vx: 0, vy: 0 });
    }
  }
  cells.sort((a, b) => a.t - b.t);
  return { cells, cell, width, height };
}

/**
 * A word that a cursor paints in pixel by pixel. The real text stays in the DOM (transparent) for
 * layout, selection and screen readers; the canvas sits on top. Once painted, the pixels shy away
 * from the pointer and spring back.
 */
export function PixelInk({
  text,
  delay = 0,
  duration = 1500,
  ink = "#0A1626",
  flash = "#5CC8FF",
  cursor,
  onDone,
  instant = false,
}: PixelInkProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const onDoneRef = useRef(onDone);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    const textEl = textRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !textEl || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let grid: ReturnType<typeof sample> = null;
    let start = 0;
    let frame = 0;
    let finished = false;
    let disposed = false;
    let pointer: { x: number; y: number } | null = null;
    const brush = { x: 0, y: 0, shown: false };

    const layout = () => {
      grid = sample(textEl, text);
      if (!grid) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = grid.width * dpr;
      canvas.height = grid.height * dpr;
      canvas.style.width = `${grid.width}px`;
      canvas.style.height = `${grid.height}px`;
      canvas.style.left = `${-grid.cell}px`;
      canvas.style.top = `${-grid.cell}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      if (!grid) return false;
      const { cells, cell, width, height } = grid;
      const elapsed = finished ? Infinity : now - start;
      ctx.clearRect(0, 0, width, height);
      let lastLanded: Cell | null = null;
      let moving = false;

      for (const c of cells) {
        const local = elapsed - c.t * duration;
        if (local <= 0) break;
        lastLanded = c;
        const p = Math.min(1, local / POP_MS);

        if (pointer) {
          const dx = c.x + cell / 2 - pointer.x;
          const dy = c.y + cell / 2 - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          const reach = cell * PUSH_RADIUS;
          if (dist < reach) {
            const force = (1 - dist / reach) * cell * 0.55;
            c.vx += (dx / dist) * force;
            c.vy += (dy / dist) * force;
          }
        }
        c.vx = (c.vx - c.ox * 0.14) * 0.78;
        c.vy = (c.vy - c.oy * 0.14) * 0.78;
        c.ox += c.vx;
        c.oy += c.vy;
        if (Math.abs(c.ox) + Math.abs(c.oy) > 0.05) moving = true;

        const size = (cell - 1) * (p < 1 ? Math.max(0, easeOutBack(p)) : 1);
        const inset = (cell - size) / 2;
        const displaced = Math.min(1, Math.hypot(c.ox, c.oy) / cell);
        ctx.fillStyle = p < 0.85 || displaced > 0.6 ? flash : ink;
        ctx.fillRect(c.x + inset + c.ox, c.y + inset + c.oy, size, size);
      }

      if (cursorRef.current && lastLanded && !finished) {
        if (!brush.shown) {
          brush.x = lastLanded.x;
          brush.y = lastLanded.y;
          brush.shown = true;
          cursorRef.current.style.opacity = "1";
        }
        brush.x += (lastLanded.x + cell - grid.cell - brush.x) * 0.3;
        brush.y += (lastLanded.y + cell - grid.cell - brush.y) * 0.3;
        cursorRef.current.style.transform = `translate(${brush.x}px, ${brush.y}px)`;
      }

      const sweepDone = elapsed >= duration + POP_MS;
      if (sweepDone && !finished) {
        finished = true;
        setReady(true);
        if (cursorRef.current) cursorRef.current.style.opacity = "0";
        onDoneRef.current?.();
      }
      return !finished || moving || pointer !== null;
    };

    const loop = (now: number) => {
      frame = 0;
      if (disposed) return;
      if (draw(now)) frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame && !disposed) frame = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      if (!finished || !grid) return;
      const rect = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };

    const resize = new ResizeObserver(() => {
      if (!grid) return;
      layout();
      wake();
    });

    document.fonts.ready.then(() => {
      if (disposed) return;
      layout();
      resize.observe(textEl);
      if (reduced || instant) {
        finished = true;
        draw(0);
        setReady(true);
        onDoneRef.current?.();
        return;
      }
      start = performance.now() + delay;
      wake();
    });

    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
    };
  }, [text, delay, duration, ink, flash, reduced, instant]);

  return (
    <span ref={wrapRef} className="relative inline-block">
      <span ref={textRef} className={`inline-block ${ready ? "text-transparent" : ""}`}>
        {text}
      </span>
      <canvas ref={canvasRef} className="pointer-events-none absolute" aria-hidden="true" />
      {cursor && (
        <span
          ref={cursorRef}
          className="pointer-events-none absolute top-0 left-0 z-10 block opacity-0 transition-opacity duration-300"
          aria-hidden="true">
          <svg viewBox="0 0 16 24" className="h-6 w-4 drop-shadow-[0_2px_3px_rgba(10,22,38,0.25)]">
            <path
              d="M0 0 L0 20 L5.5 15 L9.5 23.5 L13 22 L9 13.5 L16 13.5 Z"
              fill={cursor.color}
              stroke="#fff"
              strokeWidth="1.4"
            />
          </svg>
          <span
            className="absolute top-5 left-3.5 rounded px-1.5 py-0.5 font-pixel text-[11px] leading-none tracking-normal whitespace-nowrap text-night"
            style={{ backgroundColor: cursor.color }}>
            {cursor.name}
          </span>
        </span>
      )}
    </span>
  );
}
