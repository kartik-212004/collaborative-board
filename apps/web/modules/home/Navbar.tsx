"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Github, LogOut } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/menu";

import { useAuth } from "@/hooks/use-auth";

import { GITHUB_URL } from "./constants";

const PIXEL_MARK = ["1....", "11...", "121..", "1221.", "11.1.", "...11"];

/** A pixel-art pointer, the brand mark. */
export function PixelMark({ className = "h-6 w-5", ink = "#0A1626" }: { className?: string; ink?: string }) {
  return (
    <svg viewBox="0 0 5 6" className={className} shapeRendering="crispEdges" aria-hidden="true">
      {PIXEL_MARK.flatMap((row, y) =>
        row
          .split("")
          .map((v, x) =>
            v === "." ? null : (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={v === "1" ? ink : "#5CC8FF"} />
            )
          )
      )}
    </svg>
  );
}

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#tools", label: "Tools" },
  { href: "/#faq", label: "FAQ" },
];

/** Pixel "key" button: a hard sky shadow that the button presses into on hover and click. */
function NavCta({ children }: { children: string }) {
  return (
    <Link
      href="/rooms"
      className="group relative inline-flex h-9 items-center gap-2.5 rounded-md bg-night pr-3 pl-4 text-sm font-semibold text-white shadow-[3px_3px_0_#1E88D6] transition-[transform,box-shadow] duration-150 ease-out outline-none hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_#1E88D6] focus-visible:ring-2 focus-visible:ring-sky focus-visible:ring-offset-2 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none">
      {children}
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
    </Link>
  );
}

export function Navbar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const update = () => {
      if (headerRef.current) headerRef.current.dataset.scrolled = String(window.scrollY > 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const handleLogout = () => {
    logout();
    window.location.href = "/";
  };

  return (
    <header
      ref={headerRef}
      data-scrolled="false"
      className="sticky top-0 z-50 w-full border-b border-transparent transition-colors duration-300 data-[scrolled=true]:border-line data-[scrolled=true]:bg-cloud/85 data-[scrolled=true]:backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="group flex items-center gap-2.5 justify-self-start rounded-sm">
          <PixelMark className="h-6 w-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:rotate-[-6deg]" />
          <span className="font-display text-lg font-bold tracking-tight text-night">CollabDraw</span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-line bg-white/70 p-1 text-[15px] md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-4 py-1.5 text-muted-ink transition-colors hover:bg-white hover:text-night">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 justify-self-end">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="CollabDraw on GitHub"
            className="hidden h-9 w-9 items-center justify-center rounded-md text-muted-ink transition-colors hover:bg-white hover:text-night sm:inline-flex">
            <Github className="h-[18px] w-[18px]" />
          </a>

          {isLoading ? (
            <div className="h-9 w-28 animate-pulse rounded-md bg-line" />
          ) : isAuthenticated ? (
            <>
              <NavCta>Open a board</NavCta>
              <DropdownMenu>
                <DropdownMenuTrigger className="ml-1 rounded-full">
                  <Avatar className="h-9 w-9 cursor-pointer ring-2 ring-line transition-all hover:ring-sky">
                    {user?.photo ? (
                      <AvatarImage src={user.photo} alt={user?.name ?? "Your avatar"} />
                    ) : (
                      <AvatarFallback className="bg-sky text-sm font-semibold text-night">
                        {user?.name?.charAt(0).toUpperCase() || "U"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link
                href="/signin"
                className="hidden h-9 items-center rounded-md px-3 text-sm text-muted-ink transition-colors hover:bg-white hover:text-night sm:inline-flex">
                Sign in
              </Link>
              <NavCta>Start drawing</NavCta>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
