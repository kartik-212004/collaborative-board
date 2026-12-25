"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Eye, EyeOff, LoaderCircle } from "lucide-react";

import { useAuth } from "@/hooks/use-auth";

import { PixelMark } from "@/modules/home/Navbar";
import { PixelField } from "@/modules/home/pixel";

type Mode = "signin" | "signup";

const SKY_TONES = ["rgba(92,200,255,0.3)", "rgba(92,200,255,0.17)", "rgba(92,200,255,0.08)"];

const COPY: Record<
  Mode,
  { title: string; lead: string; submit: string; busy: string; switchText: string; switchLabel: string }
> = {
  signin: {
    title: "Back to the board.",
    lead: "Sign in to open your rooms and pick up where everyone left off.",
    submit: "Sign in",
    busy: "Signing in",
    switchText: "New here?",
    switchLabel: "Create an account",
  },
  signup: {
    title: "Grab a pen.",
    lead: "One account, then any room code gets you drawing with the people on the other end.",
    submit: "Create account",
    busy: "Creating account",
    switchText: "Already have an account?",
    switchLabel: "Sign in",
  },
};

/** Only same-origin paths are allowed as a post-auth destination. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/rooms";
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-night">
        {label}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "border-line text-night placeholder:text-[#9DB6C9] focus:border-sky-deep focus:ring-sky/25 h-11 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none transition-[border-color,box-shadow] focus:ring-4 disabled:opacity-60";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();
  const [next, setNext] = useState("/rooms");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = COPY[mode];

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query string is only readable after hydration
    setNext(safeNext(new URLSearchParams(window.location.search).get("next")));
  }, []);

  useEffect(() => {
    if (!authLoading && isAuthenticated) router.replace(next);
  }, [authLoading, isAuthenticated, next, router]);

  const update = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    if (error) setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = mode === "signup" ? form : { email: form.email, password: form.password };
      const res = await fetch(`/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(
          res.status === 401
            ? "That email and password don't match an account."
            : res.status >= 500
              ? "The server couldn't finish that. Try again in a moment."
              : (json?.message ?? "Check your details and try again.")
        );
        return;
      }
      const { token, id, name, email, photo } = json.data;
      login(token, { id, name, email, photo: photo ?? undefined });
      router.replace(next);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const switchHref = `${mode === "signin" ? "/signup" : "/signin"}${next !== "/rooms" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <main className="relative min-h-screen overflow-hidden bg-cloud text-night">
      <div className="absolute inset-x-0 top-0 h-[560px]" aria-hidden="true">
        <PixelField tones={SKY_TONES} cell={14} />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-cloud" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 sm:px-8">
        <header className="flex h-16 items-center">
          <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
            <PixelMark />
            CollabDraw
          </Link>
        </header>

        <div className="grid flex-1 grid-cols-12 items-center gap-x-6 gap-y-10 pt-6 pb-16 lg:pb-24">
          <div className="col-span-12 lg:col-span-6">
            <h1 className="font-display text-[clamp(2.75rem,6.5vw,5.5rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">
              {copy.title}
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-ink">{copy.lead}</p>
          </div>

          <div className="col-span-12 sm:col-span-10 sm:col-start-2 lg:col-span-5 lg:col-start-8">
            <form
              onSubmit={submit}
              noValidate
              className="rounded-2xl border border-line bg-white/80 p-6 shadow-[0_24px_60px_-32px_rgba(30,136,214,0.55)] backdrop-blur sm:p-8">
              <div className="space-y-4">
                {mode === "signup" && (
                  <Field id="name" label="Name">
                    <input
                      id="name"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={form.name}
                      onChange={update}
                      disabled={busy}
                      placeholder="What should others see?"
                      className={inputClass}
                    />
                  </Field>
                )}
                <Field id="email" label="Email">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={update}
                    disabled={busy}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </Field>
                <Field id="password" label="Password">
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      required
                      minLength={mode === "signup" ? 6 : undefined}
                      value={form.password}
                      onChange={update}
                      disabled={busy}
                      placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                      className={`${inputClass} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-ink transition-colors outline-none hover:text-night focus-visible:ring-2 focus-visible:ring-sky/40">
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </Field>
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-lg bg-[#FFF1F0] px-3 py-2 text-sm text-[#C2352B]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-night text-[15px] font-semibold text-white transition-colors outline-none hover:bg-sky-deep focus-visible:ring-4 focus-visible:ring-sky/40 disabled:cursor-wait disabled:opacity-80">
                {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                {busy ? copy.busy : copy.submit}
              </button>

              <p className="mt-5 text-center text-sm text-muted-ink">
                {copy.switchText}{" "}
                <Link
                  href={switchHref}
                  className="font-semibold text-night underline decoration-[#B4CCDD] underline-offset-4 hover:text-sky-deep">
                  {copy.switchLabel}
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
