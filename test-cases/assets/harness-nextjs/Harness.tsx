"use client";
// TEMPORARY recording harness for test case videos (copied from <skill-dir>/assets/harness-nextjs).
// Do not commit. Delete the whole app/dev-harness/<feature>/ folder after recording.
import { useEffect, useState, type ReactNode } from "react";
import { SCENARIOS } from "./scenarios";

export type HarnessCtx<S> = {
  state: S;
  setState: (next: S) => void;
  log: (line: string) => void;
};

/**
 * One scenario per test case ID. `frames` are the starting states the recorder can jump to
 * (window.__harness.setFrame(i)); `render` draws the real component for the current state and
 * wires its callbacks to `ctx.log` / `ctx.setState` the way the real page would.
 */
export type HarnessScenario<S = any> = {
  title: string;
  expected: string;
  frames: S[];
  render: (ctx: HarnessCtx<S>) => ReactNode;
  bug?: string;
  simulated?: string;
};

declare global {
  interface Window {
    __harness?: { setFrame: (index: number) => void };
  }
}

export function Harness({ caseId }: { caseId: string }) {
  const scenario = SCENARIOS[caseId] as HarnessScenario | undefined;
  const [state, setState] = useState(scenario?.frames[0]);
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    if (!scenario) return;
    window.__harness = { setFrame: (index) => setState(scenario.frames[index]) };
  }, [scenario]);

  if (!scenario) return <main style={{ padding: 24 }}>ไม่พบ case {caseId}</main>;
  const log = (line: string) => setLines((rows) => [...rows, line]);

  return (
    <main style={{ minHeight: "100vh", background: "#F3F4F7", padding: 20, color: "#15171c" }}>
      <div style={{ maxWidth: 860, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <header style={{ background: "#15171c", color: "#fff", borderRadius: 12, padding: "16px 20px" }}>
          <div style={{ fontSize: 13, opacity: 0.75, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontFamily: "monospace" }}>{caseId}</span>
            {scenario.simulated ? <span>· {scenario.simulated}</span> : null}
            {scenario.bug ? <span style={{ background: "#E6041E", borderRadius: 4, padding: "0 6px", fontWeight: 600 }}>{scenario.bug}</span> : null}
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: "4px 0" }}>{scenario.title}</h1>
          <p style={{ fontSize: 13, opacity: 0.8, margin: 0 }}>Expected: {scenario.expected}</p>
        </header>
        <div data-testid="harness_target">{scenario.render({ state, setState, log })}</div>
        <section style={{ background: "#fff", border: "1px solid #d8dbe2", borderRadius: 12, padding: "12px 16px" }}>
          <h2 style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", color: "#8a909c", margin: "0 0 4px" }}>Event log</h2>
          {lines.length ? (
            <ol style={{ fontFamily: "monospace", fontSize: 12, margin: 0, paddingLeft: 18 }}>{lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
          ) : (
            <p style={{ fontSize: 12, color: "#8a909c", margin: 0 }}>ยังไม่มี event</p>
          )}
        </section>
      </div>
    </main>
  );
}
