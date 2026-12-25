"use client";

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Trash2, Undo2 } from "lucide-react";

import { TOOLBAR } from "./ProductReplay";

gsap.registerPlugin(useGSAP, MotionPathPlugin);

type ToolId = (typeof TOOLBAR)[number]["id"];
type ShapeTool = "rectangle" | "diamond" | "ellipse" | "arrow" | "line" | "pencil" | "text";

interface Shape {
  id: number;
  tool: ShapeTool;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  points?: { x: number; y: number }[];
  text?: string;
}

const CELL_TONES = ["#5CC8FF", "#0A1626", "#FFFFFF", "#1E88D6", "#FFD23F", "#EAF7FF", "#0A1626", "#5CC8FF"];

const COLORS = ["#0A1626", "#1E88D6", "#E39B00", "#15A06B", "#E5486B"];

const TOOL_NOTES: Record<ToolId, string> = {
  hand: "Drag to pan around the board",
  select: "Pick up a shape and move it",
  rectangle: "Screens, services, sticky boxes",
  diamond: "Decisions and branches",
  ellipse: "Start and end points, databases",
  arrow: "Show what leads where",
  line: "Dividers and plain connectors",
  pencil: "Freehand notes and circling things",
  text: "Click anywhere, type a label",
  eraser: "Drag over shapes to remove them",
};

/** The gesture each tool's demo plays, in a 600x360 space. */
const DEMOS: Record<ToolId, { kind: "draw" | "erase" | "move" | "type"; shape: string; cursor: string }> = {
  rectangle: { kind: "draw", shape: "M200 110 H400 V250 H200 Z", cursor: "M200 110 L400 250" },
  diamond: { kind: "draw", shape: "M300 90 L410 180 L300 270 L190 180 Z", cursor: "M190 90 L410 270" },
  ellipse: { kind: "draw", shape: "M410 180 A110 75 0 1 1 409.9 179 Z", cursor: "M190 105 L410 255" },
  arrow: { kind: "draw", shape: "M170 230 L420 130 M392 128 L420 130 L404 155", cursor: "M170 230 L420 130" },
  line: { kind: "draw", shape: "M160 180 L440 180", cursor: "M160 180 L440 180" },
  pencil: {
    kind: "draw",
    shape: "M170 200 C 210 120, 250 260, 300 180 S 380 110, 430 190",
    cursor: "M170 200 C 210 120, 250 260, 300 180 S 380 110, 430 190",
  },
  text: { kind: "type", shape: "", cursor: "M220 160 L222 162" },
  eraser: {
    kind: "erase",
    shape: "M210 120 H390 V240 H210 Z",
    cursor: "M200 130 L400 150 L210 190 L400 210 L215 245",
  },
  hand: { kind: "move", shape: "M180 130 H320 V230 H180 Z", cursor: "M250 180 L370 150" },
  select: { kind: "move", shape: "M180 130 H320 V230 H180 Z", cursor: "M250 180 L350 210" },
};

function bounds(s: Shape) {
  if (s.points?.length) {
    const xs = s.points.map((p) => p.x);
    const ys = s.points.map((p) => p.y);
    return {
      x: Math.min(...xs),
      y: Math.min(...ys),
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys),
    };
  }
  return {
    x: Math.min(s.x1, s.x2),
    y: Math.min(s.y1, s.y2),
    w: Math.abs(s.x2 - s.x1),
    h: Math.abs(s.y2 - s.y1),
  };
}

function hits(s: Shape, x: number, y: number) {
  const pad = 8;
  if (s.tool === "arrow" || s.tool === "line") {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / len));
    return Math.hypot(x - (s.x1 + t * dx), y - (s.y1 + t * dy)) < pad;
  }
  if (s.tool === "pencil") return (s.points ?? []).some((p) => Math.hypot(p.x - x, p.y - y) < pad);
  const b = bounds(s);
  return x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
}

function offset(s: Shape, dx: number, dy: number): Shape {
  return {
    ...s,
    x1: s.x1 + dx,
    y1: s.y1 + dy,
    x2: s.x2 + dx,
    y2: s.y2 + dy,
    points: s.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  };
}

