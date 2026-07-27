"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import type { DetectionMode, MatchResult } from "@/lib/types";

export function SourceBars({
  matches,
  mode
}: {
  matches: MatchResult[];
  mode?: DetectionMode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 60);
    return () => window.clearTimeout(id);
  }, []);

  const top = [...matches]
    .sort((a, b) => b.final_score - a.final_score)
    .slice(0, 6);

  if (top.length === 0) {
    return (
      <p className="text-sm text-muted">No matched sources returned for this check.</p>
    );
  }

  const showComposition = mode === "hybrid";

  return (
    <div className="space-y-4">
      {top.map((m) => {
        const pct = Math.round(m.final_score * 100);
        const tfidfPct = Math.round(m.tfidf_score * 100);
        const semPct = Math.round(m.semantic_score * 100);
        const barTone =
          pct >= 70
            ? "from-red to-amber"
            : pct >= 35
              ? "from-amber to-accent"
              : "from-accent to-cyan";
        return (
          <div key={m.source_id} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 truncate text-fg2">
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted" />
                <span className="truncate">{m.source_filename}</span>
              </span>
              <span className="font-display font-semibold text-fg">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-bg3">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${barTone}`}
                style={{
                  width: mounted ? `${pct}%` : "0%",
                  transition: "width 0.9s cubic-bezier(0.4, 0, 0.2, 1)"
                }}
              />
            </div>
            {showComposition && (
              <div className="flex justify-between text-xs text-dim">
                <span>TF-IDF {tfidfPct}%</span>
                <span>Semantic {semPct}%</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
