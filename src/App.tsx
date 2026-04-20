import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { initialState, reduce, type TmuxState } from "./tmux";
import { LESSONS } from "./lessons";
import { Terminal } from "./Terminal";
import { useKeybinds } from "./useKeybinds";

function App() {
  const [state, dispatch] = useReducer(reduce, undefined, initialState);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [showCheatsheet, setShowCheatsheet] = useState(false);

  const lesson = LESSONS[lessonIndex];
  const verified = useMemo(() => lesson.verify(state), [lesson, state]);
  const isComplete = verified || completedIds.has(lesson.id);

  useKeybinds(dispatch, state);

  useEffect(() => {
    if (verified && !completedIds.has(lesson.id)) {
      setCompletedIds((s) => new Set(s).add(lesson.id));
    }
  }, [verified, lesson.id, completedIds]);

  const goNext = useCallback(() => {
    if (lessonIndex < LESSONS.length - 1) {
      const next = LESSONS[lessonIndex + 1];
      if (next.setup) {
        dispatch({ type: "set-state", state: next.setup(state) });
      } else {
        dispatch({ type: "clear-actions" });
      }
      setLessonIndex((i) => i + 1);
    }
  }, [lessonIndex, state]);

  const goPrev = useCallback(() => {
    if (lessonIndex > 0) setLessonIndex((i) => i - 1);
  }, [lessonIndex]);

  const restart = useCallback(() => {
    dispatch({ type: "reset" });
    setLessonIndex(0);
    setCompletedIds(new Set());
    setShowCheatsheet(false);
  }, []);

  const finish = useCallback(() => setShowCheatsheet(true), []);

  const progress = ((lessonIndex + (isComplete ? 1 : 0)) / LESSONS.length) * 100;

  if (showCheatsheet) {
    return <Cheatsheet onRestart={restart} />;
  }

  return (
    <div className="h-full w-full flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-line">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-semibold tracking-tight">learn-tmux</h1>
          <span className="text-xs text-muted font-mono">
            an interactive tmux tutorial
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-muted font-mono">
            <span>
              {lessonIndex + 1} / {LESSONS.length}
            </span>
            <div className="w-32 h-1 rounded-full bg-line overflow-hidden">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <button
            onClick={restart}
            className="text-xs font-mono px-2.5 py-1 rounded border border-line bg-panel hover:border-accent/60 transition"
          >
            restart
          </button>
          <a
            href="https://x.com/HeyItzaMi"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs text-muted font-mono hover:text-accent transition"
          >
            <XIcon />
            <span>@HeyItzaMi</span>
          </a>
        </div>
      </header>

      <main className="flex-1 flex min-h-0">
        <aside className="w-[460px] flex flex-col border-r border-line">
          <div className="px-6 py-5 border-b border-line">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] uppercase tracking-wider text-muted font-mono">
                Lesson {lessonIndex + 1}
              </span>
              {isComplete && (
                <span className="text-[10px] uppercase tracking-wider text-accent font-mono">
                  · complete
                </span>
              )}
            </div>
            <h2 className="text-xl font-semibold tracking-tight mb-3">
              {lesson.title}
            </h2>
            <LessonBody text={lesson.body} />
          </div>

          <div className="px-6 py-4 border-b border-line">
            <div className="text-[10px] uppercase tracking-wider text-muted mb-1.5">
              Hint
            </div>
            <p className="text-[13px] text-[#b8bcc7]">{lesson.hint}</p>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2 px-6 py-4 border-t border-line">
            <button
              onClick={goPrev}
              disabled={lessonIndex === 0}
              className="text-sm px-3 py-1.5 rounded-md border border-line bg-panel disabled:opacity-30 hover:border-muted transition"
            >
              ← prev
            </button>
            <div className="flex-1" />
            <button
              onClick={lessonIndex === LESSONS.length - 1 ? finish : goNext}
              disabled={!isComplete}
              className="text-sm px-4 py-1.5 rounded-md font-semibold bg-accent text-ink disabled:opacity-30 disabled:bg-panel disabled:text-muted disabled:border disabled:border-line hover:brightness-110 transition"
            >
              {lessonIndex === LESSONS.length - 1
                ? "cheatsheet →"
                : isComplete
                  ? "next →"
                  : "complete the task"}
            </button>
          </div>
        </aside>

        <section
          className="flex-1 p-6 min-h-0"
          onClick={() => (document.activeElement as HTMLElement)?.blur()}
        >
          <Terminal state={state} />
          <FooterHint state={state} />
        </section>
      </main>
    </div>
  );
}

