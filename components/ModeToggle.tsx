"use client";

import type { DetectionMode } from "@/lib/types";

const modes: { value: DetectionMode; label: string; detail: string }[] = [
  { value: "classical", label: "Classical", detail: "TF-IDF, n-grams, cosine" },
  { value: "semantic", label: "Semantic", detail: "SBERT + FAISS when installed" },
  { value: "hybrid", label: "Hybrid", detail: "0.6 TF-IDF + 0.4 semantic" }
];

export function ModeToggle({
  value,
  onChange
}: {
  value: DetectionMode;
  onChange: (mode: DetectionMode) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          onClick={() => onChange(mode.value)}
          className={`focus-ring rounded-lg border px-4 py-3 text-left transition ${
            value === mode.value
              ? "border-accent bg-accent text-bg shadow-glow"
              : "border-border bg-bg2 text-fg2 hover:border-accent/50 hover:text-fg"
          }`}
        >
          <span className="block font-display text-sm font-semibold">{mode.label} Plagiarism Check</span>
          <span className={`mt-1 block text-xs ${value === mode.value ? "text-bg/70" : "text-muted"}`}>
            {mode.detail}
          </span>
        </button>
      ))}
    </div>
  );
}
