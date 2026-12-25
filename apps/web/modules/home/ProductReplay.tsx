"use client";

import { useRef, useState } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { TextPlugin } from "gsap/TextPlugin";
import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Menu,
  MessageCircle,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  SendHorizontal,
  Square,
  Type,
  Undo2,
  Users,
  X,
} from "lucide-react";

gsap.registerPlugin(useGSAP, ScrollTrigger, TextPlugin);

type ReplayTool =
  "hand" | "select" | "rectangle" | "diamond" | "ellipse" | "arrow" | "line" | "pencil" | "text" | "eraser";

export const TOOLBAR: { id: ReplayTool; icon: typeof Hand; label: string; key: string }[] = [
  { id: "hand", icon: Hand, label: "Hand", key: "H" },
  { id: "select", icon: MousePointer2, label: "Select", key: "V" },
  { id: "rectangle", icon: Square, label: "Rectangle", key: "R" },
  { id: "diamond", icon: Diamond, label: "Diamond", key: "D" },
  { id: "ellipse", icon: Circle, label: "Ellipse", key: "O" },
  { id: "arrow", icon: ArrowRight, label: "Arrow", key: "A" },
  { id: "line", icon: Minus, label: "Line", key: "L" },
  { id: "pencil", icon: Pencil, label: "Draw", key: "P" },
  { id: "text", icon: Type, label: "Text", key: "T" },
  { id: "eraser", icon: Eraser, label: "Eraser", key: "E" },
];

/** The replay is laid out at a fixed size and scaled as one piece, so cursors always land exactly on the shapes. */
const STAGE_W = 1200;
const STAGE_H = 675;

const INK = "#1E1E1E";
const YOU = "#1E88D6";
const BOB = "#FFD23F";
const BOB_SELECTION = "#E0A800";

const CHAT = [
  { from: "Bob", own: false, text: "added the check before the board" },
  { from: "You", own: true, text: "perfect, that's the flow" },
];

const RECT = { x: 150, y: 250, w: 180, h: 100 };
const DIAMOND = { x: 410, y: 240, w: 180, h: 120 };
const ELLIPSE = { x: 670, y: 245, w: 180, h: 110 };
const ARROWS = [
  { x1: 332, x2: 408, y: 300 },
  { x1: 592, x2: 668, y: 300 },
];

