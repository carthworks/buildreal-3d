"use client";

import React from "react";
import { AlertTriangle, RotateCcw, X } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  label?: string;
  modal?: boolean;
  onClose?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: string; message?: string };
  if (err.name === "ChunkLoadError") return true;
  const msg = typeof err.message === "string" ? err.message : "";
  return /failed to load chunk|loading chunk|dynamically imported module/i.test(msg);
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "", isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected rendering error occurred.",
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.label ?? "UI"}]`, error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "", isChunkError: false });
  };

  handleReloadPage = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const containerClass = this.props.modal
        ? "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm text-[#f4f2ec]"
        : "flex h-full w-full items-center justify-center bg-[#0f1012]/95 p-6 text-[#f4f2ec]";

      return (
        <div role="alert" className={containerClass}>
          <div className="w-full max-w-md rounded-sm border border-[#282b31] bg-[#16181c] p-6 text-center shadow-2xl">
            <div
              className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--site-accent,#f59e0b)]/40 bg-[var(--site-accent-soft,rgba(245,158,11,0.12))]"
              style={{ color: "var(--site-accent-text, #fbbf24)" }}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="font-display text-sm font-semibold text-[#f4f2ec]">
              {this.props.label
                ? `${this.props.label} encountered an issue`
                : "Something went wrong"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#c8c6be]">
              {this.state.isChunkError
                ? "This module is out of date after a rebuild or update. Reload the page to load the latest files."
                : this.state.message}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {this.state.isChunkError ? (
                <button
                  type="button"
                  onClick={this.handleReloadPage}
                  style={{
                    backgroundColor: "var(--site-accent, #f59e0b)",
                    color: "var(--site-accent-ink, #111214)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reload Page
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleReset}
                  style={{
                    backgroundColor: "var(--site-accent, #f59e0b)",
                    color: "var(--site-accent-ink, #111214)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reload View
                </button>
              )}
              {this.props.onClose && (
                <button
                  type="button"
                  onClick={() => {
                    this.handleReset();
                    this.props.onClose?.();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#3d424b] bg-[#0f1012] px-3.5 py-2 text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
