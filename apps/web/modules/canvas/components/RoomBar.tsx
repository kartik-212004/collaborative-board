"use client";

import { memo, useState } from "react";

import { Popover } from "@base-ui/react/popover";
import { Check, Copy, MessageSquare, Users } from "lucide-react";

import { type ConnectedUser, userColor } from "../types";
import { Hint, IconButton } from "./primitives";

interface RoomBarProps {
  roomId: string;
  users: ConnectedUser[];
  selfId: string | null;
  chatOpen: boolean;
  unread: number;
  onToggleChat: () => void;
}

const MAX_FACES = 4;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

function Face({ user, self }: { user: ConnectedUser; self: boolean }) {
  const color = userColor(user.id);
  return (
    <Hint label={self ? `${user.name} (you)` : user.isDrawing ? `${user.name} is drawing` : user.name}>
      <div
        className="relative flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold ring-2 ring-board"
        style={{ background: color, color: "#0F1012" }}>
        {user.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photo} alt="" className="h-full w-full rounded-full object-cover" />
        ) : (
          initials(user.name)
        )}
        {user.isDrawing && (
          <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-board bg-[#51CF66]" />
        )}
      </div>
    </Hint>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-board-mute">{label}</p>
      <div className="flex items-center gap-2 rounded-lg border border-board-line bg-board py-1 pr-1 pl-3">
        <span className="flex-1 truncate text-sm text-board-ink">{value}</span>
        <IconButton size="sm" aria-label={`Copy ${label.toLowerCase()}`} onClick={copy}>
          {copied ? <Check className="text-[#51CF66]" /> : <Copy />}
        </IconButton>
      </div>
    </div>
  );
}

export const RoomBar = memo(function RoomBar({
  roomId,
  users,
  selfId,
  chatOpen,
  unread,
  onToggleChat,
}: RoomBarProps) {
  const ordered = [...users].sort((a, b) => Number(b.id === selfId) - Number(a.id === selfId));
  const faces = ordered.slice(0, MAX_FACES);
  const extra = ordered.length - faces.length;
  const link =
    typeof window === "undefined" ? `/rooms/${roomId}` : `${window.location.origin}/rooms/${roomId}`;

  return (
    <div className="flex items-center gap-2">
      <div className="hidden -space-x-2 sm:flex" aria-label={`${users.length} people in this room`}>
        {faces.map((user) => (
          <Face key={user.id} user={user} self={user.id === selfId} />
        ))}
        {extra > 0 && (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-board-raised text-[11px] font-semibold text-board-ink ring-2 ring-board">
            +{extra}
          </div>
        )}
      </div>

      <Popover.Root>
        <Popover.Trigger className="flex h-10 items-center gap-2 rounded-xl bg-sky px-4 text-sm font-semibold text-night transition-colors hover:bg-[#7dd4ff]">
          <Users className="size-4" aria-hidden="true" />
          Share
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
            <Popover.Popup className="island w-80 space-y-4 p-4 transition-[opacity,translate] duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0">
              <div>
                <Popover.Title className="font-display text-base font-semibold text-board-ink">
                  Invite people
                </Popover.Title>
                <Popover.Description className="mt-1 text-sm text-board-mute">
                  Anyone signed in with the code or link can draw here with you.
                </Popover.Description>
              </div>
              <div className="flex justify-between gap-1.5" aria-label={`Room code ${roomId}`}>
                {roomId.split("").map((char, i) => (
                  <span
                    key={i}
                    className="flex h-14 flex-1 items-center justify-center rounded-lg border border-board-line bg-board font-pixel text-2xl text-sky">
                    {char}
                  </span>
                ))}
              </div>
              <CopyRow label="Invite link" value={link} />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      <Hint label={chatOpen ? "Close chat" : "Open chat"}>
        <IconButton
          aria-label={chatOpen ? "Close chat" : "Open chat"}
          active={chatOpen}
          onClick={onToggleChat}
          className={chatOpen ? "h-10 w-10 rounded-xl" : "island h-10 w-10"}>
          <MessageSquare />
          {unread > 0 && !chatOpen && (
            <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sky px-1 text-[10px] font-bold text-night">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </IconButton>
      </Hint>
    </div>
  );
});
