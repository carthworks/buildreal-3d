"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type MenuItem =
  | { type: "divider" }
  | { type: "label"; label: string }
  | {
      type?: "item";
      label: string;
      icon?: React.ElementType;
      onSelect: () => void;
      shortcut?: string;
      hint?: string;
      checked?: boolean;
      danger?: boolean;
      disabled?: boolean;
    };

interface DropdownMenuProps {
  /** Contents of the trigger button. */
  trigger: React.ReactNode;
  items: MenuItem[];
  title?: string;
  align?: "left" | "right";
  className?: string;
  menuClassName?: string;
  showChevron?: boolean;
  /** Extra classes for the chevron, e.g. to hide it on small screens. */
  chevronClassName?: string;
  ariaLabel?: string;
}

/** Small dropdown menu: closes on outside click, Esc or selection; arrow keys move between items. */
export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  trigger,
  items,
  title,
  align = "left",
  className,
  menuClassName,
  showChevron = true,
  chevronClassName,
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // Focus the first item so keyboard users can move with the arrows.
    requestAnimationFrame(() => menuRef.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus());
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? (i + 1) % buttons.length : (i - 1 + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 cursor-pointer",
          open && "bg-zinc-800",
          className
        )}
      >
        {trigger}
        {showChevron && <ChevronDown className={cn("h-3 w-3 shrink-0 text-zinc-500 transition-transform", open && "rotate-180", chevronClassName)} />}
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={onMenuKey}
          className={cn(
            "absolute top-full z-50 mt-1.5 min-w-[220px] overflow-hidden rounded-lg border border-zinc-700/80 bg-zinc-950 p-1 shadow-2xl",
            align === "right" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {items.map((item, i) => {
            if (item.type === "divider") return <div key={i} className="my-1 h-px bg-zinc-800" role="separator" />;
            if (item.type === "label")
              return (
                <div key={i} className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {item.label}
                </div>
              );
            const Icon = item.icon;
            return (
              <button
                key={i}
                type="button"
                role={item.checked !== undefined ? "menuitemradio" : "menuitem"}
                aria-checked={item.checked}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs outline-none transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
                  item.danger ? "text-red-300 hover:bg-red-500/10 focus:bg-red-500/10" : "text-zinc-200 hover:bg-zinc-800 focus:bg-zinc-800"
                )}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {item.checked ? (
                    <Check className="h-3.5 w-3.5 text-amber-400" />
                  ) : Icon ? (
                    <Icon className={cn("h-3.5 w-3.5", item.danger ? "text-red-300" : "text-zinc-400")} />
                  ) : null}
                </span>
                <span className="flex-1">
                  <span className="block">{item.label}</span>
                  {item.hint && <span className="block text-[10.5px] text-zinc-500">{item.hint}</span>}
                </span>
                {item.shortcut && <span className="font-mono text-[10px] text-zinc-500">{item.shortcut}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
