"use client";

import { useRef } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";

gsap.registerPlugin(useGSAP, MotionPathPlugin);

/** Rests in the gutter above the copy column, loops over the headline, and leaves off the top left. */
const FLIGHT =
  "M900 52 C 820 18, 700 26, 640 88 C 584 148, 640 232, 722 200 C 802 168, 764 78, 662 100 C 520 132, 384 252, 222 232 C 92 216, 26 120, -64 58 C -130 14, -210 -44, -320 -90";

const WINGS = [
  { d: "M38 0 L-30 -20 L-10 -1 Z", fill: "#FFFFFF" },
  { d: "M38 0 L-10 -1 L-24 16 Z", fill: "#CDEBFF" },
  { d: "M-10 -1 L-4 9 L38 0 Z", fill: "#8FD3FF" },
];

/** Points the sketching cursor visits, relative to where the plane rests. */
const SCRIBBLE = [
  [-34, -14],
  [30, 4],
  [-20, 6],
  [26, -18],
  [-6, -30],
  [34, -6],
];

export function PaperPlane() {
  const rootRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const align = {
        path: "#pp-flight",
        align: "#pp-flight",
        alignOrigin: [0.5, 0.5] as [number, number],
        autoRotate: true,
      };
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(".pp-plane", { motionPath: { ...align, end: 0 } });
        gsap.set(".pp-stroke", { strokeDashoffset: 1 });
        gsap.set(".pp-fill, .pp-cursor", { autoAlpha: 0 });

        const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.6, delay: 1.6 });
        tl.set(".pp-plane", {
          motionPath: { ...align, end: 0 },
          autoAlpha: 1,
          scale: 1,
          transformOrigin: "50% 50%",
        })
          .set(".pp-stroke", { strokeDashoffset: 1 })
          .set(".pp-fill", { autoAlpha: 0 })
          .set("#pp-trail-mask", { strokeDashoffset: 1 })
          .set(".pp-trail", { autoAlpha: 1 })
          .set(".pp-cursor", { x: 900 + SCRIBBLE[0]![0], y: 52 + SCRIBBLE[0]![1], autoAlpha: 0 });

        tl.to(".pp-cursor", { autoAlpha: 1, duration: 0.2 });
        SCRIBBLE.slice(1).forEach(([dx, dy]) => {
          tl.to(".pp-cursor", { x: 900 + dx!, y: 52 + dy!, duration: 0.22, ease: "sine.inOut" });
        });
        tl.to(
          ".pp-stroke",
          { strokeDashoffset: 0, duration: 0.45, stagger: 0.38, ease: "power1.inOut" },
          0.25
        )
          .to(".pp-fill", { autoAlpha: 1, duration: 0.3, stagger: 0.08 }, ">-0.1")
          .to(".pp-cursor", { autoAlpha: 0, x: "+=40", y: "-=24", duration: 0.35 }, ">")
          .to(
            ".pp-plane",
            { scale: 1.12, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" },
            ">-0.1"
          )
          .addLabel("launch", ">0.1")
          .to(
            ".pp-plane",
            { motionPath: { ...align, start: 0, end: 1 }, duration: 3.4, ease: "power1.in" },
            "launch"
          )
          .to("#pp-trail-mask", { strokeDashoffset: 0, duration: 3.4, ease: "power1.in" }, "launch")
          .to(".pp-trail", { autoAlpha: 0, duration: 0.8 }, ">-0.2");
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".pp-plane", { motionPath: { ...align, end: 0 } });
        gsap.set(".pp-trail, .pp-cursor", { autoAlpha: 0 });
      });
    },
    { scope: rootRef }
  );

  return (
    <svg
      ref={rootRef}
      viewBox="0 0 1100 480"
      preserveAspectRatio="xMidYMin meet"
      className="pointer-events-none absolute inset-x-5 top-0 hidden h-[480px] overflow-visible sm:inset-x-8 lg:block"
      aria-hidden="true">
      <defs>
        <mask id="pp-trail-reveal" maskUnits="userSpaceOnUse" x="-400" y="-200" width="1700" height="700">
          <path
            id="pp-trail-mask"
            d={FLIGHT}
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
            fill="none"
            stroke="#fff"
            strokeWidth="8"
          />
        </mask>
      </defs>
      <path id="pp-flight" d={FLIGHT} fill="none" stroke="none" />
      <path
        className="pp-trail"
        d={FLIGHT}
        mask="url(#pp-trail-reveal)"
        fill="none"
        stroke="#1E88D6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 9"
        opacity="0.7"
      />

      <g className="pp-plane">
        {WINGS.map((w) => (
          <path key={w.d} className="pp-fill" d={w.d} fill={w.fill} />
        ))}
        {WINGS.map((w) => (
          <path
            key={`s${w.d}`}
            className="pp-stroke"
            d={w.d}
            pathLength={1}
            strokeDasharray="1"
            fill="none"
            stroke="#0A1626"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </g>

      <g className="pp-cursor" opacity="0">
        <path
          d="M0 0 L0 20 L5.5 15 L9.5 23.5 L13 22 L9 13.5 L16 13.5 Z"
          fill="#3DDC97"
          stroke="#fff"
          strokeWidth="1.4"
        />
        <rect x="12" y="21" width="47" height="17" rx="3" fill="#3DDC97" />
        <text x="17" y="33.5" fontSize="11" fill="#0A1626" style={{ fontFamily: "var(--font-silkscreen)" }}>
          Alice
        </text>
      </g>
    </svg>
  );
}
