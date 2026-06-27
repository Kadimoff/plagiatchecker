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
          className={`focus-ring rounded border px-4 py-3 text-left transition ${
            value === mode.value
              ? "border-moss bg-moss text-white"
              : "border-ink/10 bg-white text-ink hover:border-moss/50"
          }`}
        >
          <span className="block text-sm font-semibold">{mode.label} Plagiarism Check</span>
          <span className={`mt-1 block text-xs ${value === mode.value ? "text-white/80" : "text-steel"}`}>
            {mode.detail}
          </span>
        </button>
      ))}
    </div>
  );
}
