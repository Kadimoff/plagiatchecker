"use client";

import { useEffect, useState } from "react";

function toneFor(pct: number): { stroke: string; text: string } {
  if (pct >= 70) return { stroke: "rgb(var(--red))", text: "text-red" };
  if (pct >= 35) return { stroke: "rgb(var(--amber))", text: "text-amber" };
  return { stroke: "rgb(var(--accent))", text: "text-accent" };
}

export function ScoreRing({
  value,
  size = 160,
  stroke = 12,
  label = "similarity"
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(1, value));
  const pct = Math.round(clamped * 100);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const tone = toneFor(pct);

  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(pct), 80);
    return () => window.clearTimeout(id);
  }, [pct]);

  const offset = circ * (1 - shown / 100);

  return (
    <div
      className="relative"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${pct}% ${label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--border))"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 1.1s cubic-bezier(0.4, 0, 0.2, 1)",
            filter: "drop-shadow(0 0 8px rgb(var(--accent) / 0.25))"
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-display text-3xl font-bold ${tone.text}`}>{pct}%</span>
        <span className="text-xs text-muted">{label}</span>
      </div>
    </div>
  );
}
