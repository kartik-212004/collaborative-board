"use client";

import { memo, useEffect, useRef, useState } from "react";

import { SendHorizontal, X } from "lucide-react";

import { type ChatMessage, userColor } from "../types";
import { IconButton } from "./primitives";

interface ChatPanelProps {
  messages: ChatMessage[];
  selfId: string | null;
  onSend: (message: string) => void;
  onClose: () => void;
}

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export const ChatPanel = memo(function ChatPanel({ messages, selfId, onSend, onClose }: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = draft.trim();
    if (!message) return;
    onSend(message);
    setDraft("");
  };

  return (
    <section
      aria-label="Room chat"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="island flex h-full w-full flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-board-line py-2 pr-2 pl-4">
        <h2 className="font-display text-sm font-semibold text-board-ink">Chat</h2>
        <IconButton size="sm" aria-label="Close chat" onClick={onClose}>
          <X />
        </IconButton>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
        {messages.length === 0 ? (
          <p className="pt-8 text-center text-sm text-board-mute">
            Messages stay with the room while people are in it.
          </p>
        ) : (
          messages.map((m, i) => {
            const own = m.userId === selfId;
            const grouped =
              messages[i - 1]?.userId === m.userId && m.timestamp - messages[i - 1]!.timestamp < 120_000;
            return (
              <div key={m.id} className={grouped ? "-mt-2" : undefined}>
                {!grouped && (
                  <div className="mb-1 flex items-baseline gap-2">
                    <span className="text-xs font-semibold" style={{ color: userColor(m.userId) }}>
                      {own ? "You" : m.userName}
                    </span>
                    <span className="text-[11px] text-board-mute">{time.format(m.timestamp)}</span>
                  </div>
                )}
                <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-board-ink">
                  {m.message}
                </p>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={submit} className="flex items-center gap-1 border-t border-board-line p-2">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={2000}
          placeholder="Message the room"
          aria-label="Message"
          className="h-9 flex-1 rounded-lg bg-transparent px-2 text-sm text-board-ink outline-none placeholder:text-board-mute focus:bg-board"
        />
        <IconButton size="sm" type="submit" aria-label="Send" disabled={!draft.trim()} className="text-sky">
          <SendHorizontal />
        </IconButton>
      </form>
    </section>
  );
});
