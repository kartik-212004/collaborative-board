"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowRight, LoaderCircle, Plus } from "lucide-react";

import api from "@/lib/apt";

import { useAuth } from "@/hooks/use-auth";

import { Navbar } from "@/modules/home";
import { PixelField } from "@/modules/home/pixel";

const SKY_TONES = ["rgba(92,200,255,0.3)", "rgba(92,200,255,0.17)", "rgba(92,200,255,0.08)"];
const CODE = /^[A-Z0-9]{5}$/;

function readCode() {
  if (typeof window === "undefined") return "";
  const code = new URLSearchParams(window.location.search).get("code")?.toUpperCase() ?? "";
  return CODE.test(code) ? code : "";
}

export default function RoomsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [code, setCode] = useState(readCode);
  const [pending, setPending] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/signin?next=${encodeURIComponent(`/rooms${window.location.search}`)}`);
    }
  }, [isAuthenticated, isLoading, router]);

  // The servers can be cold on free hosting; wake them while the person is still reading.
  useEffect(() => {
    fetch("/api/ping").catch(() => {});
  }, []);

  const create = async () => {
    setPending("create");
    setError("");
    try {
      const { data } = await api.post<{ room: { slug: string } }>("/room", { type: "create" });
      router.push(`/rooms/${data.room.slug}`);
    } catch {
      setError("Couldn't start a room. Try again in a moment.");
      setPending(null);
    }
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!CODE.test(code)) {
      setError("Room codes are 5 letters or numbers.");
      return;
    }
    setPending("join");
    setError("");
    try {
      await api.post("/room", { type: "join", slug: code });
      router.push(`/rooms/${code}`);
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(
        status === 404
          ? `No room uses the code ${code}. Check it with whoever sent it.`
          : "Couldn't reach the server. Try again."
      );
      setPending(null);
    }
  };

  if (isLoading || !isAuthenticated) return <main className="min-h-screen bg-cloud" />;

  return (
    <main className="relative min-h-screen overflow-hidden bg-cloud text-night">
      <div className="absolute inset-x-0 top-0 h-[560px]" aria-hidden="true">
        <PixelField tones={SKY_TONES} cell={14} />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-cloud" />
      </div>

      <div className="relative">
        <Navbar />
        <div className="mx-auto grid max-w-6xl grid-cols-12 items-center gap-x-6 gap-y-10 px-5 pt-16 pb-20 sm:px-8 lg:min-h-[calc(100vh-4rem)] lg:pt-0">
          <div className="col-span-12 lg:col-span-6">
            <h1 className="font-display text-[clamp(2.75rem,6.5vw,5.5rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">
              {user?.name ? `Hey ${user.name.split(" ")[0]}, pick a board.` : "Pick a board."}
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-ink">
              Start a fresh room and share its code, or type the code someone sent you.
            </p>
          </div>

          <div className="col-span-12 space-y-4 sm:col-span-10 sm:col-start-2 lg:col-span-5 lg:col-start-8">
            <form
              onSubmit={join}
              className="rounded-2xl border border-line bg-white/80 p-6 shadow-[0_24px_60px_-32px_rgba(30,136,214,0.55)] backdrop-blur sm:p-7">
              <label htmlFor="room-code" className="font-display text-lg font-semibold">
                Join with a code
              </label>
              <div className="mt-3 flex items-center rounded-xl border border-line bg-white p-1.5 transition-[border-color,box-shadow] focus-within:border-sky-deep focus-within:ring-4 focus-within:ring-sky/25">
                <input
                  id="room-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase());
                    if (error) setError("");
                  }}
                  maxLength={5}
                  placeholder="K7Q2M"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent px-3 font-pixel text-xl tracking-[0.3em] text-night placeholder:text-[#B4CCDD] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={pending !== null || code.length !== 5}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-night px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-deep disabled:opacity-40">
                  {pending === "join" ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-4" aria-hidden="true" />
                  )}
                  Join
                </button>
              </div>
              {error && (
                <p role="alert" className="mt-3 text-sm text-[#C2352B]">
                  {error}
                </p>
              )}
            </form>

            <button
              type="button"
              onClick={create}
              disabled={pending !== null}
              className="group flex w-full items-center gap-4 rounded-2xl border border-dashed border-line bg-white/50 p-5 text-left transition-colors hover:border-sky-deep disabled:opacity-60 sm:p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky text-night transition-transform group-hover:scale-105">
                {pending === "create" ? (
                  <LoaderCircle className="size-5 animate-spin" />
                ) : (
                  <Plus className="size-5" />
                )}
              </span>
              <span>
                <span className="block font-display text-lg font-semibold">
                  {pending === "create" ? "Starting a room" : "Start a new room"}
                </span>
                <span className="block text-sm text-muted-ink">
                  You get a code to share as soon as it opens.
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
