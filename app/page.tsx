import { ArrowRight, ClipboardEdit, FileSearch, LibraryBig } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Button } from "@/components/ui/Button";

const actions = [
  { href: "/check", label: "Upload Document", icon: FileSearch, variant: "primary" as const },
  { href: "/check", label: "Paste Text", icon: ClipboardEdit, variant: "outline" as const },
  { href: "/results", label: "View Reports", icon: LibraryBig, variant: "ghost" as const }
];

const pipeline = [
  "Clean and tokenize extracted text",
  "Remove stopwords and generate word 4-grams",
  "Build character 5-8 gram features",
  "Compute TF-IDF cosine similarity",
  "Optionally retrieve SBERT/FAISS semantic candidates",
  "Highlight passages and export a PDF report"
];

export default function HomePage() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
      <ScrollReveal as="section" className="py-6 lg:py-12">
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-4 py-1.5 text-xs font-medium text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Academic integrity platform
        </span>
        <h1 className="mt-5 max-w-4xl font-display text-4xl font-bold leading-tight text-fg sm:text-5xl">
          Text Plagiarism <span className="text-accent">Detection System</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
          Upload or paste suspicious writing, compare it against a managed reference corpus, and
          receive similarity scores with highlighted matched passages. Supports classical TF-IDF
          analysis, semantic retrieval, and a weighted hybrid mode for university review workflows.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Button key={action.label} href={action.href} variant={action.variant}>
                <Icon size={18} />
                {action.label}
              </Button>
            );
          })}
        </div>
      </ScrollReveal>

      <ScrollReveal as="section" delay="d2" className="surface p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-fg">Detection Pipeline</h2>
            <p className="mt-1 text-sm text-muted">Azerbaijani/English friendly text processing.</p>
          </div>
          <ArrowRight className="text-accent" />
        </div>
        <div className="mt-6 grid gap-3">
          {pipeline.map((item, index) => (
            <ScrollReveal
              key={item}
              delay={`d${Math.min(index + 1, 4)}` as "d1" | "d2" | "d3" | "d4"}
              className="flex items-center gap-3 rounded-lg border border-border bg-bg2 px-4 py-3 transition-colors hover:border-borderh"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent/15 font-display text-sm font-semibold text-accent">
                {index + 1}
              </span>
              <span className="text-sm text-fg2">{item}</span>
            </ScrollReveal>
          ))}
        </div>
      </ScrollReveal>
    </div>
  );
}
