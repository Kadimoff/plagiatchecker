import type { MatchPassage } from "@/lib/types";

export function TextHighlighter({ passage }: { passage: MatchPassage }) {
  const words = passage.overlap.flatMap((gram) => gram.split(" ")).filter(Boolean);
  const pattern = words.length ? new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi") : null;
  const parts = pattern ? passage.suspicious.split(pattern) : [passage.suspicious];

  return (
    <div className="rounded-lg border border-border bg-bg2 p-4">
      <p className="text-sm leading-7 text-fg2">
        {parts.map((part, index) => {
          const highlighted = words.some((word) => word.toLowerCase() === part.toLowerCase());
          return highlighted ? (
            <mark
              key={`${part}-${index}`}
              className="rounded bg-red/20 px-1 text-red underline decoration-red/50"
            >
              {part}
            </mark>
          ) : (
            <span key={`${part}-${index}`}>{part}</span>
          );
        })}
      </p>
      <p className="mt-3 border-l-4 border-accent/50 pl-3 text-sm text-muted">
        {passage.source}
      </p>
    </div>
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
