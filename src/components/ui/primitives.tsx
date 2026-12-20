"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      "flex h-8 w-full rounded border border-[var(--site-input-border,rgba(63,63,70,0.8))] bg-[var(--site-input-bg,rgba(24,24,27,0.9))] px-2.5 py-1 text-xs text-[var(--site-input-ink,#f4f4f5)] shadow-sm transition-colors file:border-0 file:bg-transparent file:text-xs file:font-medium placeholder:text-[var(--site-input-placeholder,#71717a)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--site-accent,#f59e0b)] disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-[11px] font-medium leading-none text-[var(--site-muted,#a1a1aa)] peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export const Separator = ({ className }: { className?: string }) => (
  <div className={cn("h-px w-full bg-[var(--site-border,rgba(39,39,42,0.9))]", className)} />
);

export const Badge = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <span
    className={cn(
      "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-[var(--site-elevated,#27272a)] text-[var(--site-body,#d4d4d8)] border border-[var(--site-border,rgba(63,63,70,0.6))]",
      className
    )}
  >
    {children}
  </span>
);
