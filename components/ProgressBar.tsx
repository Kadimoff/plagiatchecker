export function ProgressBar({ value }: { value: number }) {
  const percent = Math.max(0, Math.min(100, Math.round(value * 100)));
  const tone = percent >= 70 ? "bg-brick" : percent >= 35 ? "bg-saffron" : "bg-moss";

  return (
    <div className="h-3 w-full overflow-hidden rounded bg-ink/10" aria-label={`${percent}%`}>
      <div className={`h-full ${tone}`} style={{ width: `${percent}%` }} />
    </div>
  );
}
