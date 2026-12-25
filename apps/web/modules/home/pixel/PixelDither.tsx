"use client";

import { useEffect, useRef } from "react";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { hash2, useReducedMotion } from "./useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

interface PixelDitherProps {
  /** Color of the section above the edge. */
  from: string;
  /** Color of the section below the edge. */
  to: string;
  rows?: number;
  seed?: number;
  className?: string;
}

/**
 * A stepped, dithered pixel edge between two flat sections. Density follows
 * scroll so the edge "dissolves" into the next section as it passes.
 */
export function PixelDither({ from, to, rows = 6, seed = 1, className = "" }: PixelDitherProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let progress = 0.5;
    let cell = 12;

    const draw = () => {
      const width = canvas.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cell = width < 640 ? 8 : 12;
      const height = rows * cell;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = from;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = to;

      const cols = Math.ceil(width / cell);
      for (let r = 0; r < rows; r++) {
        const base = (r + 0.5) / rows;
        const density = Math.min(1, Math.max(0, base * base + (progress - 0.5) * 0.7));
        for (let c = 0; c < cols; c++) {
          if (hash2(c, r, seed) < density) {
            ctx.fillRect(c * cell, r * cell, cell, cell);
          }
        }
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);

    let trigger: ScrollTrigger | undefined;
    if (!reduced) {
      trigger = ScrollTrigger.create({
        trigger: canvas,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const next = Math.round(self.progress * 24) / 24;
          if (next !== progress) {
            progress = next;
            draw();
          }
        },
      });
    }

    return () => {
      observer.disconnect();
      trigger?.kill();
    };
  }, [from, to, rows, seed, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pixel-render block w-full ${className}`}
      style={{ height: rows * 12 }}
    />
  );
}
