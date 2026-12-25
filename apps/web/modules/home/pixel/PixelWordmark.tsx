"use client";

import { useEffect, useRef } from "react";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { hash2, useReducedMotion } from "./useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

interface Cell {
  x: number;
  y: number;
  tone: string;
  delay: number;
}

const TONES = ["#FFFFFF", "#EAF7FF", "#CBEEFF", "#A9E1FF"];
const HOT = "#0A1626";

/**
 * Renders a word as a grid of pixels. The pixels fly in when scrolled into
 * view, and the ones near the pointer lift and switch to ink.
 */
export function PixelWordmark({ text = "CollabDraw" }: { text?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cells: Cell[] = [];
    let cell = 10;
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = false;
    const pointer = { x: -9999, y: -9999 };
    const state = { assemble: reduced ? 1.6 : 0 };

    const build = () => {
      width = canvas.clientWidth;
      if (!width) return;
      cell = width < 640 ? 5 : width < 1024 ? 7 : 10;

      const family = getComputedStyle(canvas).fontFamily;
      const probe = document.createElement("canvas").getContext("2d");
      if (!probe) return;
      probe.font = `800 100px ${family}`;
      const measured = probe.measureText(text);
      const fontSize = (width / measured.width) * 100 * 0.985;
      probe.font = `800 ${fontSize}px ${family}`;
      const m = probe.measureText(text);
      const ascent = m.actualBoundingBoxAscent;
      const descent = m.actualBoundingBoxDescent;
      height = Math.ceil(ascent + descent + cell * 2);

      const off = document.createElement("canvas");
      off.width = Math.ceil(width);
      off.height = height;
      const octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx) return;
      octx.font = `800 ${fontSize}px ${family}`;
      octx.fillStyle = "#000";
      octx.textBaseline = "alphabetic";
      octx.fillText(text, (width - m.width) / 2, ascent + cell);
      const data = octx.getImageData(0, 0, off.width, off.height).data;

      cells = [];
      const cols = Math.floor(width / cell);
      const rows = Math.floor(height / cell);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = Math.floor(c * cell + cell / 2);
          const py = Math.floor(r * cell + cell / 2);
          if ((data[(py * off.width + px) * 4 + 3] ?? 0) > 120) {
            const h = hash2(c, r, 3);
            cells.push({
              x: c * cell,
              y: r * cell,
              tone: TONES[Math.floor(h * TONES.length)]!,
              delay: hash2(r, c, 9) * 0.5 + (c / cols) * 0.5,
            });
          }
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const radius = cell * 9;
      for (const p of cells) {
        const t = Math.min(1, Math.max(0, state.assemble - p.delay));
        if (t <= 0) continue;
        const eased = 1 - Math.pow(1 - t, 3);
        const dx = p.x + cell / 2 - pointer.x;
        const dy = p.y + cell / 2 - pointer.y;
        const lift = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / radius);
        const size = (cell - 1) * eased * (1 + lift * 0.25);
        const offsetY = (1 - eased) * cell * 6 - lift * cell * 0.6;
        ctx.fillStyle = lift > 0.55 ? HOT : p.tone;
        ctx.fillRect(p.x + (cell - size) / 2, p.y + (cell - size) / 2 + offsetY, size, size);
      }
    };

    const loop = () => {
      draw();
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(loop);
    };

    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) build();
    });

    const resizeObserver = new ResizeObserver(() => {
      if (canvas.clientWidth !== width) build();
    });
    resizeObserver.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      start();
    });
    io.observe(canvas);

    const tween = reduced
      ? undefined
      : gsap.to(state, {
          assemble: 1.6,
          duration: 1.8,
          ease: "power2.out",
          scrollTrigger: { trigger: canvas, start: "top 92%", once: true },
        });

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      io.disconnect();
      tween?.scrollTrigger?.kill();
      tween?.kill();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [text, reduced]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={text}
      className="pixel-render block w-full touch-pan-y font-display"
      style={{ height: 160 }}
    />
  );
}
