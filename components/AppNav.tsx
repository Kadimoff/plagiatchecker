import Link from "next/link";
import { BarChart3, BookOpenCheck, FileSearch, FlaskConical, Home, UploadCloud } from "lucide-react";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/check", label: "Check", icon: FileSearch },
  { href: "/corpus", label: "Corpus", icon: UploadCloud },
  { href: "/results", label: "Reports", icon: BookOpenCheck },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/evaluation", label: "Evaluation", icon: FlaskConical }
];

export function AppNav() {
  return (
    <header className="border-b border-ink/10 bg-paper/85 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <Link href="/" className="flex items-center gap-3 text-ink">
          <span className="flex h-10 w-10 items-center justify-center rounded bg-moss text-white">
            <BookOpenCheck size={22} />
          </span>
          <span>
            <span className="block text-base font-semibold">Plagiarism Lab</span>
            <span className="block text-xs text-steel">University research workflow</span>
          </span>
        </Link>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="focus-ring inline-flex items-center gap-2 rounded border border-ink/10 bg-white px-3 py-2 text-sm font-medium text-ink transition hover:border-moss/40 hover:text-moss"
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
