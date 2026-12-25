import Link from "next/link";

import { GITHUB_URL } from "./constants";
import { PixelDither, PixelWordmark } from "./pixel";

const LINKS = [
  { href: "/rooms", label: "Start drawing" },
  { href: "/signin", label: "Sign in" },
  { href: "/signup", label: "Create account" },
  { href: "/docs", label: "Docs" },
  { href: GITHUB_URL, label: "GitHub", external: true },
];

export function Footer() {
  return (
    <footer className="bg-sky text-night">
      <PixelDither from="#EAF7FF" to="#5CC8FF" seed={21} />
      <div className="mx-auto max-w-6xl px-5 pt-14 sm:px-8 sm:pt-20">
        <nav className="flex flex-wrap gap-x-7 gap-y-3 font-semibold">
          {LINKS.map((link) =>
            link.external ? (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm underline decoration-2 underline-offset-4 hover:decoration-white">
                {link.label}
              </a>
            ) : (
              <Link
                key={link.label}
                href={link.href}
                className="rounded-sm underline decoration-2 underline-offset-4 hover:decoration-white">
                {link.label}
              </Link>
            )
          )}
        </nav>
        <p className="mt-5 text-sm text-[#0A2740]">
          Built with Next.js, WebSockets, Postgres and GSAP. The code is on GitHub.
        </p>
      </div>
      <div className="mt-14 px-3 pb-4 sm:mt-20 sm:px-5">
        <PixelWordmark text="CollabDraw" />
      </div>
    </footer>
  );
}
