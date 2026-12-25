"use client";

import { useEffect, useRef, useState } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Send } from "lucide-react";

import { PixelDither } from "./pixel";

gsap.registerPlugin(useGSAP, ScrollTrigger, MotionPathPlugin);

const CODE = "K7Q2M";

const STEPS = [
  {
    title: "Open a board",
    body: "Sign in and hit Create room. You get an empty canvas and a five-letter code that belongs to it.",
  },
  {
    title: "Send the code",
    body: "Paste it in Slack, say it on a call, write it on the whiteboard you are replacing. Anyone with the code is in.",
  },
  {
    title: "Draw at the same time",
    body: "Every stroke shows up on everyone's screen while it is being drawn. Even the silly ones.",
  },
];

/** Everything is laid out on a fixed stage and scaled as one piece. */
const STAGE_W = 960;
const STAGE_H = 600;
const BAR_H = 56;
const COVER_COLS = 24;
const COVER_ROWS = 15;

const YOU = "#1E88D6";
const BOB = "#FFD23F";
const ALICE = "#3DDC97";
const INK = "#1E1E1E";

/** Stage coordinates. The ground sits at y=500. */
const HOOP = [
  { id: "pole", d: "M862 500 L862 200" },
  { id: "board", d: "M832 122 L890 118 L892 198 L834 202 Z" },
  { id: "rim", d: "M770 214 C 770 206, 830 206, 830 214 C 830 222, 770 222, 770 214 M830 212 L848 206" },
  {
    id: "net",
    d: "M772 217 L783 258 M786 220 L791 260 M800 221 L800 261 M814 220 L809 260 M828 217 L817 258 M779 239 L821 239",
  },
];
const STICK = [
  { id: "ground", d: "M60 501 C 260 497, 520 504, 900 500" },
  {
    id: "head",
    d: "M160 420 C 153 420, 148 426, 148 432 C 148 439, 153 444, 160 444 C 167 444, 172 439, 172 432 C 172 425, 167 420, 160 420",
  },
  { id: "body", d: "M160 444 L158 470" },
  { id: "arms", d: "M138 452 L159 456 L184 446" },
  { id: "legs", d: "M146 498 L158 470 L172 498" },
  {
    id: "ball",
    d: "M196 430 C 190 430, 186 434, 186 440 C 186 446, 190 450, 196 450 C 202 450, 206 446, 206 440 C 206 434, 202 430, 196 430",
  },
];

/** A 12x13 player, placed one pixel at a time. */
const PALETTE: Record<string, string> = {
  k: "#0A1626",
  s: "#E9A77A",
  b: "#1E88D6",
  w: "#FFFFFF",
  n: "#0A1626",
  y: "#FFD23F",
};
const FRAMES = [
  [
    "....kkk.....",
    "...kkkkk....",
    "...kssss....",
    "....sss.....",
    "...bbbbb....",
    "..bbwbbbs...",
    "..s.bbbb.s..",
    "....bbbb....",
    "....nnnn....",
    "...nn..nn...",
    "..ss....ss..",
    ".ss......s..",
    ".yy......yy.",
  ],
  [
    "....kkk.....",
    "...kkkkk....",
    "...kssss....",
    "....sss.....",
    "...bbbbb....",
    "...bwbbbs...",
    "...sbbbb....",
    "....bbbb....",
    "....nnnn....",
    ".....nnn....",
    ".....ss.....",
    "....s.ss....",
    "...yy..yy...",
  ],
  [
    "...s....s...",
    "...s.kk.s...",
    "....kkkk....",
    "....ssss....",
    "....sbbs....",
    "....bbbb....",
    "....bwbb....",
    "....bbbb....",
    "....nnnn....",
    "...nn..nn...",
    "...s....s...",
    "..ss....ss..",
    "..yy....yy..",
  ],
];
const PX = 7;
const PLAYER = { x: 120, y: 409 };
const BALL = { x: 186, y: 452 };
const BALL_PIXELS = [".oo.", "oooo", "oooo", ".oo."];

const FLIGHT = "M880 30 C 800 110, 600 60, 520 170 C 450 270, 620 350, 720 270 C 800 210, 960 250, 1080 380";

