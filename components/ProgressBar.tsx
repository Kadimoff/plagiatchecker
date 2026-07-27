export function ProgressBar({ value }: { value: number }) {
  const percent = Math.max(0, Math.min(100, Math.round(value * 100)));
  const tone = percent >= 70 ? "bg-brick" : percent >= 35 ? "bg-saffron" : "bg-moss";

  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-bg3" aria-label={`${percent}%`}>
      <div
        className={`h-full rounded-full ${tone} transition-[width] duration-700 ease-out`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
