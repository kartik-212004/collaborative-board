"use client";

import { memo } from "react";

import { Menu } from "@base-ui/react/menu";
import { ArrowLeft, Download, Keyboard, Link2, Menu as MenuIcon, Moon, Sun, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

import { Kbd } from "./primitives";

interface BoardMenuProps {
  canClear: boolean;
  dark: boolean;
  onToggleTheme: () => void;
  onCopyLink: () => void;
  onExport: () => void;
  onClear: () => void;
  onShortcuts: () => void;
  onLeave: () => void;
}

function Item({
  icon: Icon,
  children,
  shortcut,
  danger,
  disabled,
  onClick,
}: {
  icon: typeof Download;
  children: React.ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Menu.Item
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-9 cursor-default items-center gap-3 rounded-lg px-2.5 text-sm outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-board-hover",
        danger ? "text-board-danger" : "text-board-ink"
      )}>
      <Icon className="size-4 opacity-80" aria-hidden="true" />
      <span className="flex-1">{children}</span>
      {shortcut && <Kbd>{shortcut}</Kbd>}
    </Menu.Item>
  );
}

export const BoardMenu = memo(function BoardMenu({
  canClear,
  dark,
  onToggleTheme,
  onCopyLink,
  onExport,
  onClear,
  onShortcuts,
  onLeave,
}: BoardMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Board menu"
        className="island flex h-10 w-10 items-center justify-center text-board-ink transition-colors hover:bg-board-hover data-[popup-open]:bg-board-hover">
        <MenuIcon className="size-[18px]" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={8} className="z-50">
          <Menu.Popup className="island w-60 origin-[var(--transform-origin)] p-1.5 transition-[opacity,translate] duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0">
            <Item icon={Link2} onClick={onCopyLink}>
              Copy invite link
            </Item>
            <Item icon={Download} onClick={onExport} disabled={!canClear}>
              Export as PNG
            </Item>
            <Item icon={Keyboard} shortcut="?" onClick={onShortcuts}>
              Keyboard shortcuts
            </Item>
            <Item icon={dark ? Sun : Moon} onClick={onToggleTheme}>
              {dark ? "Light board" : "Dark board"}
            </Item>
            <Item icon={Trash2} danger disabled={!canClear} onClick={onClear}>
              Clear board
            </Item>
            <Menu.Separator className="mx-1 my-1.5 h-px bg-board-line" />
            <Item icon={ArrowLeft} onClick={onLeave}>
              Leave room
            </Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
});
