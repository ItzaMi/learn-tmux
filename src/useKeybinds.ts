import { useEffect, useRef } from "react";
import type { TmuxEvent, TmuxState } from "./tmux";

/**
 * Global keyboard hook for the tmux simulator.
 * Routes keys based on current mode (normal / prefix-armed / input / copy).
 */
export function useKeybinds(
  dispatch: (event: TmuxEvent) => void,
  state: TmuxState
) {
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const s = stateRef.current;

      // input mode: rename or command prompt
      if (s.inputMode !== "none") {
        if (e.key === "Enter") {
          e.preventDefault();
          dispatch({ type: "input-submit" });
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          dispatch({ type: "input-cancel" });
          return;
        }
        if (e.key === "Backspace") {
          e.preventDefault();
          dispatch({ type: "input-backspace" });
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key.length === 1) {
          e.preventDefault();
          dispatch({ type: "input-char", ch: e.key });
        }
        return;
      }

      // copy mode: q or Escape to exit
      if (s.copyMode) {
        if (e.key === "q" || e.key === "Escape") {
          e.preventDefault();
          dispatch({ type: "copy-exit" });
        }
        return;
      }

      // Ctrl+B prefix
      if (e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        dispatch({ type: "prefix" });
        return;
      }

      // ignore other modified keys
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // arrow keys
      if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown"
      ) {
        e.preventDefault();
        dispatch({ type: "key", key: e.key });
        return;
      }

      // single character commands
      if (e.key.length === 1) {
        e.preventDefault();
        dispatch({ type: "key", key: e.key });
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);
}
