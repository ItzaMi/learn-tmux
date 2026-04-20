export type Direction = "h" | "v";

export type Leaf = { kind: "leaf"; id: string };
export type Split = {
  kind: "split";
  id: string;
  direction: Direction;
  ratio: number;
  a: Pane;
  b: Pane;
};
export type Pane = Leaf | Split;

export type Window = {
  id: string;
  name: string;
  tree: Pane;
  activePaneId: string;
  zoomedPaneId: string | null;
};

export type ActionTag =
  | "split-h"
  | "split-v"
  | "navigate"
  | "swap-prev"
  | "swap-next"
  | "cycle-focus"
  | "toggle-layout"
  | "close"
  | "zoom"
  | "unzoom"
  | "new-window"
  | "switch-window"
  | "detach"
  | "prefix"
  | "resize"
  | "rename-start"
  | "rename-window"
  | "command-start"
  | "command-prompt"
  | "copy-mode-enter"
  | "copy-mode-exit";

export type InputMode = "none" | "rename" | "command";

export type TmuxState = {
  windows: Window[];
  activeWindowIndex: number;
  prefixArmed: boolean;
  detached: boolean;
  copyMode: boolean;
  inputMode: InputMode;
  inputBuffer: string;
  actions: ActionTag[];
};

let counter = 0;
export const newId = (prefix = "id") => `${prefix}${++counter}`;

export const makeLeaf = (): Leaf => ({ kind: "leaf", id: newId("p") });

export function makeWindow(name = "zsh"): Window {
  const leaf = makeLeaf();
  return {
    id: newId("w"),
    name,
    tree: leaf,
    activePaneId: leaf.id,
    zoomedPaneId: null,
  };
}

export function initialState(): TmuxState {
  return {
    windows: [makeWindow("zsh")],
    activeWindowIndex: 0,
    prefixArmed: false,
    detached: false,
    copyMode: false,
    inputMode: "none",
    inputBuffer: "",
    actions: [],
  };
}

const tag = (state: TmuxState, t: ActionTag): TmuxState => ({
  ...state,
  actions: [...state.actions, t],
});

export const activeWindow = (s: TmuxState): Window =>
  s.windows[s.activeWindowIndex];

export function collectLeaves(pane: Pane): Leaf[] {
  if (pane.kind === "leaf") return [pane];
  return [...collectLeaves(pane.a), ...collectLeaves(pane.b)];
}

export function findLeaf(pane: Pane, id: string): Leaf | null {
  if (pane.kind === "leaf") return pane.id === id ? pane : null;
  return findLeaf(pane.a, id) ?? findLeaf(pane.b, id);
}

function splitAt(
  root: Pane,
  targetId: string,
  direction: Direction
): { tree: Pane; newId: string } | null {
  if (root.id === targetId && root.kind === "leaf") {
    const fresh = makeLeaf();
    return {
      tree: {
        kind: "split",
        id: newId("s"),
        direction,
        ratio: 0.5,
        a: root,
        b: fresh,
      },
      newId: fresh.id,
    };
  }
  if (root.kind === "split") {
    const a = splitAt(root.a, targetId, direction);
    if (a) return { tree: { ...root, a: a.tree }, newId: a.newId };
    const b = splitAt(root.b, targetId, direction);
    if (b) return { tree: { ...root, b: b.tree }, newId: b.newId };
  }
  return null;
}

function removeAt(root: Pane, targetId: string): Pane | null {
  if (root.id === targetId) return null;
  if (root.kind === "leaf") return root;
  if (root.a.id === targetId) return root.b;
  if (root.b.id === targetId) return root.a;
  const newA = removeAt(root.a, targetId);
  const newB = removeAt(root.b, targetId);
  if (newA === null) return newB;
  if (newB === null) return newA;
  return { ...root, a: newA, b: newB };
}

type Rect = { x: number; y: number; w: number; h: number };

/**
 * Lay out the tree in unit space and return a map of paneId → rect.
 * Used for directional navigation so "pane to the right" makes sense.
 */
