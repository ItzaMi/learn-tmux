import {
  activeWindow,
  collectLeaves,
  makeLeaf,
  newId,
  type Pane,
  type TmuxState,
} from "./tmux";

export type Lesson = {
  id: string;
  title: string;
  body: string;
  hint: string;
  /** Starting state factory. If omitted, inherits previous lesson's state. */
  setup?: (state: TmuxState) => TmuxState;
  /** Returns true when the lesson's goal has been reached. */
  verify: (state: TmuxState) => boolean;
};

export const LESSONS: Lesson[] = [
  {
    id: "prefix",
    title: "The prefix key",
    body: `Almost every tmux command starts with the **prefix**, which is \`Ctrl+B\` by default. You press it, release, then press the next key — it's sequential, not chorded.

Arm the prefix now: press \`Ctrl+B\`.`,
    hint: "Hold Ctrl, tap B, let go. Look for the 'prefix…' indicator at the bottom right.",
    verify: (s) => s.actions.includes("prefix"),
  },
  {
    id: "split-h",
    title: "Split horizontally",
    body: `Let's create your second pane. The command is \`%\` (Shift+5), and like every tmux command it comes after the prefix.

Split the current pane horizontally: press \`Ctrl+B\` then \`%\`.`,
    hint: "Ctrl+B, release, then Shift+5.",
    verify: (s) => collectLeaves(activeWindow(s).tree).length === 2,
  },
  {
    id: "split-v",
    title: "Split vertically",
    body: `Now stack a pane underneath the focused one using \`"\` (Shift+').

Try it: \`Ctrl+B\` then \`"\`.`,
    hint: "Ctrl+B, then Shift+apostrophe.",
    verify: (s) => collectLeaves(activeWindow(s).tree).length === 3,
  },
  {
    id: "navigate",
    title: "Navigate between panes",
    body: `Move focus using \`Ctrl+B\` + arrow keys. The currently focused pane has a green border.

Move focus to a different pane (any direction works).`,
    hint: "Ctrl+B, then an arrow key that points to another pane.",
    verify: (s) => s.actions.includes("navigate"),
  },
  {
    id: "swap",
    title: "Swap panes",
    body: `Want to rearrange your panes? \`Ctrl+B\` + \`{\` moves the current pane to the previous position, and \`Ctrl+B\` + \`}\` moves it to the next.

Set up two side-by-side panes — try swapping them with \`Ctrl+B\` then \`}\` (that's Shift+]).`,
    hint: "Ctrl+B, then Shift+] to push the pane forward.",
    setup: (_s: TmuxState): TmuxState => {
      const left = makeLeaf();
      const right = makeLeaf();
      const tree: Pane = {
        kind: "split",
        id: newId("s"),
        direction: "h",
        ratio: 0.5,
        a: left,
        b: right,
      };
      return {
        windows: [
          {
            id: newId("w"),
            name: "zsh",
            tree,
            activePaneId: left.id,
            zoomedPaneId: null,
          },
        ],
        activeWindowIndex: 0,
        prefixArmed: false,
        detached: false,
        copyMode: false,
        inputMode: "none",
        inputBuffer: "",
        actions: [],
      };
    },
    verify: (s) =>
      s.actions.includes("swap-prev") || s.actions.includes("swap-next"),
  },
  {
    id: "cycle-focus",
    title: "Cycle pane focus",
    body: `Arrow-key navigation is precise, but sometimes you just want to hop to the next pane. \`Ctrl+B\` + \`o\` cycles focus through all panes in order.

Try it — press \`Ctrl+B\` then \`o\`.`,
    hint: "Ctrl+B, then o (lowercase).",
    verify: (s) => s.actions.includes("cycle-focus"),
  },
  {
    id: "toggle-layout",
    title: "Toggle layout",
    body: `\`Ctrl+B\` + \`Space\` cycles through pane layouts — flipping horizontal splits to vertical and vice versa. It's a quick way to reorganize without closing and re-splitting.

Press \`Ctrl+B\` then \`Space\` to flip the layout.`,
    hint: "Ctrl+B, then the space bar.",
    verify: (s) => s.actions.includes("toggle-layout"),
  },
  {
    id: "close",
    title: "Close a pane",
    body: `\`Ctrl+B\` + \`x\` closes the current pane. In real tmux it asks \`y/n\` to confirm — the simulator skips that so you can focus on the keystroke.

Close the focused pane.`,
    hint: "Ctrl+B, then x (lowercase).",
    setup: (_s: TmuxState): TmuxState => {
      const p1 = makeLeaf();
      const p2 = makeLeaf();
      const p3 = makeLeaf();
      const tree: Pane = {
        kind: "split",
        id: newId("s"),
        direction: "h",
        ratio: 0.5,
        a: p1,
        b: {
          kind: "split",
          id: newId("s"),
          direction: "v",
          ratio: 0.5,
          a: p2,
          b: p3,
        },
      };
      return {
        windows: [
          {
            id: newId("w"),
            name: "zsh",
            tree,
            activePaneId: p3.id,
            zoomedPaneId: null,
          },
        ],
        activeWindowIndex: 0,
        prefixArmed: false,
        detached: false,
        copyMode: false,
        inputMode: "none",
        inputBuffer: "",
        actions: [],
      };
    },
    verify: (s) => collectLeaves(activeWindow(s).tree).length === 2,
  },
  {
    id: "zoom",
    title: "Zoom a pane",
    body: `Sometimes a pane needs the whole screen temporarily. \`Ctrl+B\` + \`z\` toggles **zoom** — the current pane fills the window. Press it again to restore the layout.

Zoom the focused pane now.`,
    hint: "Ctrl+B, then z.",
    verify: (s) => activeWindow(s).zoomedPaneId !== null,
  },
  {
    id: "unzoom",
    title: "Unzoom",
    body: `Great — you can see only the zoomed pane. Zoom is a toggle, so the same shortcut restores the layout.

Press \`Ctrl+B\` + \`z\` again to unzoom.`,
    hint: "Same shortcut: Ctrl+B, then z.",
    verify: (s) => activeWindow(s).zoomedPaneId === null,
  },
  {
    id: "new-window",
    title: "New window (tab)",
    body: `Windows in tmux are like browser tabs — each one has its own pane layout. Create a new window with \`Ctrl+B\` + \`c\`.

You'll see a second entry appear in the status bar at the bottom.`,
    hint: "Ctrl+B, then c.",
    verify: (s) => s.windows.length >= 2,
  },
  {
    id: "switch-window",
    title: "Switch windows",
    body: `\`Ctrl+B\` + \`n\` jumps to the next window, \`Ctrl+B\` + \`p\` to the previous. The active window is highlighted in the status bar.

Switch to a different window.`,
    hint: "Ctrl+B, then n (or p).",
    verify: (s) => s.actions.includes("switch-window"),
  },
  {
    id: "rename-window",
    title: "Rename a window",
    body: `\`Ctrl+B\` + \`,\` opens a prompt to rename the current window. Type a new name and press \`Enter\`.

Rename this window.`,
    hint: "Ctrl+B, then the comma key. Type, then Enter.",
    setup: (_s: TmuxState): TmuxState => {
      const leaf = makeLeaf();
      return {
        windows: [
          {
            id: newId("w"),
            name: "zsh",
            tree: leaf,
            activePaneId: leaf.id,
            zoomedPaneId: null,
          },
        ],
        activeWindowIndex: 0,
        prefixArmed: false,
        detached: false,
        copyMode: false,
        inputMode: "none",
        inputBuffer: "",
        actions: [],
      };
    },
    verify: (s) => s.actions.includes("rename-window"),
  },
  {
    id: "command-prompt",
    title: "The command prompt",
    body: `\`Ctrl+B\` + \`:\` opens tmux's command prompt. Anything you could put in \`.tmux.conf\` works here — this is how you realize tmux is fully scriptable.

Open the prompt, type anything, press \`Enter\`.`,
    hint: "Ctrl+B, then colon (Shift+;), type something, then Enter.",
    verify: (s) => s.actions.includes("command-prompt"),
  },
  {
    id: "resize",
    title: "Resize panes",
    body: `Prefix + \`H\`/\`J\`/\`K\`/\`L\` nudges the pane border 5% in that direction (vim-style: H=left, J=down, K=up, L=right).

Make the active pane wider or taller.`,
    hint: "Ctrl+B, then capital H/J/K/L (Shift + the vim direction key).",
    setup: (_s: TmuxState): TmuxState => {
      const left = makeLeaf();
      const right = makeLeaf();
      const tree: Pane = {
        kind: "split",
        id: newId("s"),
        direction: "h",
        ratio: 0.5,
        a: left,
        b: right,
      };
      return {
        windows: [
          {
            id: newId("w"),
            name: "zsh",
            tree,
            activePaneId: left.id,
            zoomedPaneId: null,
          },
        ],
        activeWindowIndex: 0,
        prefixArmed: false,
        detached: false,
        copyMode: false,
        inputMode: "none",
        inputBuffer: "",
        actions: [],
      };
    },
    verify: (s) => s.actions.includes("resize"),
  },
  {
    id: "copy-mode",
    title: "Copy mode (scrollback)",
    body: `\`Ctrl+B\` + \`[\` drops you into **copy mode** — the terminal freezes so you can scroll, search, and select output. Press \`q\` to exit.

Enter copy mode, then exit it.`,
    hint: "Ctrl+B, then [ — then press q to leave.",
    verify: (s) => s.actions.includes("copy-mode-exit"),
  },
  {
    id: "detach",
    title: "Detach from the session",
    body: `\`Ctrl+B\` + \`d\` **detaches** you from the session — it keeps running in the background with every pane, process, and scroll buffer intact. Outside tmux, \`tmux attach\` brings you back.

This is tmux's superpower: close the terminal, reboot your machine, reconnect over SSH, and your workspace is exactly where you left it.

Detach now.`,
    hint: "Ctrl+B, then d.",
    verify: (s) => s.detached,
  },
];
