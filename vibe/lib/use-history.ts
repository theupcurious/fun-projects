"use client";

import { useCallback, useEffect, useReducer } from "react";

interface UseHistoryReturn<T> {
  state: T;
  set: (value: T | ((prev: T) => T)) => void;
  /** Replace the present without recording history (restoring saved work). */
  reset: (value: T) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const MAX_HISTORY = 30;

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

type Action<T> =
  | { type: "set"; value: T | ((prev: T) => T) }
  | { type: "reset"; value: T }
  | { type: "undo" }
  | { type: "redo" };

// A pure reducer: no setState calls nested inside updaters, so React StrictMode's
// double-invocation can't push duplicate history entries.
function reducer<T>(state: HistoryState<T>, action: Action<T>): HistoryState<T> {
  switch (action.type) {
    case "set": {
      const next =
        typeof action.value === "function"
          ? (action.value as (prev: T) => T)(state.present)
          : action.value;
      if (Object.is(next, state.present)) return state;
      return {
        past: [...state.past.slice(-(MAX_HISTORY - 1)), state.present],
        present: next,
        future: [],
      };
    }
    case "reset":
      return { past: [], present: action.value, future: [] };
    case "undo": {
      if (state.past.length === 0) return state;
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
      };
    }
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === "TEXTAREA") return true;
  if (target instanceof HTMLInputElement) {
    // Sliders, checkboxes etc. have no native undo: ⌘Z should still undo the design.
    return !["range", "checkbox", "radio", "color", "file", "button", "submit", "reset", "image"].includes(target.type);
  }
  return false;
}

export function useHistory<T>(initial: T): UseHistoryReturn<T> {
  const [state, dispatch] = useReducer(reducer<T>, { past: [], present: initial, future: [] });

  const set = useCallback((value: T | ((prev: T) => T)) => dispatch({ type: "set", value }), []);
  const reset = useCallback((value: T) => dispatch({ type: "reset", value }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Let text fields (hex inputs, snapshot names) keep their native undo.
      if (isEditableTarget(e.target)) return;
      const isMod = e.metaKey || e.ctrlKey;
      if (!isMod || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo]);

  return {
    state: state.present,
    set,
    reset,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