export function layout(root: Pane): Record<string, Rect> {
  const out: Record<string, Rect> = {};
  const walk = (node: Pane, rect: Rect) => {
    if (node.kind === "leaf") {
      out[node.id] = rect;
      return;
    }
    if (node.direction === "h") {
      walk(node.a, { ...rect, w: rect.w * node.ratio });
      walk(node.b, {
        x: rect.x + rect.w * node.ratio,
        y: rect.y,
        w: rect.w * (1 - node.ratio),
        h: rect.h,
      });
    } else {
      walk(node.a, { ...rect, h: rect.h * node.ratio });
      walk(node.b, {
        x: rect.x,
        y: rect.y + rect.h * node.ratio,
        w: rect.w,
        h: rect.h * (1 - node.ratio),
      });
    }
  };
  walk(root, { x: 0, y: 0, w: 1, h: 1 });
  return out;
}

function navigate(
  win: Window,
  direction: "Up" | "Down" | "Left" | "Right"
): string {
  const rects = layout(win.tree);
  const current = rects[win.activePaneId];
  if (!current) return win.activePaneId;

  const cx = current.x + current.w / 2;
  const cy = current.y + current.h / 2;

  let best: { id: string; dist: number } | null = null;
  for (const [id, r] of Object.entries(rects)) {
    if (id === win.activePaneId) continue;
    const rx = r.x + r.w / 2;
    const ry = r.y + r.h / 2;

    let valid = false;
    if (direction === "Right") valid = r.x >= current.x + current.w - 1e-6;
    if (direction === "Left") valid = r.x + r.w <= current.x + 1e-6;
    if (direction === "Down") valid = r.y >= current.y + current.h - 1e-6;
    if (direction === "Up") valid = r.y + r.h <= current.y + 1e-6;

    if (!valid) continue;
    const dx = rx - cx;
    const dy = ry - cy;
    const dist = dx * dx + dy * dy;
    if (!best || dist < best.dist) best = { id, dist };
  }
  return best?.id ?? win.activePaneId;
}

function swapLeafIds(root: Pane, idA: string, idB: string): Pane {
  if (root.kind === "leaf") {
    if (root.id === idA) return { ...root, id: idB };
    if (root.id === idB) return { ...root, id: idA };
    return root;
  }
  return {
    ...root,
    a: swapLeafIds(root.a, idA, idB),
    b: swapLeafIds(root.b, idA, idB),
  };
}

function flipDirections(root: Pane): Pane {
  if (root.kind === "leaf") return root;
  return {
    ...root,
    direction: root.direction === "h" ? "v" : "h",
    a: flipDirections(root.a),
    b: flipDirections(root.b),
  };
}

type ResizeDir = "left" | "right" | "up" | "down";

function resizeForActive(
  root: Pane,
  activeId: string,
  dir: ResizeDir
): Pane | null {
  const needH = dir === "left" || dir === "right";
  const delta = dir === "left" || dir === "up" ? -0.05 : 0.05;
  let applied = false;

  const walk = (node: Pane): { node: Pane; contained: boolean } => {
    if (node.kind === "leaf") {
      return { node, contained: node.id === activeId };
    }
    const a = walk(node.a);
    const b = walk(node.b);
    let next: Split = { ...node, a: a.node, b: b.node };
    const contained = a.contained || b.contained;
    if (!applied && contained && needH === (node.direction === "h")) {
      const sign = a.contained ? 1 : -1;
      let ratio = node.ratio + sign * delta;
      if (ratio < 0.15) ratio = 0.15;
      if (ratio > 0.85) ratio = 0.85;
      next = { ...next, ratio };
      applied = true;
    }
    return { node: next, contained };
  };

  const res = walk(root);
  return applied ? res.node : null;
}

// ───── reducers ─────

