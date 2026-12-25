"use client";

import { useEffect, useRef } from "react";

import { hash2, useReducedMotion } from "./useReducedMotion";

interface PixelFieldProps {
  /** Lightest to darkest tint used for the drifting pixel clouds. */
  tones?: string[];
  cell?: number;
  className?: string;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function valueNoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, 7);
  const b = hash2(xi + 1, yi, 7);
  const c = hash2(xi, yi + 1, 7);
  const d = hash2(xi + 1, yi + 1, 7);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

const WHITE_TONES = ["rgba(255,255,255,0.55)", "rgba(255,255,255,0.32)", "rgba(255,255,255,0.16)"];

/** Slow drifting pixel "clouds" drawn on a canvas, paused when off screen. */
export function PixelField({ tones = WHITE_TONES, cell = 12, className = "" }: PixelFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = false;
    let last = 0;

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width;
      canvas.height = height;
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      const size = width < 640 ? Math.round(cell * 0.75) : cell;
      const cols = Math.ceil(width / size);
      const rows = Math.ceil(height / size);
      const drift = t * 0.00004;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const n =
            valueNoise(c * 0.07 + drift * 6, r * 0.09 + drift * 2) * 0.7 +
            valueNoise(c * 0.21 - drift * 4, r * 0.21) * 0.3;
          if (n < 0.56) continue;
          // Ordered dither at the cloud edges keeps the pixel texture crisp.
          if (n < 0.62 && (c + r) % 2 === 0) continue;
          const level = n > 0.74 ? 0 : n > 0.66 ? 1 : 2;
          ctx.fillStyle = tones[Math.min(level, tones.length - 1)]!;
          ctx.fillRect(c * size, r * size, size - 1, size - 1);
        }
      }
    };

    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      // ~20fps is plenty for slow drift and keeps the main thread free.
      if (t - last < 50) return;
      last = t;
      draw(t);
    };

    resize();
    draw(0);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(last);
    });
    resizeObserver.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      cancelAnimationFrame(frame);
      if (visible && !reduced) frame = requestAnimationFrame(loop);
    });
    io.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      io.disconnect();
    };
  }, [cell, reduced, tones]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pixel-render pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
