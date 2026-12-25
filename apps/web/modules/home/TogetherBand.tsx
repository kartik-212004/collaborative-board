"use client";

import Link from "next/link";
import { useRef } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Download, Github, MessageCircle, RefreshCw, Save, Zap } from "lucide-react";

import { GITHUB_URL } from "./constants";
import { PixelDither, PixelField } from "./pixel";

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrambleTextPlugin);

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const FACTS = [
  {
    icon: Zap,
    title: "Strokes show up live",
    body: "You see a shape while it is being drawn, not after someone hits save.",
  },
  {
    icon: MessageCircle,
    title: "Chat sits in the room",
    body: "Talk about the drawing next to the drawing, not in another tab.",
  },
  {
    icon: Save,
    title: "Boards stay put",
    body: "Close the tab. The board is still there when anyone opens the code again.",
  },
  {
    icon: Download,
    title: "Export to PNG",
    body: "One click and the board is ready for a doc, a ticket or a slide.",
  },
];

function randomCode() {
  return Array.from({ length: 5 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
}

export function TogetherBand() {
  const rootRef = useRef<HTMLElement>(null);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".tb-tile", {
          y: 40,
          autoAlpha: 0,
          duration: 0.6,
          ease: "back.out(1.6)",
          stagger: 0.07,
          scrollTrigger: { trigger: ".tb-tiles", start: "top 80%", once: true },
        });
        gsap.utils.toArray<HTMLElement>(".tb-char").forEach((el, i) => {
          gsap.to(el, {
            duration: 1.2 + i * 0.12,
            scrambleText: { text: el.textContent ?? "", chars: CHARS, speed: 0.6 },
            scrollTrigger: { trigger: ".tb-tiles", start: "top 80%", once: true },
          });
        });

        gsap.to(".tb-cursor-a", { x: 70, y: -26, duration: 3.2, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".tb-cursor-b", { x: -60, y: 34, duration: 3.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
      });
    },
    { scope: rootRef }
  );

  const shuffle = contextSafe(() => {
    const next = randomCode();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.utils.toArray<HTMLElement>(".tb-char").forEach((el, i) => {
      if (reduce) {
        el.textContent = next[i] ?? "";
        return;
      }
      gsap.to(el, {
        duration: 0.5 + i * 0.1,
        scrambleText: { text: next[i] ?? "", chars: CHARS, speed: 0.8 },
        overwrite: true,
      });
      gsap.fromTo(
        el.parentElement,
        { y: 0 },
        { y: -10, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out", delay: i * 0.05 }
      );
    });
  });

  return (
    <section ref={rootRef} className="relative bg-sky text-night">
      <PixelDither from="#EAF7FF" to="#5CC8FF" seed={9} />

      <div className="relative overflow-hidden">
        <PixelField />

        <div className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="font-display text-[clamp(3rem,9vw,8rem)] leading-[0.88] font-extrabold tracking-[-0.04em]">
            Five letters.
            <br />
            One board.
          </h2>

          <div className="relative mt-12 flex flex-wrap items-end gap-6 sm:mt-16">
            <div className="tb-tiles flex gap-2 sm:gap-3" aria-label="Example room code">
              {"K7Q2M".split("").map((c, i) => (
                <span
                  key={i}
                  className="tb-tile flex h-20 w-16 items-center justify-center rounded-md bg-night shadow-[0_8px_0_#1E88D6] sm:h-32 sm:w-24">
                  <span className="tb-char font-pixel text-4xl text-sky sm:text-6xl">{c}</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={shuffle}
              className="inline-flex items-center gap-2 rounded-md border-2 border-night px-4 py-2 text-sm font-semibold text-night transition-colors hover:bg-night hover:text-white">
              <RefreshCw className="h-4 w-4" />
              Roll a new code
            </button>

            <svg
              className="tb-cursor-a pointer-events-none absolute -top-6 right-[22%] hidden h-12 w-24 md:block"
              viewBox="0 0 90 44"
              aria-hidden="true">
              <path
                d="M0 0 L0 20 L5.5 15 L9.5 23.5 L13 22 L9 13.5 L16 13.5 Z"
                fill="#FFD23F"
                stroke="#0A1626"
                strokeWidth="1.5"
              />
              <rect x="14" y="22" width="36" height="18" rx="3" fill="#FFD23F" />
              <text
                x="21"
                y="35"
                fontSize="11"
                fill="#0A1626"
                style={{ fontFamily: "var(--font-silkscreen)" }}>
                Bob
              </text>
            </svg>
            <svg
              className="tb-cursor-b pointer-events-none absolute right-[6%] -bottom-10 hidden h-12 w-24 md:block"
              viewBox="0 0 90 44"
              aria-hidden="true">
              <path
                d="M0 0 L0 20 L5.5 15 L9.5 23.5 L13 22 L9 13.5 L16 13.5 Z"
                fill="#3DDC97"
                stroke="#0A1626"
                strokeWidth="1.5"
              />
              <rect x="14" y="22" width="50" height="18" rx="3" fill="#3DDC97" />
              <text
                x="21"
                y="35"
                fontSize="11"
                fill="#0A1626"
                style={{ fontFamily: "var(--font-silkscreen)" }}>
                Alice
              </text>
            </svg>
          </div>

          <p className="mt-10 max-w-xl text-lg leading-relaxed text-[#0A2740]">
            A room code is all anyone needs to join. No invites to accept, no workspace to set up, no seats to
            pay for.
          </p>

          <ul className="mt-14 grid gap-x-8 gap-y-8 border-t-2 border-night/80 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {FACTS.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon className="h-5 w-5" />
                <p className="mt-3 font-display text-lg font-bold">{title}</p>
                <p className="mt-1 leading-relaxed text-[#0A2740]">{body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-14 flex flex-wrap gap-3">
            <Link
              href="/rooms"
              className="inline-flex h-12 items-center rounded-md bg-night px-6 font-semibold text-white transition-colors hover:bg-sky-deep">
              Start drawing
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-md border-2 border-night px-5 font-semibold text-night transition-colors hover:bg-night hover:text-white">
              <Github className="h-4 w-4" />
              Read the code
            </a>
          </div>
        </div>
      </div>

      <PixelDither from="#5CC8FF" to="#0A1626" seed={13} />
    </section>
  );
}
