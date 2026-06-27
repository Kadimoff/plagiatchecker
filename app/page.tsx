import Link from "next/link";
import { ArrowRight, ClipboardEdit, FileSearch, LibraryBig } from "lucide-react";

const actions = [
  { href: "/check", label: "Upload Document", icon: FileSearch },
  { href: "/check", label: "Paste Text", icon: ClipboardEdit },
  { href: "/results", label: "View Reports", icon: LibraryBig }
];

export default function HomePage() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
      <section className="py-8 lg:py-14">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Academic integrity platform</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-tight text-ink sm:text-5xl">
          Text Plagiarism Detection System
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-steel">
          Upload or paste suspicious writing, compare it against a managed reference corpus, and receive
          similarity scores with highlighted matched passages. The system supports classical TF-IDF
          analysis, semantic retrieval, and a weighted hybrid mode for university review workflows.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                href={action.href}
                className="focus-ring inline-flex items-center gap-2 rounded bg-moss px-5 py-3 text-sm font-semibold text-white transition hover:bg-moss/90"
              >
                <Icon size={18} />
                {action.label}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="surface rounded p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink">Detection Pipeline</h2>
            <p className="mt-1 text-sm text-steel">Azerbaijani/English friendly text processing.</p>
          </div>
          <ArrowRight className="text-moss" />
        </div>
        <div className="mt-6 grid gap-3">
          {[
            "Clean and tokenize extracted text",
            "Remove stopwords and generate word 4-grams",
            "Build character 5-8 gram features",
            "Compute TF-IDF cosine similarity",
            "Optionally retrieve SBERT/FAISS semantic candidates",
            "Highlight passages and export a PDF report"
          ].map((item, index) => (
            <div key={item} className="flex items-center gap-3 rounded border border-ink/10 bg-paper px-4 py-3">
              <span className="flex h-7 w-7 items-center justify-center rounded bg-saffron/20 text-sm font-semibold text-ink">
                {index + 1}
              </span>
              <span className="text-sm text-ink">{item}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
