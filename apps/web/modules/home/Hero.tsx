"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { PaperPlane } from "./PaperPlane";
import { ProductReplay } from "./ProductReplay";
import { PixelField, PixelInk } from "./pixel";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const SKY_TONES = ["rgba(92,200,255,0.3)", "rgba(92,200,255,0.17)", "rgba(92,200,255,0.08)"];

function Word({ children }: { children: ReactNode }) {
  return (
    <span className="-mb-[0.1em] inline-block overflow-hidden pb-[0.1em] align-bottom">
      <span className="hero-word inline-block">{children}</span>
    </span>
  );
}

/** Types itself out once `start` flips, with a pixel caret that keeps blinking afterwards. */
function TypedWord({ text, start }: { text: string; start: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!start) return;
    let typed = 0;
    const timer = setInterval(() => {
      typed += 1;
      setCount(typed);
      if (typed >= text.length) clearInterval(timer);
    }, 120);
    return () => clearInterval(timer);
  }, [start, text]);

  return (
    <span className="relative inline-block" aria-label={text}>
      <span aria-hidden="true">{text.slice(0, count)}</span>
      <span className="relative" aria-hidden="true">
        {start && (
          <span className="animate-caret absolute bottom-[0.12em] left-[0.04em] h-[0.72em] w-[0.14em] bg-sky" />
        )}
      </span>
      <span className="invisible" aria-hidden="true">
        {text.slice(count)}
      </span>
    </span>
  );
}

export function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const router = useRouter();
  const [code, setCode] = useState("");
  const [painted, setPainted] = useState(false);

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    router.push(clean.length === 5 ? `/rooms?code=${clean}` : "/rooms");
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ delay: 0.15 });
        tl.from(".hero-word", { yPercent: 115, duration: 0.95, ease: "expo.out", stagger: 0.08 }).from(
          ".hero-fade",
          { autoAlpha: 0, y: 18, duration: 0.7, ease: "power3.out", stagger: 0.08 },
          0.45
        );

        gsap.from(".hero-board", {
          y: 48,
          autoAlpha: 0,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: ".hero-board", start: "top 92%", once: true },
        });
      });
    },
    { scope: rootRef }
  );

  return (
    <section ref={rootRef} className="relative -mt-16 overflow-hidden bg-cloud pt-16 text-night">
      <div
        className="absolute inset-x-0 top-0 h-[720px]"
        style={{ maskImage: "linear-gradient(to bottom, black 20%, transparent 95%)" }}>
        <PixelField tones={SKY_TONES} cell={14} />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-24 sm:pb-28">
        <PaperPlane />
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <h1 className="col-span-12 font-display text-[clamp(3.2rem,8.6vw,7.6rem)] leading-[0.92] font-extrabold tracking-[-0.04em] lg:col-span-8">
            <Word>Sketch</Word> <Word>it</Word>{" "}
            <PixelInk
              text="together,"
              delay={700}
              duration={1500}
              cursor={{ name: "Bob", color: "#FFD23F" }}
              onDone={() => setPainted(true)}
            />{" "}
            <TypedWord text="live." start={painted} />
          </h1>

          <div className="col-span-12 flex flex-col justify-end gap-7 lg:col-span-4">
            <p className="hero-fade max-w-md text-lg leading-relaxed text-muted-ink">
              Open a board, send your team a five-letter code, and everyone draws on the same canvas at the
              same time. Shapes, arrows, notes and chat, right in the browser.
            </p>

            <form onSubmit={handleJoin} className="hero-fade flex max-w-md flex-col gap-2.5">
              <label htmlFor="hero-code" className="text-sm text-muted-ink">
                Got a code from your team?
              </label>
              <div className="flex items-center rounded-xl border border-line bg-white p-1.5 shadow-[0_10px_30px_-18px_rgba(30,136,214,0.6)] transition-colors focus-within:border-sky-deep">
                <input
                  id="hero-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())}
                  maxLength={5}
                  placeholder="K7Q2M"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-0 flex-1 bg-transparent px-3 font-pixel text-lg tracking-[0.3em] text-night placeholder:text-[#B4CCDD] focus:outline-none"
                />
                <button
                  type="submit"
                  className="group mr-[3px] mb-[3px] inline-flex h-10 shrink-0 items-center gap-2.5 rounded-md bg-night pr-3 pl-4 text-sm font-semibold text-white shadow-[3px_3px_0_#1E88D6] transition-[transform,box-shadow] duration-150 ease-out outline-none hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_#1E88D6] focus-visible:ring-2 focus-visible:ring-sky focus-visible:ring-offset-2 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none">
                  Join board
                  <span className="flex h-5 w-5 items-center justify-center overflow-hidden rounded-[3px] bg-sky text-night">
                    <svg
                      viewBox="0 0 7 7"
                      className="h-2.5 w-2.5 transition-transform duration-200 ease-out group-hover:translate-x-[2px]"
                      shapeRendering="crispEdges"
                      fill="currentColor"
                      aria-hidden="true">
                      <path d="M0 3h5v1H0zM3 1h1v1H3zM4 2h1v1H4zM5 3h1v1H5zM4 4h1v1H4zM3 5h1v1H3z" />
                    </svg>
                  </span>
                </button>
              </div>
              <Link
                href="/rooms"
                className="self-start text-sm text-muted-ink underline decoration-[#B4CCDD] underline-offset-4 transition-colors hover:text-sky-deep">
                Or start a new one
              </Link>
            </form>
          </div>
        </div>

        <div className="hero-fade relative mt-16 sm:mt-24">
          <div className="hero-board relative">
            <ProductReplay />
          </div>
          <p className="mt-5 text-sm text-muted-ink">
            A replay of a real room. Yours works the same way, with as many people as you invite.
          </p>
        </div>
      </div>
    </section>
  );
}
