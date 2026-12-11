"use client";

import { useCallback, useState } from "react";

interface State<T> {
  past: T[];
  present: T | null;
  future: T[];
}

const LIMIT = 150;

/**
 * Undo/redo over immutable snapshots.
 *  commit(next)     – a discrete edit (one undo step)
 *  preview(next)    – live change during a drag, no history
 *  commitFrom(orig) – end of a drag: one undo step back to `orig`
 */
export function useUndoable<T>() {
  const [s, setS] = useState<State<T>>({ past: [], present: null, future: [] });

  const reset = useCallback((present: T | null) => setS({ past: [], present, future: [] }), []);

  const commit = useCallback(
    (next: T | ((cur: T) => T)) =>
      setS((st) => {
        if (st.present === null) return st;
        const value = typeof next === "function" ? (next as (cur: T) => T)(st.present) : next;
        if (value === st.present) return st;
        return { past: [...st.past, st.present].slice(-LIMIT), present: value, future: [] };
      }),
    []
  );

  const preview = useCallback(
    (next: T | ((cur: T) => T)) =>
      setS((st) => {
        if (st.present === null) return st;
        const value = typeof next === "function" ? (next as (cur: T) => T)(st.present) : next;
        return { ...st, present: value };
      }),
    []
  );

  const commitFrom = useCallback(
    (orig: T) =>
      setS((st) => {
        if (st.present === null || st.present === orig) return st;
        return { past: [...st.past, orig].slice(-LIMIT), present: st.present, future: [] };
      }),
    []
  );

  /** Abandon a drag: restore `orig` without touching history. */
  const revert = useCallback((orig: T) => setS((st) => ({ ...st, present: orig })), []);

  const undo = useCallback(
    () =>
      setS((st) => {
        if (st.past.length === 0 || st.present === null) return st;
        const prev = st.past[st.past.length - 1];
        return { past: st.past.slice(0, -1), present: prev, future: [st.present, ...st.future].slice(0, LIMIT) };
      }),
    []
  );

  const redo = useCallback(
    () =>
      setS((st) => {
        if (st.future.length === 0 || st.present === null) return st;
        const [next, ...rest] = st.future;
        return { past: [...st.past, st.present].slice(-LIMIT), present: next, future: rest };
      }),
    []
  );

  return {
    present: s.present,
    canUndo: s.past.length > 0,
    canRedo: s.future.length > 0,
    reset,
    commit,
    preview,
    commitFrom,
    revert,
    undo,
    redo,
  };
}