function diamondPoints(w: number, h: number) {
  const { x, y } = DIAMOND;
  return `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
}

function Selection({
  className,
  box,
  color,
}: {
  className: string;
  box: { x: number; y: number; w: number; h: number };
  color: string;
}) {
  const pad = 7;
  const x = box.x - pad;
  const y = box.y - pad;
  const w = box.w + pad * 2;
  const h = box.h + pad * 2;
  return (
    <g className={`rp-sel ${className}`} visibility="hidden" fill="none" stroke={color} strokeWidth="1.25">
      <rect x={x} y={y} width={w} height={h} />
      {[
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ].map(([cx, cy]) => (
        <rect key={`${cx}-${cy}`} x={cx! - 4} y={cy! - 4} width="8" height="8" rx="2" fill="#FFFFFF" />
      ))}
      <circle cx={x + w / 2} cy={y - 16} r="4" fill="#FFFFFF" />
    </g>
  );
}

function Cursor({
  name,
  color,
  ink,
  className,
}: {
  name: string;
  color: string;
  ink: string;
  className: string;
}) {
  return (
    <g className={`rp-cursor ${className}`} visibility="hidden">
      <path
        d="M0 0 L0 19 L5 14.5 L8.6 22.4 L12 21 L8.4 13.2 L15 13.2 Z"
        fill={color}
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="13" y="21" width={name.length * 8.5 + 14} height="18" rx="4" fill={color} />
      <text
        x="20"
        y="34"
        fontSize="10.5"
        fill={ink}
        style={{ fontFamily: "var(--font-silkscreen), monospace" }}>
        {name}
      </text>
    </g>
  );
}

const island =
  "rounded-xl border border-[#E1E8EF] bg-white shadow-[0_1px_2px_rgba(10,22,38,0.06),0_8px_24px_-12px_rgba(10,22,38,0.22)]";

export function ProductReplay() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<ReplayTool>("select");
  const [bobHere, setBobHere] = useState(false);
  const [messages, setMessages] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState(false);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        setBobHere(true);
        setMessages(CHAT.length);
        setChatOpen(true);
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const reset = () => {
          setTool("select");
          setBobHere(false);
          setMessages(0);
          setChatOpen(false);
          setToast(false);
        };
        const drag = { duration: 0.75, ease: "power2.inOut" };
        const move = { duration: 0.6, ease: "power3.inOut" };
        const rect = { w: 0, h: 0 };
        const diamond = { w: 0, h: 0 };
        const ellipse = { w: 0, h: 0 };

        const tl = gsap.timeline({
          repeat: -1,
          repeatDelay: 0.6,
          onStart: reset,
          onRepeat: reset,
        });

        tl.set(".rp-drawing", { autoAlpha: 1 })
          .set(".rp-cursor-you", { x: 640, y: 560, autoAlpha: 1 })
          .set(".rp-cursor-bob", { x: 1260, y: 140, autoAlpha: 1 })
          .set(".rp-sel", { autoAlpha: 0 })
          .set(".rp-label", { text: "" })
          .set(".rp-rect", { attr: { width: 0, height: 0 } })
          .set(".rp-diamond", { attr: { points: diamondPoints(0, 0) } })
          .set(".rp-ellipse", { attr: { rx: 0, ry: 0, cx: ELLIPSE.x, cy: ELLIPSE.y } })
          .set(".rp-shaft-0", { attr: { x2: ARROWS[0]!.x1 } })
          .set(".rp-shaft-1", { attr: { x2: ARROWS[1]!.x1 } })
          .set(".rp-head-0", { x: ARROWS[0]!.x1, y: ARROWS[0]!.y, autoAlpha: 0 })
          .set(".rp-head-1", { x: ARROWS[1]!.x1, y: ARROWS[1]!.y, autoAlpha: 0 });

        // You draw the first box and label it.
        tl.call(() => setTool("rectangle"), [], 0.3)
          .to(".rp-cursor-you", { x: RECT.x, y: RECT.y, ...move }, 0.35)
          .to(
            rect,
            {
              w: RECT.w,
              h: RECT.h,
              ...drag,
              onUpdate: () => gsap.set(".rp-rect", { attr: { width: rect.w, height: rect.h } }),
            },
            1.05
          )
          .to(".rp-cursor-you", { x: RECT.x + RECT.w, y: RECT.y + RECT.h, ...drag }, 1.05)
          .call(() => setTool("select"), [], 1.85)
          .set(".rp-sel-rect", { autoAlpha: 1 }, 1.85)
          .to(".rp-cursor-you", { x: 262, y: 322, duration: 0.35, ease: "power2.out" }, 1.95)
          .to(".rp-label-rect", { text: "Sign in", duration: 0.55, ease: "none" }, 2.35)
          .set(".rp-sel-rect", { autoAlpha: 0 }, 3);

        // Bob joins and adds the decision.
        tl.call(
          () => {
            setBobHere(true);
            setToast(true);
          },
          [],
          2.9
        )
          .to(".rp-cursor-bob", { x: DIAMOND.x, y: DIAMOND.y, duration: 0.9, ease: "power3.inOut" }, 3.1)
          .to(
            diamond,
            {
              w: DIAMOND.w,
              h: DIAMOND.h,
              ...drag,
              onUpdate: () =>
                gsap.set(".rp-diamond", { attr: { points: diamondPoints(diamond.w, diamond.h) } }),
            },
            4.05
          )
          .to(".rp-cursor-bob", { x: DIAMOND.x + DIAMOND.w, y: DIAMOND.y + DIAMOND.h, ...drag }, 4.05)
          .call(() => setToast(false), [], 4.6)
          .set(".rp-sel-diamond", { autoAlpha: 1 }, 4.85)
          .to(".rp-cursor-bob", { x: 520, y: 322, duration: 0.35, ease: "power2.out" }, 4.95)
          .to(".rp-label-diamond", { text: "Valid?", duration: 0.5, ease: "none" }, 5.35)
          .set(".rp-sel-diamond", { autoAlpha: 0 }, 6);

        // You connect them, then add the end state.
        tl.call(() => setTool("arrow"), [], 5.2)
          .to(".rp-cursor-you", { x: ARROWS[0]!.x1, y: ARROWS[0]!.y, ...move }, 5.25)
          .set(".rp-head-0", { autoAlpha: 1 }, 5.9)
          .to(".rp-shaft-0", { attr: { x2: ARROWS[0]!.x2 }, duration: 0.45, ease: "power2.inOut" }, 5.9)
          .to(".rp-head-0", { x: ARROWS[0]!.x2, duration: 0.45, ease: "power2.inOut" }, 5.9)
          .to(".rp-cursor-you", { x: ARROWS[0]!.x2, duration: 0.45, ease: "power2.inOut" }, 5.9)
          .call(() => setTool("ellipse"), [], 6.5)
          .to(".rp-cursor-you", { x: ELLIPSE.x, y: ELLIPSE.y, ...move }, 6.55)
          .to(
            ellipse,
            {
              w: ELLIPSE.w,
              h: ELLIPSE.h,
              ...drag,
              onUpdate: () =>
                gsap.set(".rp-ellipse", {
                  attr: {
                    rx: ellipse.w / 2,
                    ry: ellipse.h / 2,
                    cx: ELLIPSE.x + ellipse.w / 2,
                    cy: ELLIPSE.y + ellipse.h / 2,
                  },
                }),
            },
            7.2
          )
          .to(".rp-cursor-you", { x: ELLIPSE.x + ELLIPSE.w, y: ELLIPSE.y + ELLIPSE.h, ...drag }, 7.2)
          .call(() => setTool("select"), [], 8)
          .set(".rp-sel-ellipse", { autoAlpha: 1 }, 8)
          .to(".rp-cursor-you", { x: 772, y: 322, duration: 0.35, ease: "power2.out" }, 8.1)
          .to(".rp-label-ellipse", { text: "Board", duration: 0.45, ease: "none" }, 8.5)
          .set(".rp-sel-ellipse", { autoAlpha: 0 }, 9.1);

        // Bob closes the loop and says so in chat.
        tl.to(".rp-cursor-bob", { x: ARROWS[1]!.x1, y: ARROWS[1]!.y, ...move }, 8.3)
          .set(".rp-head-1", { autoAlpha: 1 }, 9)
          .to(".rp-shaft-1", { attr: { x2: ARROWS[1]!.x2 }, duration: 0.45, ease: "power2.inOut" }, 9)
          .to(".rp-head-1", { x: ARROWS[1]!.x2, duration: 0.45, ease: "power2.inOut" }, 9)
          .to(".rp-cursor-bob", { x: ARROWS[1]!.x2, duration: 0.45, ease: "power2.inOut" }, 9)
          .to(".rp-cursor-bob", { x: 640, y: 470, duration: 0.8, ease: "power2.inOut" }, 9.6)
          .call(() => setMessages(1), [], 9.9);

        // You open the chat and reply.
        tl.to(".rp-cursor-you", { x: 1166, y: 38, duration: 0.85, ease: "power3.inOut" }, 10.2)
          .to(".rp-cursor-you", { scale: 0.86, duration: 0.08, yoyo: true, repeat: 1 }, 11.05)
          .call(() => setChatOpen(true), [], 11.1)
          .to(".rp-cursor-you", { x: 1010, y: 640, duration: 0.7, ease: "power3.inOut" }, 11.4)
          .call(() => setMessages(2), [], 12.3)
          .to(".rp-drawing, .rp-cursor", { autoAlpha: 0, duration: 0.5 }, 14.4)
          .call(() => setChatOpen(false), [], 14.4)
          .to({}, { duration: 0.4 });

        const st = ScrollTrigger.create({
          trigger: rootRef.current,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
        });
        if (st.isActive) tl.play();

        return () => {
          st.kill();
          tl.kill();
        };
      });
    },
    { scope: rootRef }
  );

  return (
    <div className="pixel-board-frame relative w-full">
      <div
        ref={rootRef}
        className="[container-type:inline-size] relative aspect-[16/9] w-full overflow-hidden rounded-[14px] bg-[#FBFCFD]">
        <div
          className="absolute top-0 left-0 origin-top-left text-night select-none"
          style={{ width: STAGE_W, height: STAGE_H, transform: `scale(calc(100cqw / ${STAGE_W}px))` }}>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(rgba(10,22,38,0.14) 1px, transparent 1.2px)",
              backgroundSize: "22px 22px",
            }}
          />

          <svg
            viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label="Two people drawing a sign-in flow together on a CollabDraw board">
            <g
              className="rp-drawing"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2">
              <rect
                className="rp-rect"
                x={RECT.x}
                y={RECT.y}
                width={RECT.w}
                height={RECT.h}
                rx="10"
                stroke={INK}
              />
              <polygon className="rp-diamond" points={diamondPoints(DIAMOND.w, DIAMOND.h)} stroke="#F08C00" />
              <ellipse
                className="rp-ellipse"
                cx={ELLIPSE.x + ELLIPSE.w / 2}
                cy={ELLIPSE.y + ELLIPSE.h / 2}
                rx={ELLIPSE.w / 2}
                ry={ELLIPSE.h / 2}
                stroke={INK}
              />
              {ARROWS.map((a, i) => (
                <g key={i} stroke={YOU}>
                  <line className={`rp-shaft-${i}`} x1={a.x1} y1={a.y} x2={a.x2} y2={a.y} />
                  <path
                    className={`rp-head-${i}`}
                    d="M-11 -7 L0 0 L-11 7"
                    transform={`translate(${a.x2} ${a.y})`}
                  />
                </g>
              ))}

              <g
                fill={INK}
                stroke="none"
                fontSize="20"
                fontWeight="600"
                textAnchor="middle"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>
                <text className="rp-label rp-label-rect" x={RECT.x + RECT.w / 2} y={RECT.y + RECT.h / 2 + 7}>
                  Sign in
                </text>
                <text
                  className="rp-label rp-label-diamond"
                  x={DIAMOND.x + DIAMOND.w / 2}
                  y={DIAMOND.y + DIAMOND.h / 2 + 7}
                  fill="#C76A00">
                  Valid?
                </text>
                <text
                  className="rp-label rp-label-ellipse"
                  x={ELLIPSE.x + ELLIPSE.w / 2}
                  y={ELLIPSE.y + ELLIPSE.h / 2 + 7}>
                  Board
                </text>
              </g>

              <Selection className="rp-sel-rect" box={RECT} color={YOU} />
              <Selection className="rp-sel-diamond" box={DIAMOND} color={BOB_SELECTION} />
              <Selection className="rp-sel-ellipse" box={ELLIPSE} color={YOU} />
            </g>
          </svg>

          {/* Room chrome, same layout as the real room. */}
          <div className={`${island} absolute top-4 left-4 flex h-10 w-10 items-center justify-center`}>
            <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>

          <div className={`${island} absolute top-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 p-1`}>
            {TOOLBAR.map(({ id, icon: Icon }, i) => (
              <div key={id} className="flex items-center">
                {i === 2 && <div className="mx-1 h-5 w-px bg-[#E1E8EF]" />}
                <span
                  className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 ${
                    tool === id ? "bg-sky text-night" : "text-night"
                  }`}>
                  <Icon className="h-[18px] w-[18px]" strokeWidth={tool === id ? 2.25 : 1.75} />
                  {i > 0 && (
                    <span
                      className={`absolute right-1 bottom-0.5 text-[9px] leading-none ${tool === id ? "text-night/70" : "text-[#5E7083]"}`}>
                      {i === 9 ? 0 : i}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="absolute top-4 right-4 flex items-center gap-2">
            <div className="flex -space-x-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky text-[11px] font-semibold ring-2 ring-[#FBFCFD]">
                K
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full bg-sun text-[11px] font-semibold ring-2 ring-[#FBFCFD] transition-all duration-300 ${
                  bobHere ? "scale-100 opacity-100" : "scale-50 opacity-0"
                }`}>
                B
              </span>
            </div>
            <span className="flex h-10 items-center gap-2 rounded-xl bg-sky px-4 text-sm font-semibold">
              <Users className="h-4 w-4" /> Share
            </span>
            <span
              className={`${chatOpen ? "bg-[#EDF2F7]" : ""} ${island} relative flex h-10 w-10 items-center justify-center`}>
              <MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {messages > 0 && !chatOpen && (
                <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sky px-1 text-[10px] font-bold">
                  {messages}
                </span>
              )}
            </span>
          </div>

          <div
            className={`${island} absolute top-[72px] right-4 bottom-4 flex w-[290px] flex-col transition-[opacity,transform] duration-300 ease-out ${
              chatOpen ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"
            }`}>
            <div className="flex items-center justify-between border-b border-[#E1E8EF] px-4 py-3">
              <span className="font-display text-[15px] font-semibold">Room chat</span>
              <X className="h-4 w-4 text-[#5E7083]" />
            </div>
            <div className="flex flex-1 flex-col justify-end gap-3 p-4">
              {CHAT.slice(0, messages).map((m) => (
                <div key={m.text} className={`flex flex-col gap-1 ${m.own ? "items-end" : "items-start"}`}>
                  <span className="text-[11px] text-[#5E7083]">{m.from}</span>
                  <span
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-snug ${
                      m.own ? "rounded-br-md bg-sky-deep text-white" : "rounded-bl-md bg-[#F1F5F9]"
                    }`}>
                    {m.text}
                  </span>
                </div>
              ))}
            </div>
            <div className="m-3 mt-0 flex items-center gap-2 rounded-lg border border-[#E1E8EF] bg-[#FBFCFD] py-2 pr-2 pl-3 text-[13px] text-[#5E7083]">
              <span className="flex-1">Message the room</span>
              <SendHorizontal className="h-4 w-4" />
            </div>
          </div>

          <div className="absolute bottom-4 left-4 flex items-center gap-2">
            <div className={`${island} flex items-center p-1 text-[13px]`}>
              <span className="flex h-8 w-8 items-center justify-center">
                <Minus className="h-4 w-4" />
              </span>
              <span className="w-12 text-center tabular-nums">100%</span>
              <span className="flex h-8 w-8 items-center justify-center">
                <Plus className="h-4 w-4" />
              </span>
            </div>
            <div className={`${island} flex items-center p-1`}>
              <span className="flex h-8 w-8 items-center justify-center">
                <Undo2 className="h-4 w-4" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center text-[#5E7083]">
                <Redo2 className="h-4 w-4" />
              </span>
            </div>
          </div>

          <div
            aria-live="polite"
            className={`${island} absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 px-4 py-2 text-sm transition-all duration-300 ${
              toast ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
            }`}>
            <span className="h-2 w-2 rounded-full bg-sun" />
            Bob joined the room
          </div>

          <svg
            viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true">
            <Cursor className="rp-cursor-bob" name="Bob" color={BOB} ink="#0A1626" />
            <Cursor className="rp-cursor-you" name="You" color={YOU} ink="#FFFFFF" />
          </svg>
        </div>
      </div>
    </div>
  );
}
