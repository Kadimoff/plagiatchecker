import type { LucideIcon } from "lucide-react";

export function StatCard({
  title,
  value,
  detail,
  icon: Icon
}: {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <section className="surface rounded p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-steel">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-ink">{value}</p>
          <p className="mt-1 text-sm text-steel">{detail}</p>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded bg-moss/10 text-moss">
          <Icon size={22} />
        </span>
      </div>
    </section>
  );
}
