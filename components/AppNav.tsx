"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, BookOpenCheck, FileSearch, FlaskConical, Home, UploadCloud } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/check", label: "Check", icon: FileSearch },
  { href: "/corpus", label: "Corpus", icon: UploadCloud },
  { href: "/results", label: "Reports", icon: BookOpenCheck },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/evaluation", label: "Evaluation", icon: FlaskConical }
];

export function AppNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? "border-b border-border bg-bg/70 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <nav className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <Link href="/" className="flex items-center gap-3 text-fg">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-accent-dark to-accent text-bg shadow-glow">
            <BookOpenCheck size={22} />
          </span>
          <span>
            <span className="block font-display text-base font-bold">Plagiarism Lab</span>
            <span className="block text-xs text-muted">University research workflow</span>
          </span>
        </Link>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`focus-ring inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "border-accent/60 bg-accent/10 text-accent"
                    : "border-border bg-card/50 text-fg2 hover:border-accent/40 hover:text-accent"
                }`}
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
