"use client";

import { useState } from "react";

import { Plus } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "Is CollabDraw free?",
    a: "Yes. There is no paid plan, no trial and no limit on boards. The code is on GitHub if you want to see how it works.",
  },
  {
    q: "Do I need an account?",
    a: "You need a free account to create or join a room. It takes an email and a password, and it means everyone on the board shows up with their name.",
  },
  {
    q: "How do people join my board?",
    a: "Every board has a five-letter code. Copy it from the top of the room and send it however you like. Anyone signed in can paste it on the rooms page and they are in.",
  },
  {
    q: "Is my board saved?",
    a: "Yes. Shapes are saved as they are drawn, so the board is still there after everyone leaves. Open the same code tomorrow and pick up where you stopped.",
  },
  {
    q: "Can I get my drawing out?",
    a: "Use Export as PNG in the bottom corner of the room. You get an image of the whole board, ready for a doc, a ticket or a slide.",
  },
  {
    q: "What do I need to run it?",
    a: "A modern desktop browser. Nothing to install. Drawing is built for a mouse or trackpad today.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-cloud py-20 text-night sm:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-12 gap-x-6 gap-y-10 px-5 sm:px-8">
        <h2 className="col-span-12 font-display text-[clamp(2.2rem,4.5vw,3.6rem)] leading-[0.95] font-extrabold tracking-[-0.03em] lg:col-span-4">
          Questions people ask first
        </h2>

        <div className="col-span-12 border-t-2 border-night lg:col-span-8">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className="border-b border-[#B9D7EC]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:text-sky-deep">
                  <span className="font-display text-lg font-bold sm:text-xl">{item.q}</span>
                  <Plus
                    className={`h-5 w-5 shrink-0 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                  />
                </button>
                <div
                  id={`faq-panel-${idx}`}
                  role="region"
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}>
                  <p className="overflow-hidden pr-10 leading-relaxed text-[#3E5468]">
                    <span className="block pb-6">{item.a}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
