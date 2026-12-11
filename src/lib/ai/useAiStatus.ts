"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiStatus } from "@/types/ai";

/** Polls nothing: checks once on mount and whenever refresh() is called. */
export function useAiStatus() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/ai/status", { cache: "no-store" });
      setStatus((await res.json()) as AiStatus);
    } catch {
      setStatus(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, checking, refresh };
}
