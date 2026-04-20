import type { Pane, TmuxState, Window } from "./tmux";
import { activeWindow } from "./tmux";

export function Terminal({ state }: { state: TmuxState }) {
  const win = activeWindow(state);

  return (
    <div className="h-full w-full rounded-lg border border-line bg-[#0a0b0d] overflow-hidden flex flex-col font-mono">
      <FakeTitlebar copyMode={state.copyMode} />
      <div className="flex-1 relative">
        {win.zoomedPaneId ? (
          <ZoomedPane win={win} />
        ) : (
          <PaneNode pane={win.tree} activeId={win.activePaneId} />
        )}
        {state.detached && <DetachedOverlay />}
      </div>
      <StatusBar state={state} />
    </div>
  );
}

function FakeTitlebar({ copyMode }: { copyMode: boolean }) {
  return (
    <div className="h-7 bg-[#12141a] border-b border-line flex items-center px-3 gap-1.5">
      <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
      <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
      <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
      <span className="ml-3 text-[10px] text-muted">
        learn-tmux · {copyMode ? (
          <span className="text-[#f1c40f] font-semibold">COPY MODE</span>
        ) : (
          "simulated"
        )}
      </span>
    </div>
  );
}

function ZoomedPane({ win }: { win: Window }) {
  return (
    <div className="absolute inset-0 p-1">
      <PaneCell id={win.activePaneId} active={true} zoomed />
    </div>
  );
}

function PaneNode({ pane, activeId }: { pane: Pane; activeId: string }) {
  if (pane.kind === "leaf") {
    return (
      <div className="absolute inset-0 p-1">
        <PaneCell id={pane.id} active={pane.id === activeId} />
      </div>
    );
  }

  const isH = pane.direction === "h";
  const aStyle = isH
    ? { left: 0, top: 0, width: `${pane.ratio * 100}%`, height: "100%" }
    : { left: 0, top: 0, width: "100%", height: `${pane.ratio * 100}%` };
  const bStyle = isH
    ? {
        left: `${pane.ratio * 100}%`,
        top: 0,
        width: `${(1 - pane.ratio) * 100}%`,
        height: "100%",
      }
    : {
        left: 0,
        top: `${pane.ratio * 100}%`,
        width: "100%",
        height: `${(1 - pane.ratio) * 100}%`,
      };

  return (
    <>
      <div className="absolute" style={aStyle}>
        <PaneNode pane={pane.a} activeId={activeId} />
      </div>
      <div className="absolute" style={bStyle}>
        <PaneNode pane={pane.b} activeId={activeId} />
      </div>
    </>
  );
}

function PaneCell({
  id,
  active,
  zoomed = false,
}: {
  id: string;
  active: boolean;
  zoomed?: boolean;
}) {
  return (
    <div
      className={`h-full w-full rounded-sm flex flex-col p-3 text-[12px] leading-[1.5] transition ${
        active
          ? "bg-[#0c0f12] border border-accent/80 shadow-[0_0_0_1px_rgba(124,247,168,0.15)]"
          : "bg-[#0a0b0d] border border-line"
      }`}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            active ? "bg-accent" : "bg-muted"
          }`}
        />
        <span className="text-[10px] uppercase tracking-wider text-muted">
          {id}
          {zoomed && <span className="ml-2 text-accent">[zoom]</span>}
        </span>
      </div>
      <div className="text-[#c8ccd6]">
        <span className="text-accent">→</span>{" "}
        <span className="text-muted">~</span>{" "}
        <span className="animate-pulse">▍</span>
      </div>
    </div>
  );
}

function StatusBar({ state }: { state: TmuxState }) {
  if (state.inputMode === "rename") {
    return (
      <div className="h-6 bg-[#12141a] border-t border-line flex items-center px-2 text-[11px] font-mono">
        <span className="text-accent mr-2">rename:</span>
        <span className="text-[#e6e8ee]">{state.inputBuffer}</span>
        <span className="animate-pulse text-accent">▍</span>
        <div className="flex-1" />
        <span className="text-muted">Enter to apply · Esc to cancel</span>
      </div>
    );
  }
  if (state.inputMode === "command") {
    return (
      <div className="h-6 bg-[#12141a] border-t border-line flex items-center px-2 text-[11px] font-mono">
        <span className="text-accent mr-1">:</span>
        <span className="text-[#e6e8ee]">{state.inputBuffer}</span>
        <span className="animate-pulse text-accent">▍</span>
        <div className="flex-1" />
        <span className="text-muted">Enter to run · Esc to cancel</span>
      </div>
    );
  }
  return (
    <div className="h-6 bg-[#12141a] border-t border-line flex items-center px-2 text-[11px] font-mono">
      <span className="text-accent mr-2">● tutorial</span>
      <span className="text-line mr-2">│</span>
      <div className="flex items-center gap-0">
        {state.windows.map((w, i) => {
          const isActive = i === state.activeWindowIndex;
          return (
            <span
              key={w.id}
              className={`px-2 py-0.5 ${
                isActive
                  ? "bg-accent text-ink font-semibold"
                  : "text-muted"
              }`}
            >
              {i} {w.name}
            </span>
          );
        })}
      </div>
      <div className="flex-1" />
      {state.copyMode && (
        <span className="text-[#f1c40f] font-semibold mr-2">[copy]</span>
      )}
      {state.prefixArmed && (
        <span className="text-accent font-semibold mr-2">prefix…</span>
      )}
      <span className="text-muted">MacBook-Air</span>
    </div>
  );
}

function DetachedOverlay() {
  return (
    <div className="absolute inset-0 bg-ink/85 backdrop-blur-sm flex items-center justify-center">
      <div className="text-center">
        <div className="text-accent text-sm font-mono mb-2">[detached]</div>
        <div className="text-muted text-xs font-mono">
          session still running · press <kbd className="text-[#c8ccd6]">r</kbd>{" "}
          to reattach
        </div>
      </div>
    </div>
  );
}