export type TmuxEvent =
  | { type: "prefix" }
  | { type: "key"; key: string }
  | { type: "input-char"; ch: string }
  | { type: "input-backspace" }
  | { type: "input-submit" }
  | { type: "input-cancel" }
  | { type: "copy-exit" }
  | { type: "reset" }
  | { type: "clear-actions" }
  | { type: "set-state"; state: TmuxState };

export function reduce(state: TmuxState, event: TmuxEvent): TmuxState {
  if (event.type === "reset") return initialState();
  if (event.type === "set-state") return event.state;

  if (event.type === "clear-actions") {
    return {
      ...state,
      actions: [],
      prefixArmed: false,
      copyMode: false,
      inputMode: "none",
      inputBuffer: "",
    };
  }

  if (event.type === "input-char") {
    if (state.inputMode === "none") return state;
    return { ...state, inputBuffer: state.inputBuffer + event.ch };
  }
  if (event.type === "input-backspace") {
    if (state.inputMode === "none") return state;
    return { ...state, inputBuffer: state.inputBuffer.slice(0, -1) };
  }
  if (event.type === "input-cancel") {
    if (state.inputMode === "none") return state;
    return { ...state, inputMode: "none", inputBuffer: "" };
  }
  if (event.type === "input-submit") {
    if (state.inputMode === "none") return state;
    const mode = state.inputMode;
    const buf = state.inputBuffer;
    const base: TmuxState = { ...state, inputMode: "none", inputBuffer: "" };
    if (mode === "rename" && buf.length > 0) {
      const win = activeWindow(base);
      return tag(replaceWindow(base, { ...win, name: buf }), "rename-window");
    }
    if (mode === "command") {
      return tag(base, "command-prompt");
    }
    return base;
  }
  if (event.type === "copy-exit") {
    if (!state.copyMode) return state;
    return tag({ ...state, copyMode: false }, "copy-mode-exit");
  }

  if (event.type === "prefix") {
    return tag({ ...state, prefixArmed: true }, "prefix");
  }

  if (event.type === "key") {
    if (!state.prefixArmed) return state;
    return applyCommand(state, event.key);
  }

  return state;
}

