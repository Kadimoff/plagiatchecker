import type { MatchPassage } from "@/lib/types";

export function TextHighlighter({ passage }: { passage: MatchPassage }) {
  const words = passage.overlap.flatMap((gram) => gram.split(" ")).filter(Boolean);
  const pattern = words.length ? new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi") : null;
  const parts = pattern ? passage.suspicious.split(pattern) : [passage.suspicious];

  return (
    <div className="rounded border border-ink/10 bg-paper p-4">
      <p className="text-sm leading-7 text-ink">
        {parts.map((part, index) => {
          const highlighted = words.some((word) => word.toLowerCase() === part.toLowerCase());
          return highlighted ? (
            <mark key={`${part}-${index}`} className="rounded bg-saffron/35 px-1 text-ink">
              {part}
            </mark>
          ) : (
            <span key={`${part}-${index}`}>{part}</span>
          );
        })}
      </p>
      <p className="mt-3 border-l-4 border-moss/40 pl-3 text-sm text-steel">{passage.source}</p>
    </div>
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
