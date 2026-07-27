"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSearch, Search } from "lucide-react";

import { ProgressBar } from "@/components/ProgressBar";
import { TextHighlighter } from "@/components/TextHighlighter";
import { ScoreRing } from "@/components/ScoreRing";
import { SourceBars } from "@/components/SourceBars";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/Toast";
import { apiErrorMessage, apiUrl, authHeaders } from "@/lib/api-client";
import type { CheckResult } from "@/lib/types";

export default function ResultsPage() {
  const toast = useToast();
  const [checkId, setCheckId] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [message, setMessage] = useState("");

  const loadResult = useCallback(async (id: string) => {
    if (!id) return;
    setMessage("");
    const response = await fetch(apiUrl(`/checks/results/${encodeURIComponent(id)}`), { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) {
      setMessage(apiErrorMessage(data, "Result was not found."));
      return;
    }
    setResult(data);
  }, []);

  useEffect(() => {
    const browserParams = new URLSearchParams(window.location.search);
    const initialId = browserParams.get("id") || localStorage.getItem("lastCheckId") || "";
    setCheckId(initialId);
    if (initialId) {
      loadResult(initialId).catch(() => setMessage("Could not load the plagiarism result."));
    }
  }, [loadResult]);

  async function exportPdf() {
    if (!result) return;
    const response = await fetch(apiUrl("/reports/generate"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ checkId: result.id })
    });
    if (!response.ok) {
      const data = await response.json();
      const error = apiErrorMessage(data, "Could not generate the PDF report.");
      setMessage(error);
      toast.push(error, "error");
      return;
    }
    const data = await response.json();
    const url = data.url;
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.download = `plagiarism-report-${result.id}.pdf`;
    link.click();
    toast.push("Report exported.", "success");
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-fg">Results & Reports</h1>
          <p className="mt-2 text-muted">Review similarity levels, source matches, and highlighted passages.</p>
        </div>
        <div className="flex gap-2">
          <input
            className="focus-ring w-40 rounded-lg border border-border bg-bg2 px-3 py-2 text-sm text-fg placeholder:text-dim"
            placeholder="Report ID"
            value={checkId}
            onChange={(event) => setCheckId(event.target.value)}
          />
          <Button variant="outline" onClick={() => loadResult(checkId)}>
            <Search size={16} />
            Load
          </Button>
        </div>
      </section>

      {message && (
        <p className="rounded-lg border border-red/30 bg-red/10 p-3 text-sm text-red">{message}</p>
      )}

      {result ? (
        <>
          <ScrollReveal as="section" className="surface p-6">
            <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-center lg:justify-between">
              <ScoreRing value={result.overall_score} />
              <div className="text-center lg:text-left">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-accent">
                  Overall similarity
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold text-fg">
                  {result.suspicious_filename}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {result.method} · {result.runtime_ms} ms
                </p>
              </div>
              <div className="w-full max-w-md">
                <ProgressBar value={result.overall_score} />
                <div className="mt-3 flex justify-between text-xs text-muted">
                  <span>Low</span>
                  <span>Moderate</span>
                  <span>High</span>
                </div>
              </div>
              <Button variant="primary" onClick={exportPdf} className="py-3">
                <Download size={18} />
                Export PDF
              </Button>
            </div>
          </ScrollReveal>

          <ScrollReveal as="section" delay="d1" className="surface p-5">
            <div className="flex items-center gap-2">
              <FileSearch className="text-accent" size={20} />
              <h2 className="font-display text-xl font-semibold text-fg">Source distribution</h2>
            </div>
            <div className="mt-5">
              <SourceBars matches={result.matches} mode={result.mode} />
            </div>
          </ScrollReveal>

          <ScrollReveal as="section" delay="d2" className="surface p-5">
            <div className="flex items-center gap-2">
              <FileSearch className="text-accent" size={20} />
              <h2 className="font-display text-xl font-semibold text-fg">Top matched documents</h2>
            </div>
            <div className="mt-5 grid gap-4">
              {result.matches.map((match) => (
                <article key={match.source_id} className="rounded-lg border border-border bg-bg2 p-4">
                  <div className="grid gap-4 lg:grid-cols-[1fr_260px] lg:items-center">
                    <div>
                      <h3 className="font-display font-semibold text-fg">{match.source_filename}</h3>
                      <p className="mt-1 text-sm text-muted">
                        TF-IDF {Math.round(match.tfidf_score * 100)}% · Semantic{" "}
                        {Math.round(match.semantic_score * 100)}%
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <ProgressBar value={match.final_score} />
                      <span className="w-14 text-right font-display font-semibold text-fg">
                        {Math.round(match.final_score * 100)}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3">
                    {match.passages.map((passage, index) => (
                      <TextHighlighter key={`${match.source_id}-${index}`} passage={passage} />
                    ))}
                    {!match.passages.length && (
                      <p className="text-sm text-muted">
                        No exact passage overlap was found for this match.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </ScrollReveal>
        </>
      ) : (
        <section className="surface p-8 text-center text-muted">
          Run a plagiarism check first, or load an existing report by ID.
        </section>
      )}
    </div>
  );
}
