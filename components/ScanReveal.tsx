"use client";

import { useEffect, useRef, useState } from "react";

type Range = { start: number; end: number };

type Segment = { text: string; match: boolean; matchIndex: number };

function buildSegments(text: string, ranges: Range[]): Segment[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let cursor = 0;
  let matchIdx = 0;
  for (const r of sorted) {
    const start = Math.max(r.start, cursor);
    if (start > cursor) out.push({ text: text.slice(cursor, start), match: false, matchIndex: -1 });
    if (r.end > start) {
      out.push({ text: text.slice(start, r.end), match: true, matchIndex: matchIdx++ });
      cursor = r.end;
    }
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), match: false, matchIndex: -1 });
  return out;
}

const DURATION = 2600;

export function ScanReveal({
  text,
  active,
  status = "Scanning against source corpus…",
  ranges
}: {
  text: string;
  active: boolean;
  status?: string;
  ranges?: Range[];
}) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const reducedRef = useRef(false);

  useEffect(() => {
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (!active) {
      setProgress(ranges && ranges.length ? 1 : 0);
      return;
    }
    if (reducedRef.current) {
      setProgress(1);
      return;
    }
    startRef.current = performance.now();

    const cosmetic = !ranges || ranges.length === 0;
    const tick = (now: number) => {
      const p = Math.min((now - startRef.current) / DURATION, 1);
      setProgress(p);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else if (cosmetic) {
        // Cosmetic (preview) mode: loop the sweep so the animation stays alive.
        startRef.current = now;
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, ranges]);

  const segments = ranges && ranges.length ? buildSegments(text, ranges) : null;
  const matchTotal = ranges?.length ?? 0;
  const litCount = Math.floor(progress * matchTotal);
  const pct = Math.round(progress * 100);

  return (
    <div className="relative overflow-hidden rounded-xl border border-accent/40 bg-bg2">
      <div className="relative max-h-[280px] overflow-auto p-5 text-sm leading-relaxed text-fg2">
        {segments ? (
          <p>
            {segments.map((seg, i) =>
              seg.match ? (
                <mark
                  key={i}
                  className={`rounded px-0.5 transition-colors duration-300 ${
                    seg.matchIndex < litCount
                      ? "bg-red/25 text-red underline decoration-red/50"
                      : "bg-transparent text-fg2"
                  }`}
                >
                  {seg.text}
                </mark>
              ) : (
                <span key={i}>{seg.text}</span>
              )
            )}
          </p>
        ) : (
          <p className="whitespace-pre-wrap">{text || "Awaiting text…"}</p>
        )}

        {/* Sweep line */}
        {active && !reducedRef.current && (
          <div
            className="pointer-events-none absolute left-0 right-0 h-0.5"
            style={{
              top: `${progress * 100}%`,
              background:
                "linear-gradient(90deg, transparent, rgb(var(--accent)), transparent)",
              boxShadow:
                "0 0 16px rgb(var(--accent) / 0.7), 0 0 48px rgb(var(--accent) / 0.3)",
              transition: "top 0.08s linear"
            }}
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-bg3/40 px-5 py-3">
        <span className="flex items-center gap-2 text-sm text-muted">
          {active && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
          )}
          {active ? status : "Ready"}
        </span>
        <span className="font-display text-sm font-semibold text-accent">{pct}%</span>
      </div>
      <div className="h-1 w-full bg-bg">
        <div
          className="h-full bg-gradient-to-r from-accent-dark to-accent-light"
          style={{ width: `${pct}%`, transition: "width 0.08s linear" }}
        />
      </div>
    </div>
  );
}
