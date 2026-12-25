"use client";

import Link from "next/link";

import { Dialog } from "@base-ui/react/dialog";
import { WifiOff, X } from "lucide-react";

import { PixelMark } from "@/modules/home/Navbar";

import { IconButton, Kbd } from "./primitives";

/**
 * Hand-drawn arrow from below the toolbar up to the Select button. Rendered inside the toolbar's
 * wrapper: the Select button's centre is 60px from the toolbar's left edge (4px padding + 36px
 * Hand button + 2px gap + half of 36px), and the arrow tip sits at x=118 of the 150px-wide SVG.
 */
export function ToolHint() {
  return (
    <div
      className="pointer-events-none absolute top-full left-[-58px] mt-1.5 hidden w-[150px] text-board-mute select-none sm:block"
      aria-hidden="true">
      <svg
        className="h-[72px] w-[150px]"
        viewBox="0 0 150 72"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M118 4c3 14 2 27-6 38-8 11-18 18-28 21" />
        <path d="M110 12.5 118 3.5l6.5 10.5" />
      </svg>
      <span className="absolute top-[53px] left-0 font-pixel text-[10px]">Pick a tool</span>
    </div>
  );
}

/** Shown on an empty board: lists the three gestures people look for first. */
export function WelcomeHint({ roomId }: { roomId: string }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
      aria-hidden="true">
      <div className="flex flex-col items-center text-center">
        <PixelMark className="h-12 w-10 text-board-ink" ink="currentColor" />
        <p className="mt-5 font-display text-2xl font-semibold tracking-tight text-board-ink">
          Room <span className="font-pixel text-sky-deep">{roomId}</span> is empty
        </p>
        <p className="mt-2 max-w-sm text-sm text-board-mute">
          Everything you draw here shows up live for everyone in the room.
        </p>
        <dl className="mt-6 grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-2 text-left text-sm text-board-mute">
          <dt className="flex justify-end gap-1">
            <Kbd>Space</Kbd>
            <span>+ drag</span>
          </dt>
          <dd>Move around</dd>
          <dt className="flex justify-end gap-1">
            <Kbd>Ctrl</Kbd>
            <span>+ scroll</span>
          </dt>
          <dd>Zoom</dd>
          <dt className="flex justify-end">
            <Kbd>?</Kbd>
          </dt>
          <dd>All shortcuts</dd>
        </dl>
      </div>
    </div>
  );
}

const SHORTCUTS: { group: string; items: [string, string[]][] }[] = [
  {
    group: "Tools",
    items: [
      ["Hand", ["H"]],
      ["Select", ["V", "1"]],
      ["Rectangle", ["R", "2"]],
      ["Diamond", ["D", "3"]],
      ["Ellipse", ["O", "4"]],
      ["Arrow", ["A", "5"]],
      ["Line", ["L", "6"]],
      ["Draw", ["P", "7"]],
      ["Text", ["T", "8"]],
      ["Eraser", ["E", "0"]],
    ],
  },
  {
    group: "Editing",
    items: [
      ["Undo", ["Ctrl", "Z"]],
      ["Redo", ["Ctrl", "Shift", "Z"]],
      ["Select all", ["Ctrl", "A"]],
      ["Duplicate", ["Ctrl", "D"]],
      ["Delete", ["Del"]],
      ["Nudge", ["Arrows"]],
      ["Edit text or label", ["Double-click"]],
      ["Keep proportions", ["Shift", "drag"]],
      ["Duplicate while moving", ["Alt", "drag"]],
    ],
  },
  {
    group: "View",
    items: [
      ["Pan", ["Space", "drag"]],
      ["Zoom", ["Ctrl", "scroll"]],
      ["Zoom in", ["Ctrl", "+"]],
      ["Zoom out", ["Ctrl", "-"]],
      ["Reset zoom", ["Ctrl", "0"]],
      ["Fit everything", ["Shift", "1"]],
    ],
  },
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="island fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[min(46rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6 transition-[opacity,scale] duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0">
          <div className="mb-5 flex items-center justify-between">
            <Dialog.Title className="font-display text-lg font-semibold text-board-ink">
              Keyboard shortcuts
            </Dialog.Title>
            <Dialog.Close render={<IconButton size="sm" aria-label="Close" />}>
              <X />
            </Dialog.Close>
          </div>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {SHORTCUTS.map(({ group, items }) => (
              <section key={group} className={group === "Editing" ? "sm:row-span-2" : undefined}>
                <h3 className="mb-2 text-xs text-board-mute">{group}</h3>
                <ul className="divide-y divide-board-line">
                  {items.map(([label, keys]) => (
                    <li
                      key={label}
                      className="flex items-center justify-between py-1.5 text-sm text-board-ink">
                      {label}
                      <span className="flex gap-1">
                        {keys.map((key) => (
                          <Kbd key={key}>{key}</Kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ReconnectingBanner() {
  return (
    <div role="status" className="island flex items-center gap-2 px-3 py-1.5 text-xs text-board-ink">
      <WifiOff className="size-3.5 text-[#F08C00]" aria-hidden="true" />
      Reconnecting. Your edits will sync when the connection is back.
    </div>
  );
}

export function BoardMessage({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: { href: string; label: string };
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-board p-6">
      <div className="max-w-sm text-center">
        <PixelMark className="mx-auto h-12 w-10 text-board-ink" ink="currentColor" />
        <h1 className="mt-6 font-display text-2xl font-semibold tracking-tight text-board-ink">{title}</h1>
        <p className="mt-2 text-sm text-board-mute">{body}</p>
        <Link
          href={action.href}
          className="mt-6 inline-flex h-10 items-center rounded-xl bg-sky px-5 text-sm font-semibold text-night transition-colors hover:bg-[#7dd4ff]">
          {action.label}
        </Link>
      </div>
    </main>
  );
}
