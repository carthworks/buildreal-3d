"use client";

import React from "react";
import { create } from "zustand";
import { Check, Info, Loader2, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "loading";

export interface ToastItemData {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastStore {
  toasts: ToastItemData[];
  push: (type: ToastType, message: string, duration?: number) => string;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (type, message, duration = 3200) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, type, message, duration }],
    }));
    if (type !== "loading" && duration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, duration);
    }
    return id;
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

const badgeStyles: Record<ToastType, string> = {
  success: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  error: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  info: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  loading: "bg-amber-500/15 text-amber-400 border-amber-500/30",
};

function ToastIcon({ type }: { type: ToastType }) {
  if (type === "success") return <Check className="h-3.5 w-3.5" />;
  if (type === "error") return <X className="h-3.5 w-3.5" />;
  if (type === "loading") return <Loader2 className="h-3.5 w-3.5 animate-spin" />;
  return <Info className="h-3.5 w-3.5" />;
}

export const ToastContainer: React.FC = () => {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-12 right-4 z-[60] flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/92 px-3.5 py-2.5 text-zinc-100 shadow-2xl shadow-black/40 backdrop-blur-md transition-all duration-200"
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${badgeStyles[toast.type]}`}
          >
            <ToastIcon type={toast.type} />
          </span>
          <p className="pr-1 text-xs font-medium leading-snug text-zinc-100">
            {toast.message}
          </p>
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="ml-auto rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 active:scale-95"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