function LessonBody({ text }: { text: string }) {
  const html = text
    .split("\n\n")
    .map((para) => {
      const withCode = para.replace(
        /`([^`]+)`/g,
        '<code class="font-mono bg-panel border border-line rounded px-1.5 py-0.5 text-[12px] text-accent">$1</code>'
      );
      const withBold = withCode.replace(
        /\*\*([^*]+)\*\*/g,
        '<strong class="text-[#e6e8ee]">$1</strong>'
      );
      return `<p class="mb-3 last:mb-0 text-[14px] leading-relaxed text-[#b8bcc7]">${withBold}</p>`;
    })
    .join("");
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function FooterHint({ state }: { state: TmuxState }) {
  return (
    <div className="mt-4 text-xs text-muted font-mono flex items-center gap-3">
      <span>click anywhere above, then use your real keyboard</span>
      <span className="text-line">·</span>
      <span>
        prefix:{" "}
        <span className="text-accent">
          {state.prefixArmed ? "armed" : "Ctrl+B"}
        </span>
      </span>
    </div>
  );
}

function XIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2H21.5l-7.5 8.57L22.75 22h-6.84l-5.36-6.98L4.32 22H1.06l8.02-9.16L1.5 2h7l4.84 6.36L18.244 2Zm-1.2 18h1.9L7.04 4H5.05l11.994 16Z" />
    </svg>
  );
}

const CHEATSHEET: [string, string][] = [
  ["Ctrl+B", "the prefix — precedes every command"],
  ["Ctrl+B %", "split horizontally"],
  ["Ctrl+B \"", "split vertically"],
  ["Ctrl+B ←/→/↑/↓", "navigate panes"],
  ["Ctrl+B o", "cycle pane focus"],
  ["Ctrl+B { / }", "swap pane backward / forward"],
  ["Ctrl+B Space", "toggle layout orientation"],
  ["Ctrl+B H/J/K/L", "resize active pane border"],
  ["Ctrl+B z", "zoom / unzoom active pane"],
  ["Ctrl+B x", "close active pane"],
  ["Ctrl+B c", "new window"],
  ["Ctrl+B n / p", "next / previous window"],
  ["Ctrl+B ,", "rename current window"],
  ["Ctrl+B :", "command prompt (scriptable)"],
  ["Ctrl+B [", "enter copy mode (q to leave)"],
  ["Ctrl+B d", "detach — session keeps running"],
  ["tmux attach", "reattach from a plain shell"],
];

function Cheatsheet({ onRestart }: { onRestart: () => void }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-8 overflow-auto">
      <div className="max-w-2xl w-full">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-accent mb-1">
            you finished the tutorial
          </h1>
          <p className="text-sm text-muted font-mono">
            keep this cheatsheet handy
          </p>
        </div>
        <div className="rounded-lg border border-line bg-panel/40 divide-y divide-line">
          {CHEATSHEET.map(([key, desc]) => (
            <div
              key={key}
              className="flex items-center gap-6 px-5 py-2.5 font-mono text-[13px]"
            >
              <span className="text-accent w-40 shrink-0">{key}</span>
              <span className="text-[#c8ccd6]">{desc}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-lg border border-line bg-panel/40 p-5">
          <div className="text-[10px] uppercase tracking-wider text-muted font-mono mb-2">
            Keep practicing in your terminal
          </div>
          <p className="text-[13px] text-[#b8bcc7] mb-3">
            There's a CLI version of this tutorial — same lessons, but running
            inside a real terminal where the keystrokes feel like the real
            thing.
          </p>
          <pre className="font-mono text-[12px] bg-[#0a0b0d] border border-line rounded px-3 py-2 overflow-x-auto text-[#c8ccd6]">
go install github.com/ruisousa/learn-tmux-cli@latest
learn-tmux-cli
          </pre>
          <p className="text-[11px] text-muted font-mono mt-2">
            run it from a terminal that isn't attached to tmux (otherwise
            Ctrl+B gets eaten by your real session).
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            onClick={onRestart}
            className="text-sm px-4 py-1.5 rounded-md border border-line bg-panel hover:border-accent/60 transition"
          >
            restart tutorial
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