function Sprite({ rows, frame }: { rows: string[]; frame: number }) {
  return (
    <g className={`hw-frame hw-f${frame}`} shapeRendering="crispEdges">
      {rows.flatMap((row, r) =>
        row
          .split("")
          .map((c, col) =>
            c === "." ? null : (
              <rect
                key={`${r}-${col}`}
                className={frame === 0 ? "hw-px" : undefined}
                x={PLAYER.x + col * PX}
                y={PLAYER.y + r * PX}
                width={PX}
                height={PX}
                fill={PALETTE[c]}
              />
            )
          )
      )}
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
    <g className={`hw-cursor ${className}`}>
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

function Stage() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setScale((entry?.contentRect.width ?? STAGE_W) / STAGE_W)
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative aspect-[8/5] w-full overflow-hidden rounded-2xl bg-[#FBFCFD] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_40px_120px_-40px_rgba(92,200,255,0.45)]">
      <div
        className="absolute top-0 left-0 origin-top-left text-night select-none"
        style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
        <div
          className="absolute inset-x-0 top-0 flex items-center justify-between border-b border-[#E1E8EF] bg-white px-5"
          style={{ height: BAR_H }}>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-[#5E7083]">Room</span>
            <div className="flex gap-1.5">
              {CODE.split("").map((c, i) => (
                <span
                  key={i}
                  className="hw-tile flex h-9 w-8 items-center justify-center rounded-md border border-[#E1E8EF] bg-[#F1F5F9] font-pixel text-lg text-sky-deep">
                  {c}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky text-[11px] font-semibold ring-2 ring-white">
                K
              </span>
              <span className="hw-mate hw-mate-bob flex h-8 w-8 items-center justify-center rounded-full bg-sun text-[11px] font-semibold ring-2 ring-white">
                B
              </span>
              <span className="hw-mate hw-mate-alice flex h-8 w-8 items-center justify-center rounded-full bg-mint text-[11px] font-semibold ring-2 ring-white">
                A
              </span>
            </div>
            <span className="hw-invite flex h-9 items-center gap-2 rounded-xl bg-sky px-4 text-sm font-semibold">
              <Send className="h-4 w-4" /> Invite
            </span>
          </div>
        </div>

        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            top: BAR_H,
            backgroundImage: "radial-gradient(rgba(10,22,38,0.13) 1px, transparent 1.2px)",
            backgroundSize: "22px 22px",
          }}
        />
        <p
          className="hw-welcome absolute inset-x-0 text-center font-pixel text-[13px] leading-relaxed text-[#8A9BAD]"
          style={{ top: 270 }}>
          Room {CODE} is empty
          <br />
          <span className="text-[#5E7083]">pick a tool and draw something</span>
        </p>

        <div className="absolute bottom-5 left-5 flex flex-col items-start gap-2">
          {[
            { name: "Bob", color: "bg-sun", cls: "hw-toast-bob" },
            { name: "Alice", color: "bg-mint", cls: "hw-toast-alice" },
          ].map((t) => (
            <span
              key={t.name}
              className={`${t.cls} hw-toast flex items-center gap-2 rounded-xl border border-[#E1E8EF] bg-white px-3.5 py-2 text-sm shadow-[0_8px_24px_-12px_rgba(10,22,38,0.25)]`}>
              <span className={`${t.color} h-2 w-2 rounded-full`} />
              {t.name} joined with the code
            </span>
          ))}
        </div>

        <svg
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true">
          <defs>
            <mask
              id="hw-trail-reveal"
              maskUnits="userSpaceOnUse"
              x="-200"
              y="-200"
              width="1400"
              height="1000">
              <path
                className="hw-trail-mask"
                d={FLIGHT}
                pathLength={1}
                strokeDasharray="1"
                fill="none"
                stroke="#fff"
                strokeWidth="8"
              />
            </mask>
          </defs>

          <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
            {STICK.map((s) => (
              <path
                key={s.id}
                className={`hw-stroke hw-stick hw-stick-${s.id}`}
                d={s.d}
                pathLength={1}
                strokeDasharray="1"
                stroke={s.id === "ball" ? "#F08C00" : INK}
              />
            ))}
            <g className="hw-hoop">
              {HOOP.map((s) => (
                <path
                  key={s.id}
                  className={`hw-stroke hw-hoop-${s.id}`}
                  d={s.d}
                  pathLength={1}
                  strokeDasharray="1"
                  stroke={s.id === "rim" ? "#E8590C" : INK}
                  strokeWidth={s.id === "net" ? 1.6 : 2.5}
                />
              ))}
            </g>
          </g>

          <g className="hw-player">
            {FRAMES.map((rows, i) => (
              <Sprite key={i} rows={rows} frame={i} />
            ))}
          </g>
          <g className="hw-ball" shapeRendering="crispEdges">
            {BALL_PIXELS.flatMap((row, r) =>
              row
                .split("")
                .map((c, col) =>
                  c === "." ? null : (
                    <rect
                      key={`${r}-${col}`}
                      x={BALL.x + col * 5}
                      y={BALL.y + r * 5}
                      width="5"
                      height="5"
                      fill={(r + col) % 3 === 0 ? "#C2410C" : "#F08C00"}
                    />
                  )
                )
            )}
          </g>

          <g shapeRendering="crispEdges">
            {Array.from({ length: 10 }, (_, i) => (
              <rect
                key={i}
                className="hw-burst"
                x="797"
                y="211"
                width="6"
                height="6"
                fill={i % 2 ? "#FFD23F" : "#5CC8FF"}
              />
            ))}
          </g>
          <text
            className="hw-score"
            x="690"
            y="138"
            fontSize="44"
            fill="#FFD23F"
            stroke="#0A1626"
            strokeWidth="6"
            paintOrder="stroke"
            strokeLinejoin="round"
            style={{ fontFamily: "var(--font-silkscreen), monospace" }}>
            +2
          </text>

          <path
            className="hw-trail"
            d={FLIGHT}
            mask="url(#hw-trail-reveal)"
            fill="none"
            stroke={YOU}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2 9"
          />
          <g className="hw-plane">
            <path
              d="M22 0 L-16 -11 L-6 0 Z"
              fill="#FFFFFF"
              stroke="#0A1626"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M22 0 L-6 0 L-13 9 Z"
              fill="#CDEBFF"
              stroke="#0A1626"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          <Cursor className="hw-cur-bob" name="Bob" color={BOB} ink="#0A1626" />
          <Cursor className="hw-cur-alice" name="Alice" color={ALICE} ink="#0A1626" />
          <Cursor className="hw-cur-you" name="You" color={YOU} ink="#FFFFFF" />
        </svg>

        <div
          className="absolute inset-0 grid"
          style={{
            gridTemplateColumns: `repeat(${COVER_COLS}, 1fr)`,
            gridTemplateRows: `repeat(${COVER_ROWS}, 1fr)`,
          }}
          aria-hidden="true">
          {Array.from({ length: COVER_COLS * COVER_ROWS }, (_, i) => (
            <span
              key={i}
              className={`hw-cover -m-px ${(i + Math.floor(i / COVER_COLS)) % 2 ? "bg-[#0F2236]" : "bg-[#132A42]"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function buildStory(scope: HTMLElement) {
  const q = gsap.utils.selector(scope);
  const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });

  tl.set(q(".hw-cover"), { autoAlpha: 1 })
    .set(q(".hw-tile"), { rotationX: -90, autoAlpha: 0, transformPerspective: 400 })
    .set(q(".hw-welcome, .hw-toast, .hw-mate, .hw-plane, .hw-score, .hw-burst"), { autoAlpha: 0 })
    .set(q(".hw-mate"), { scale: 0.4 })
    .set(q(".hw-toast"), { y: 12 })
    .set(q(".hw-stroke"), { strokeDashoffset: 1, autoAlpha: 1 })
    .set(q(".hw-trail-mask"), { strokeDashoffset: 1 })
    .set(q(".hw-trail"), { autoAlpha: 1 })
    .set(q(".hw-cur-you"), { x: 480, y: 360, autoAlpha: 0 })
    .set(q(".hw-cur-bob"), { x: -60, y: 330, autoAlpha: 1 })
    .set(q(".hw-cur-alice"), { x: 1020, y: 380, autoAlpha: 1 })
    .set(q(".hw-player"), { x: 0, y: 0 })
    .set(q(".hw-frame"), { autoAlpha: 0 })
    .set(q(".hw-f0"), { autoAlpha: 1 })
    .set(q(".hw-px"), { autoAlpha: 0 })
    .set(q(".hw-ball"), { x: 0, y: 0, autoAlpha: 0 })
    .set(q(".hw-hoop"), { y: 0 })
    .set(q(".hw-hoop-net"), { scaleY: 1, transformOrigin: "50% 0%" });

  // 1. The board opens.
  tl.to(
    q(".hw-cover"),
    { autoAlpha: 0, duration: 0.01, stagger: { amount: 1, from: "random", grid: [COVER_ROWS, COVER_COLS] } },
    0.1
  )
    .to(
      q(".hw-tile"),
      { rotationX: 0, autoAlpha: 1, duration: 0.35, ease: "back.out(2)", stagger: 0.12 },
      0.9
    )
    .to(q(".hw-welcome"), { autoAlpha: 1, duration: 0.3 }, 1.3)
    .to(q(".hw-cur-you"), { autoAlpha: 1, duration: 0.2 }, 1.4)
    .to(q(".hw-cur-you"), { x: 600, y: 420, duration: 0.6 }, 1.5)
    .addLabel("share", 2.4);

  // 2. The code goes out, people come in.
  tl.to(q(".hw-cur-you"), { x: 880, y: 34, duration: 0.6 }, "share")
    .to(q(".hw-invite"), { scale: 0.92, duration: 0.08, yoyo: true, repeat: 1 }, "share+=0.6")
    .set(q(".hw-plane"), { autoAlpha: 1 }, "share+=0.7")
    .fromTo(
      q(".hw-plane"),
      { motionPath: { path: FLIGHT, autoRotate: true, end: 0 } },
      { motionPath: { path: FLIGHT, autoRotate: true, start: 0, end: 1 }, duration: 1.3, ease: "power1.in" },
      "share+=0.7"
    )
    .to(q(".hw-trail-mask"), { strokeDashoffset: 0, duration: 1.3, ease: "power1.in" }, "share+=0.7")
    .to(q(".hw-trail"), { autoAlpha: 0, duration: 0.4 }, "share+=2.0")
    .to(q(".hw-cur-you"), { x: 560, y: 170, duration: 0.7 }, "share+=0.9")
    .to(q(".hw-welcome"), { autoAlpha: 0, duration: 0.3 }, "share+=1.9")
    .to(q(".hw-mate-bob"), { autoAlpha: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, "share+=2.0")
    .to(q(".hw-toast-bob"), { autoAlpha: 1, y: 0, duration: 0.3 }, "share+=2.0")
    .to(q(".hw-cur-bob"), { x: 120, y: 300, duration: 0.7 }, "share+=2.1")
    .to(q(".hw-mate-alice"), { autoAlpha: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, "share+=2.4")
    .to(q(".hw-toast-alice"), { autoAlpha: 1, y: 0, duration: 0.3 }, "share+=2.4")
    .to(q(".hw-cur-alice"), { x: 760, y: 320, duration: 0.7 }, "share+=2.5")
    .addLabel("draw", "share+=3.4");

  // 3. Bob sketches a player, Alice sketches a hoop, then the player takes over.
  tl.to(q(".hw-toast"), { autoAlpha: 0, y: 8, duration: 0.3, stagger: 0.1 }, "draw");
  const sketch = (
    cursor: string,
    strokes: { id: string; d: string }[],
    kind: string,
    at: number,
    gap: number
  ) => {
    strokes.forEach((s, i) => {
      const start = `draw+=${at + i * gap}`;
      const duration = gap - 0.08;
      tl.to(q(`.hw-${kind}-${s.id}`), { strokeDashoffset: 0, duration, ease: "power1.inOut" }, start).to(
        q(cursor),
        { motionPath: { path: s.d, start: 0, end: 1 }, duration, ease: "power1.inOut" },
        start
      );
    });
  };
  sketch(".hw-cur-bob", STICK, "stick", 0.3, 0.42);
  sketch(".hw-cur-alice", HOOP, "hoop", 0.3, 0.55);

  tl.to(q(".hw-cur-bob"), { x: 330, y: 250, duration: 0.5 }, "draw+=2.9")
    .to(q(".hw-cur-alice"), { x: 640, y: 120, duration: 0.5 }, "draw+=2.7")
    .to(q(".hw-cur-you"), { x: 480, y: 330, duration: 0.6 }, "draw+=2.6")
    .addLabel("pixel", "draw+=3.4")
    .to(q(".hw-stick:not(.hw-stick-ground)"), { autoAlpha: 0, duration: 0.4, stagger: 0.04 }, "pixel")
    .to(q(".hw-px"), { autoAlpha: 1, duration: 0.01, stagger: { amount: 0.6, from: "random" } }, "pixel")
    .to(q(".hw-ball"), { autoAlpha: 1, duration: 0.2 }, "pixel+=0.5")
    .addLabel("run", "pixel+=0.9");

  // Run with a dribble.
  const runTime = 1.6;
  const strides = 10;
  tl.to(q(".hw-player"), { x: 470, duration: runTime, ease: "power1.in" }, "run").to(
    q(".hw-ball"),
    { x: 470, duration: runTime, ease: "power1.in" },
    "run"
  );
  for (let i = 0; i < strides; i++) {
    const at = `run+=${(i * runTime) / strides}`;
    tl.set(q(".hw-f0"), { autoAlpha: i % 2 ? 1 : 0 }, at).set(q(".hw-f1"), { autoAlpha: i % 2 ? 0 : 1 }, at);
  }
  for (let i = 0; i < 4; i++) {
    tl.to(q(".hw-ball"), { y: 28, duration: runTime / 8, ease: "power2.in" }, `run+=${(i * runTime) / 4}`).to(
      q(".hw-ball"),
      { y: 0, duration: runTime / 8, ease: "power2.out" },
      `run+=${(i * runTime) / 4 + runTime / 8}`
    );
  }

  // Jump, dunk, land.
  tl.addLabel("jump", `run+=${runTime}`)
    .set(q(".hw-f0, .hw-f1"), { autoAlpha: 0 }, "jump")
    .set(q(".hw-f2"), { autoAlpha: 1 }, "jump")
    .to(q(".hw-player"), { x: 615, duration: 0.7, ease: "none" }, "jump")
    .to(q(".hw-player"), { y: -213, duration: 0.7, ease: "power2.out" }, "jump")
    .to(q(".hw-ball"), { x: 604, duration: 0.7, ease: "none" }, "jump")
    .to(q(".hw-ball"), { y: -282, duration: 0.7, ease: "power2.out" }, "jump")
    .addLabel("dunk", "jump+=0.75")
    .to(q(".hw-ball"), { y: -192, duration: 0.25, ease: "power2.in" }, "dunk")
    .to(q(".hw-hoop"), { y: 7, duration: 0.12, ease: "power2.out" }, "dunk+=0.12")
    .to(q(".hw-hoop-net"), { scaleY: 1.25, duration: 0.15 }, "dunk+=0.12")
    .to(q(".hw-hoop"), { y: 0, duration: 0.5, ease: "elastic.out(1.2, 0.3)" }, "dunk+=0.3")
    .to(q(".hw-hoop-net"), { scaleY: 1, duration: 0.4, ease: "elastic.out(1, 0.4)" }, "dunk+=0.3")
    .to(q(".hw-ball"), { y: 28, duration: 0.4, ease: "power2.in" }, "dunk+=0.25")
    .to(q(".hw-ball"), { y: -10, x: 560, duration: 0.25, ease: "power2.out" }, "dunk+=0.65")
    .to(q(".hw-ball"), { y: 28, x: 530, duration: 0.25, ease: "power2.in" }, "dunk+=0.9")
    .to(q(".hw-ball"), { x: 480, duration: 0.5, ease: "power2.out" }, "dunk+=1.15")
    .to(q(".hw-player"), { x: 600, y: 0, duration: 0.45, ease: "power2.in" }, "dunk+=0.3")
    .set(q(".hw-f2"), { autoAlpha: 0 }, "dunk+=0.75")
    .set(q(".hw-f1"), { autoAlpha: 1 }, "dunk+=0.75")
    .to(q(".hw-score"), { autoAlpha: 1, duration: 0.01 }, "dunk+=0.2")
    .fromTo(
      q(".hw-score"),
      { y: 20, scale: 0.4, transformOrigin: "50% 50%" },
      { y: 0, scale: 1, duration: 0.4, ease: "back.out(3)" },
      "dunk+=0.2"
    );

  q(".hw-burst").forEach((el, i) => {
    const angle = (i / 10) * Math.PI * 2;
    tl.fromTo(
      el,
      { x: 0, y: 0, autoAlpha: 1 },
      {
        x: Math.cos(angle) * 70,
        y: Math.sin(angle) * 50 - 20,
        autoAlpha: 0,
        duration: 0.6,
        ease: "power2.out",
      },
      "dunk+=0.2"
    );
  });

  tl.to(q(".hw-cur-bob"), { x: 600, y: 190, duration: 0.6 }, "dunk+=0.6").to({}, { duration: 0.8 });
  return tl;
}

export function HowItWorks() {
  const rootRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add({ desktop: "(min-width: 1024px)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const { desktop, reduce } = ctx.conditions as { desktop: boolean; reduce: boolean };
        const tl = buildStory(root);
        const starts = [0, tl.labels.share!, tl.labels.draw!];
        const ends = [tl.labels.share!, tl.labels.draw!, tl.duration()];
        const bars = gsap.utils.toArray<HTMLElement>(".hw-bar", root);

        const sync = () => {
          const time = tl.time();
          const idx = starts.filter((t) => time >= t - 0.05).length - 1;
          setActive((prev) => (prev === idx ? prev : idx));
          bars.forEach((bar, i) => {
            const p = gsap.utils.clamp(0, 1, (time - starts[i]!) / (ends[i]! - starts[i]!));
            bar.style.transform = `scaleX(${p})`;
          });
        };
        tl.eventCallback("onUpdate", sync);

        if (reduce) {
          tl.progress(1).pause();
          sync();
          return;
        }

        if (desktop) {
          tl.pause();
          ScrollTrigger.create({
            trigger: ".hw-pin",
            start: "top top+=64",
            end: "+=3600",
            pin: true,
            scrub: 0.8,
            animation: tl,
          });
        } else {
          tl.pause().repeat(-1).repeatDelay(1.5);
          ScrollTrigger.create({
            trigger: ".hw-stage",
            start: "top 75%",
            end: "bottom top",
            onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
          });
        }
      });
    },
    { scope: rootRef }
  );

  return (
    <section id="how" ref={rootRef} className="relative bg-night text-white">
      <div className="hw-pin mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:flex lg:h-[calc(100vh-64px)] lg:items-center lg:py-0">
        <div className="grid w-full grid-cols-12 gap-x-10 gap-y-10">
          <div className="col-span-12 flex flex-col justify-center lg:col-span-5">
            <p className="font-pixel text-xs tracking-wider text-sky">How it works</p>
            <h2 className="mt-4 font-display text-[clamp(2.3rem,4vw,3.4rem)] leading-[0.95] font-extrabold tracking-[-0.03em]">
              From empty canvas to shared board.
            </h2>

            <ol className="mt-10 space-y-5">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className={`transition-opacity duration-300 ${active === i ? "opacity-100" : "opacity-45"}`}>
                  <div className="flex items-baseline gap-3">
                    <span className={`w-6 font-pixel text-sm ${active === i ? "text-sky" : "text-white/50"}`}>
                      0{i + 1}
                    </span>
                    <span className="font-display text-xl font-bold">{step.title}</span>
                  </div>
                  <div
                    className={`grid transition-[grid-template-rows] duration-500 ease-out ${
                      active === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}>
                    <p className="overflow-hidden pt-1.5 pl-9 leading-relaxed text-white/65">{step.body}</p>
                  </div>
                  <div className="mt-3 ml-9 h-[3px] overflow-hidden rounded-full bg-white/10">
                    <div className="hw-bar h-full origin-left bg-sky" style={{ transform: "scaleX(0)" }} />
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="hw-stage col-span-12 self-center lg:col-span-7">
            <Stage />
          </div>
        </div>
      </div>
      <PixelDither from="#0A1626" to="#EAF7FF" seed={21} />
    </section>
  );
}
