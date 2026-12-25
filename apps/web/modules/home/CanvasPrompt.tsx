"use client";

import Link from "next/link";
import { useState } from "react";

import { Download, MessageCircle, Users, Zap } from "lucide-react";

const ITEMS = [
  { id: "live", label: "Live strokes", icon: Zap },
  { id: "chat", label: "Room chat", icon: MessageCircle },
  { id: "share", label: "Share code", icon: Users },
  { id: "export", label: "Export PNG", icon: Download },
] as const;

export function CanvasPrompt() {
  const [active, setActive] = useState<(typeof ITEMS)[number]["id"]>("live");

  return (
    <aside className="flex w-full shrink-0 flex-col rounded-[22px] bg-night p-4 text-white shadow-[4px_4px_0_#1E88D6] lg:w-[212px]">
      <p className="font-display text-[1.35rem] leading-[1.05] font-semibold tracking-[-0.03em]">
        Inside a
        <br />
        room
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={`flex h-12 items-center gap-2.5 rounded-xl px-3.5 text-left text-[15px] font-semibold transition-colors ${
                selected ? "bg-sky text-night" : "bg-white/6 text-white hover:bg-white/10"
              }`}>
              <Icon className="h-4 w-4 shrink-0" strokeWidth={selected ? 2.25 : 1.75} />
              {label}
            </button>
          );
        })}
      </div>

      <Link
        href="/rooms"
        className="mt-5 text-sm font-medium text-sky transition-colors hover:text-white lg:mt-auto lg:pt-6">
        Open a board
      </Link>
    </aside>
  );
}