function applyCommand(state: TmuxState, key: string): TmuxState {
  const win = activeWindow(state);
  const afterPrefix = { ...state, prefixArmed: false };

  // splits
  if (key === '"') {
    const res = splitAt(win.tree, win.activePaneId, "v");
    if (!res) return afterPrefix;
    return tag(
      replaceWindow(afterPrefix, {
        ...win,
        tree: res.tree,
        activePaneId: res.newId,
      }),
      "split-v"
    );
  }
  if (key === "%") {
    const res = splitAt(win.tree, win.activePaneId, "h");
    if (!res) return afterPrefix;
    return tag(
      replaceWindow(afterPrefix, {
        ...win,
        tree: res.tree,
        activePaneId: res.newId,
      }),
      "split-h"
    );
  }

  // navigation
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) {
    const dir = key.replace("Arrow", "") as "Up" | "Down" | "Left" | "Right";
    const nextId = navigate(win, dir);
    if (nextId === win.activePaneId) return afterPrefix;
    return tag(
      replaceWindow(afterPrefix, { ...win, activePaneId: nextId }),
      "navigate"
    );
  }

  // swap panes
  if (key === "{" || key === "}") {
    const leaves = collectLeaves(win.tree);
    if (leaves.length < 2) return afterPrefix;
    const idx = leaves.findIndex((l) => l.id === win.activePaneId);
    if (idx === -1) return afterPrefix;
    const targetIdx =
      key === "{"
        ? (idx - 1 + leaves.length) % leaves.length
        : (idx + 1) % leaves.length;
    const newTree = swapLeafIds(
      win.tree,
      leaves[idx].id,
      leaves[targetIdx].id
    );
    return tag(
      replaceWindow(afterPrefix, { ...win, tree: newTree }),
      key === "{" ? "swap-prev" : "swap-next"
    );
  }

  // cycle pane focus
  if (key === "o") {
    const leaves = collectLeaves(win.tree);
    if (leaves.length < 2) return afterPrefix;
    const idx = leaves.findIndex((l) => l.id === win.activePaneId);
    const nextIdx = (idx + 1) % leaves.length;
    return tag(
      replaceWindow(afterPrefix, {
        ...win,
        activePaneId: leaves[nextIdx].id,
      }),
      "cycle-focus"
    );
  }

  // toggle layout
  if (key === " ") {
    if (win.tree.kind === "leaf") return afterPrefix;
    return tag(
      replaceWindow(afterPrefix, { ...win, tree: flipDirections(win.tree) }),
      "toggle-layout"
    );
  }

  // close pane
  if (key === "x") {
    const nextTree = removeAt(win.tree, win.activePaneId);
    if (nextTree === null) {
      return tag(closeActiveWindow(afterPrefix), "close");
    }
    const firstLeaf = collectLeaves(nextTree)[0];
    return tag(
      replaceWindow(afterPrefix, {
        ...win,
        tree: nextTree,
        activePaneId: firstLeaf.id,
        zoomedPaneId: null,
      }),
      "close"
    );
  }

  // zoom toggle
  if (key === "z") {
    const zoomed = win.zoomedPaneId === win.activePaneId;
    return tag(
      replaceWindow(afterPrefix, {
        ...win,
        zoomedPaneId: zoomed ? null : win.activePaneId,
      }),
      zoomed ? "unzoom" : "zoom"
    );
  }

  // new window
  if (key === "c") {
    const w = makeWindow("zsh");
    return tag(
      {
        ...afterPrefix,
        windows: [...afterPrefix.windows, w],
        activeWindowIndex: afterPrefix.windows.length,
      },
      "new-window"
    );
  }

  // next / prev window
  if (key === "n") {
    if (afterPrefix.windows.length < 2) return afterPrefix;
    return tag(
      {
        ...afterPrefix,
        activeWindowIndex:
          (afterPrefix.activeWindowIndex + 1) % afterPrefix.windows.length,
      },
      "switch-window"
    );
  }
  if (key === "p") {
    if (afterPrefix.windows.length < 2) return afterPrefix;
    return tag(
      {
        ...afterPrefix,
        activeWindowIndex:
          (afterPrefix.activeWindowIndex - 1 + afterPrefix.windows.length) %
          afterPrefix.windows.length,
      },
      "switch-window"
    );
  }

  // detach
  if (key === "d") {
    return tag({ ...afterPrefix, detached: true }, "detach");
  }

  // resize
  if (key === "H" || key === "J" || key === "K" || key === "L") {
    const dirMap: Record<string, ResizeDir> = {
      H: "left",
      J: "down",
      K: "up",
      L: "right",
    };
    const next = resizeForActive(win.tree, win.activePaneId, dirMap[key]);
    if (!next) return afterPrefix;
    return tag(replaceWindow(afterPrefix, { ...win, tree: next }), "resize");
  }

  // rename window
  if (key === ",") {
    return tag(
      { ...afterPrefix, inputMode: "rename", inputBuffer: win.name },
      "rename-start"
    );
  }

  // command prompt
  if (key === ":") {
    return tag(
      { ...afterPrefix, inputMode: "command", inputBuffer: "" },
      "command-start"
    );
  }

  // copy mode
  if (key === "[") {
    return tag({ ...afterPrefix, copyMode: true }, "copy-mode-enter");
  }

  return afterPrefix;
}

function replaceWindow(state: TmuxState, win: Window): TmuxState {
  const windows = state.windows.slice();
  windows[state.activeWindowIndex] = win;
  return { ...state, windows };
}

function closeActiveWindow(state: TmuxState): TmuxState {
  if (state.windows.length === 1) return initialState();
  const windows = state.windows.slice();
  windows.splice(state.activeWindowIndex, 1);
  const idx = Math.min(state.activeWindowIndex, windows.length - 1);
  return { ...state, windows, activeWindowIndex: idx };
}
