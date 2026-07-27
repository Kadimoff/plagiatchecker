import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const links = [
  { href: "/", label: "Home" },
  { href: "/check", label: "Check" },
  { href: "/results", label: "Results" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/corpus", label: "Corpus" },
  { href: "/evaluation", label: "Evaluation" }
];

export function Footer() {
  return (
    <footer className="relative z-10 mt-16 border-t border-border bg-bg/60">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-dark to-accent-light text-bg">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="font-display text-base font-bold text-fg">
                Plagiarism Lab
              </span>
            </div>
            <p className="mt-3 text-sm text-muted">
              University-ready plagiarism detection powered by TF-IDF n-grams, cosine
              similarity, and optional SBERT + FAISS semantic retrieval.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm text-muted transition-colors hover:text-accent"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-8 border-t border-border pt-5 text-xs text-dim">
          © {new Date().getFullYear()} Text Plagiarism Detection System.
        </div>
      </div>
    </footer>
  );
}
