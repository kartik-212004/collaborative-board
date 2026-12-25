"use client";

import { forwardRef } from "react";

import { Tooltip } from "@base-ui/react/tooltip";

import { cn } from "@/lib/utils";

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded border border-board-line bg-board-raised px-1 font-sans text-[11px] font-medium text-board-mute",
        className
      )}>
      {children}
    </kbd>
  );
}

/** Dark tooltip with an optional shortcut, shown after a short delay. */
export function Hint({
  label,
  shortcut,
  side = "bottom",
  children,
}: {
  label: string;
  shortcut?: string;
  side?: "top" | "bottom" | "left" | "right";
  children: React.ReactElement<Record<string, unknown>>;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={8} className="z-50">
          <Tooltip.Popup className="flex items-center gap-2 rounded-lg border border-board-line bg-board-raised px-2 py-1 text-xs text-board-ink shadow-lg transition-opacity duration-100 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            {label}
            {shortcut && <Kbd>{shortcut}</Kbd>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export const HintProvider = Tooltip.Provider;

type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  size?: "sm" | "md";
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { active, size = "md", className, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={active}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-lg transition-colors duration-100 disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-[18px]",
        size === "md" ? "h-9 w-9" : "h-8 w-8",
        active ? "bg-sky text-night" : "text-board-ink hover:bg-board-hover active:bg-board-line",
        className
      )}
      {...props}
    />
  );
});