function paint(ctx: CanvasRenderingContext2D, s: Shape, font: string) {
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const { x, y, w, h } = bounds(s);
  ctx.beginPath();
  switch (s.tool) {
    case "rectangle":
      ctx.roundRect(x, y, w, h, 8);
      break;
    case "diamond":
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h / 2);
      ctx.lineTo(x + w / 2, y + h);
      ctx.lineTo(x, y + h / 2);
      ctx.closePath();
      break;
    case "ellipse":
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
      break;
    case "line":
    case "arrow": {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      if (s.tool === "arrow") {
        const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
        for (const turn of [-Math.PI / 6, Math.PI / 6]) {
          ctx.moveTo(s.x2, s.y2);
          ctx.lineTo(s.x2 - 13 * Math.cos(a + turn), s.y2 - 13 * Math.sin(a + turn));
        }
      }
      break;
    }
    case "pencil":
      (s.points ?? []).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      break;
    case "text":
      ctx.font = `500 22px ${font}`;
      ctx.textBaseline = "top";
      ctx.fillText(s.text ?? "", s.x1, s.y1);
      return;
  }
  ctx.stroke();
}

export function ToolsSection() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const demoRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<ToolId>("rectangle");
  const [shown, setShown] = useState<ToolId>("rectangle");
  const [auto, setAuto] = useState(true);
  const [color, setColor] = useState(COLORS[1]!);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);
  const historyRef = useRef<Shape[][]>([]);
  const draftRef = useRef<Shape | null>(null);
  const dragRef = useRef<{ id: number | null; x: number; y: number } | null>(null);
  const idRef = useRef(1);
  const inViewRef = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const pick = useCallback((id: ToolId) => {
    setAuto(false);
    setTool(id);
  }, []);

  const render = useCallback((list: Shape[]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    if (canvas.width !== Math.round(width * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const font = getComputedStyle(canvas).fontFamily;
    for (const s of list) paint(ctx, s, font);
    if (draftRef.current) paint(ctx, draftRef.current, font);
  }, []);

  useEffect(() => {
    render(shapes);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => render(shapes));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [shapes, render]);

  const commit = useCallback((next: Shape[]) => {
    setShapes((prev) => {
      historyRef.current.push(prev);
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (prev) setShapes(prev);
  }, []);

  // Single-key shortcuts, only while the board is on screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      inViewRef.current = Boolean(entry?.isIntersecting);
    });
    io.observe(el);

    const onKey = (e: KeyboardEvent) => {
      if (!inViewRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if ((e.ctrlKey || e.metaKey) && key === "Z") {
        e.preventDefault();
        undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const match = TOOLBAR.find((t) => t.key === key);
      if (match) pick(match.id);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      io.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, [undo, pick]);

  // Walks through the tools on its own until someone takes over.
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => {
      if (!inViewRef.current) return;
      setTool((current) => {
        const i = TOOLBAR.findIndex((t) => t.id === current);
        return TOOLBAR[(i + 1) % TOOLBAR.length]!.id;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [auto]);

  // The card breaks into pixels, swaps to the new tool, and comes back together.
  useGSAP(
    () => {
      if (tool === shown) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline()
          .to(".card-cell", { autoAlpha: 1, duration: 0.01, stagger: { amount: 0.22, from: "random" } })
          .fromTo(
            cardRef.current,
            { rotate: -2, y: 0 },
            { rotate: -3.5, y: -6, duration: 0.2, ease: "power2.out" },
            0
          )
          .call(() => setShown(tool))
          .to(
            ".card-cell",
            { autoAlpha: 0, duration: 0.01, stagger: { amount: 0.32, from: "random" } },
            "+=0.05"
          )
          .to(cardRef.current, { rotate: -2, y: 0, duration: 0.5, ease: "elastic.out(1, 0.5)" }, "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", () => setShown(tool));
    },
    { scope: rootRef, dependencies: [tool] }
  );

  // Replay the gesture demo for the tool on the card.
  useGSAP(
    () => {
      const svg = demoRef.current;
      if (!svg) return;
      const demo = DEMOS[shown];
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3, defaults: { ease: "power1.inOut" } });
        tl.set(svg, { autoAlpha: 1 })
          .set(".demo-shape", {
            strokeDashoffset: demo.kind === "draw" ? 1 : 0,
            x: 0,
            y: 0,
            autoAlpha: demo.kind === "type" ? 0 : 1,
          })
          .set(".demo-type", { attr: { width: 0 }, autoAlpha: demo.kind === "type" ? 1 : 0 })
          .fromTo(".demo-cursor", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 })
          .to(".demo-cursor", { motionPath: { path: demo.cursor }, duration: 1.1 }, 0.2);
        if (demo.kind === "draw") tl.to(".demo-shape", { strokeDashoffset: 0, duration: 1.1 }, 0.2);
        if (demo.kind === "erase") tl.to(".demo-shape", { strokeDashoffset: -1, duration: 1.1 }, 0.2);
        if (demo.kind === "move")
          tl.to(
            ".demo-shape",
            { x: shown === "hand" ? 120 : 100, y: shown === "hand" ? -30 : 30, duration: 1.1 },
            0.2
          );
        if (demo.kind === "type")
          tl.to(".demo-type", { attr: { width: 240 }, duration: 0.9, ease: "steps(12)" }, 0.4);
        tl.to(svg, { autoAlpha: 0, duration: 0.3 }, "+=1.4");
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".demo-cursor", { autoAlpha: 0 });
      });
    },
    { scope: rootRef, dependencies: [shown], revertOnUpdate: true }
  );

  const point = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = point(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setAuto(false);

    if (tool === "text") {
      // Keeps the follow-up mousedown from stealing focus from the new input.
      e.preventDefault();
      if (textDraft) {
        commitText();
        return;
      }
      setTextDraft({ x: p.x, y: p.y - 4, value: "" });
      return;
    }
    if (tool === "eraser") {
      dragRef.current = { id: null, x: p.x, y: p.y };
      const left = shapes.filter((s) => !hits(s, p.x, p.y));
      if (left.length !== shapes.length) commit(left);
      return;
    }
    if (tool === "hand") {
      dragRef.current = { id: null, x: p.x, y: p.y };
      historyRef.current.push(shapes);
      return;
    }
    if (tool === "select") {
      const target = [...shapes].reverse().find((s) => hits(s, p.x, p.y));
      if (target) {
        historyRef.current.push(shapes);
        dragRef.current = { id: target.id, x: p.x, y: p.y };
      }
      return;
    }
    draftRef.current = {
      id: idRef.current++,
      tool,
      color,
      x1: p.x,
      y1: p.y,
      x2: p.x,
      y2: p.y,
      points: tool === "pencil" ? [p] : undefined,
    };
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = point(e);
    const drag = dragRef.current;
    if (drag) {
      const dx = p.x - drag.x;
      const dy = p.y - drag.y;
      drag.x = p.x;
      drag.y = p.y;
      if (tool === "eraser") {
        setShapes((prev) => prev.filter((s) => !hits(s, p.x, p.y)));
      } else if (tool === "hand") {
        setShapes((prev) => prev.map((s) => offset(s, dx, dy)));
      } else if (drag.id !== null) {
        setShapes((prev) => prev.map((s) => (s.id === drag.id ? offset(s, dx, dy) : s)));
      }
      return;
    }
    const draft = draftRef.current;
    if (!draft) return;
    draft.x2 = p.x;
    draft.y2 = p.y;
    if (draft.points) draft.points.push(p);
    render(shapes);
  };

  const onUp = () => {
    dragRef.current = null;
    const draft = draftRef.current;
    draftRef.current = null;
    if (!draft) return;
    const b = bounds(draft);
    if (b.w > 4 || b.h > 4) commit([...shapes, draft]);
    else render(shapes);
  };

  const commitText = () => {
    if (textDraft?.value.trim()) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      let width = textDraft.value.length * 11;
      if (canvas && ctx) {
        ctx.font = `500 22px ${getComputedStyle(canvas).fontFamily}`;
        width = ctx.measureText(textDraft.value).width;
      }
      commit([
        ...shapes,
        {
          id: idRef.current++,
          tool: "text",
          color,
          x1: textDraft.x,
          y1: textDraft.y,
          x2: textDraft.x + width,
          y2: textDraft.y + 26,
          text: textDraft.value,
        },
      ]);
    }
    setTextDraft(null);
  };

  const demo = DEMOS[shown];
  const shownTool = TOOLBAR.find((t) => t.id === shown)!;
  const cursorStyle =
    tool === "hand"
      ? "cursor-grab"
      : tool === "select"
        ? "cursor-default"
        : tool === "text"
          ? "cursor-text"
          : "cursor-crosshair";

  return (
    <section id="tools" ref={rootRef} className="bg-cloud pt-8 pb-16 text-night sm:pb-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-12 gap-x-6 gap-y-6">
          <h2 className="col-span-12 font-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.95] font-extrabold tracking-[-0.03em] lg:col-span-7">
            Ten tools, one key each.
          </h2>
          <p className="col-span-12 max-w-md self-end text-lg leading-relaxed text-[#3E5468] lg:col-span-5">
            The same toolbar you get in a room. Pick a tool, or press its key, then draw on the board.
          </p>
        </div>

        <div className="mt-12 rounded-2xl bg-night p-2 sm:p-2.5">
          <div className="film-holes h-2" aria-hidden="true" />
          <ul
            className="my-2 flex snap-x [scrollbar-width:none] gap-1.5 overflow-x-auto sm:gap-2"
            aria-label="Drawing tools">
            {TOOLBAR.map(({ id, icon: Icon, label, key }) => {
              const on = tool === id;
              const frame = DEMOS[id];
              return (
                <li key={id} className="min-w-[92px] flex-1 snap-start">
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`${label}, key ${key}`}
                    onClick={() => pick(id)}
                    className={`block w-full rounded-lg p-1 text-left transition-[transform,background-color,box-shadow] duration-200 ${
                      on
                        ? "-translate-y-1 bg-sky shadow-[0_10px_24px_-10px_rgba(92,200,255,0.8)]"
                        : "bg-white/[0.06] hover:bg-white/[0.12]"
                    }`}>
                    <span className="board-dots relative block aspect-[4/3] overflow-hidden rounded-md bg-white">
                      <svg
                        viewBox="150 70 300 220"
                        className="absolute inset-0 h-full w-full"
                        aria-hidden="true">
                        {frame.shape ? (
                          <path
                            d={frame.shape}
                            fill="none"
                            stroke={on ? "#1E88D6" : "#0A1626"}
                            strokeWidth="9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray={id === "eraser" ? "4 26" : undefined}
                          />
                        ) : null}
                        {id === "select" && (
                          <g fill="#FFFFFF" stroke="#1E88D6" strokeWidth="5">
                            <rect x="166" y="116" width="168" height="128" fill="none" />
                            {[
                              [166, 116],
                              [334, 116],
                              [166, 244],
                              [334, 244],
                            ].map(([x, y]) => (
                              <rect key={`${x}${y}`} x={x! - 9} y={y! - 9} width="18" height="18" />
                            ))}
                          </g>
                        )}
                        {id === "hand" && (
                          <path
                            d="M350 180 H420 M400 160 L420 180 L400 200"
                            fill="none"
                            stroke="#1E88D6"
                            strokeWidth="9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {!frame.shape && (
                          <text
                            x="300"
                            y="205"
                            textAnchor="middle"
                            fontSize="80"
                            fontWeight="700"
                            fill={on ? "#1E88D6" : "#0A1626"}>
                            Aa
                          </text>
                        )}
                      </svg>
                    </span>
                    <span
                      className={`flex items-center justify-between px-1 pt-1.5 pb-0.5 ${on ? "text-night" : "text-white/70"}`}>
                      <Icon className="h-3.5 w-3.5" />
                      <kbd className="font-pixel text-[10px]">{key}</kbd>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="film-holes h-2" aria-hidden="true" />
        </div>

        <div className="mt-6 grid grid-cols-12 items-stretch gap-6 lg:mt-0">
          <div className="col-span-12 lg:col-span-4">
            <div
              ref={cardRef}
              className="relative z-10 mx-auto flex max-w-sm flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_60px_-30px_rgba(10,22,38,0.45)] lg:-mt-5 lg:ml-4 lg:h-[calc(100%+1.25rem)] lg:max-w-none"
              style={{ transform: "rotate(-2deg)" }}>
              <div className="board-dots relative aspect-[5/3] border-b border-line lg:aspect-auto lg:flex-1">
                <svg
                  ref={demoRef}
                  viewBox="0 0 600 360"
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true">
                  <defs>
                    <clipPath id="demo-type-clip">
                      <rect className="demo-type" x="220" y="140" width="0" height="50" />
                    </clipPath>
                  </defs>
                  {demo.shape && (
                    <path
                      className="demo-shape"
                      d={demo.shape}
                      pathLength={1}
                      strokeDasharray="1"
                      fill="none"
                      stroke={color}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <text
                    clipPath="url(#demo-type-clip)"
                    x="222"
                    y="174"
                    fontSize="34"
                    fontWeight="600"
                    fill={color}
                    style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>
                    Your label
                  </text>
                  <path
                    className="demo-cursor"
                    d="M0 0 L0 24 L6.6 18 L11.4 28.2 L15.6 26.4 L10.8 16.2 L19.2 16.2 Z"
                    fill="#0A1626"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                </svg>
                <div
                  className="pointer-events-none absolute inset-0 grid grid-cols-10 grid-rows-6"
                  aria-hidden="true">
                  {Array.from({ length: 60 }, (_, i) => (
                    <span
                      key={i}
                      className="card-cell invisible -m-px"
                      style={{
                        backgroundColor: CELL_TONES[(i * 7 + Math.floor(i / 10)) % CELL_TONES.length],
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-start justify-between gap-4 p-5">
                <div>
                  <p className="font-display text-2xl leading-none font-bold">{shownTool.label}</p>
                  <p className="mt-2 text-[15px] leading-snug text-[#4A6076]">{TOOL_NOTES[shown]}</p>
                </div>
                <kbd className="flex h-9 min-w-9 items-center justify-center rounded-md bg-night px-2 font-pixel text-sm text-sky shadow-[2px_2px_0_#1E88D6]">
                  {shownTool.key}
                </kbd>
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-8 lg:pt-6">
            <div className="relative h-[380px] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_40px_90px_-50px_rgba(30,136,214,0.5)] sm:h-[440px]">
              <div className="board-dots absolute inset-0" />
              <canvas
                ref={canvasRef}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                aria-label={`Drawing board, ${TOOLBAR.find((t) => t.id === tool)?.label} tool selected`}
                className={`absolute inset-0 h-full w-full touch-none font-display ${cursorStyle}`}
              />

              {textDraft && (
                <input
                  autoFocus
                  value={textDraft.value}
                  onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                  onBlur={commitText}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setTextDraft(null);
                  }}
                  placeholder="Type a label"
                  aria-label="Text label"
                  className="absolute border-b border-dashed border-[#9DBBD1] bg-transparent text-[22px] font-medium placeholder:text-[#9DBBD1] focus:outline-none"
                  style={{ left: textDraft.x, top: textDraft.y, color }}
                />
              )}

              {shapes.length === 0 && !textDraft && (
                <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-sm whitespace-nowrap text-muted-ink">
                  Try it here. Drag to draw.
                </p>
              )}

              <div className="absolute top-3 right-3 flex items-center gap-1 rounded-lg border border-line bg-white p-1 shadow-sm">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Stroke color ${c}`}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-md transition-transform ${color === c ? "scale-110 ring-2 ring-sky ring-offset-1" : "hover:scale-110"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <span className="mx-1 h-5 w-px bg-line" />
                <button
                  type="button"
                  onClick={undo}
                  aria-label="Undo"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-ink hover:bg-cloud hover:text-night">
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shapes.length && commit([])}
                  aria-label="Clear board"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-ink hover:bg-cloud hover:text-night">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
