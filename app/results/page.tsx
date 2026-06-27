"use client";

import { useEffect, useState } from "react";
import { Download, FileSearch, Search } from "lucide-react";

import { AuthSettings } from "@/components/AuthSettings";
import { ProgressBar } from "@/components/ProgressBar";
import { TextHighlighter } from "@/components/TextHighlighter";
import { apiUrl, authHeaders } from "@/lib/api-client";
import type { CheckResult } from "@/lib/types";

export default function ResultsPage() {
  const [checkId, setCheckId] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const browserParams = new URLSearchParams(window.location.search);
    const initialId = browserParams.get("id") || localStorage.getItem("lastCheckId") || "";
    setCheckId(initialId);
    if (initialId) {
      loadResult(initialId).catch(() => setMessage("Could not load the plagiarism result."));
    }
  }, []);

  async function loadResult(id = checkId) {
    if (!id) return;
    setMessage("");
    const response = await fetch(apiUrl(`/checks/results/${encodeURIComponent(id)}`), { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Result was not found.");
      return;
    }
    setResult(data);
  }

  async function exportPdf() {
    if (!result) return;
    const response = await fetch(apiUrl("/reports/generate"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ checkId: result.id })
    });
    if (!response.ok) {
      setMessage("Could not generate the PDF report.");
      return;
    }
    const data = await response.json();
    const url = data.url;
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.download = `plagiarism-report-${result.id}.pdf`;
    link.click();
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-ink">Results & Reports</h1>
          <p className="mt-2 text-steel">Review similarity levels, source matches, and highlighted passages.</p>
        </div>
        <div className="flex gap-2">
          <input
            className="focus-ring w-40 rounded border border-ink/10 bg-white px-3 py-2 text-sm"
            placeholder="Report ID"
            value={checkId}
            onChange={(event) => setCheckId(event.target.value)}
          />
          <button
            type="button"
            className="focus-ring inline-flex items-center gap-2 rounded border border-ink/10 bg-white px-4 py-2 text-sm font-semibold text-ink hover:border-moss/40"
            onClick={() => loadResult()}
          >
            <Search size={16} />
            Load
          </button>
        </div>
      </section>

      {message && <p className="rounded border border-brick/30 bg-brick/10 p-3 text-sm text-brick">{message}</p>}

      <AuthSettings />

      {result ? (
        <>
          <section className="surface rounded p-5">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-moss">Overall similarity</p>
                <h2 className="mt-2 text-5xl font-semibold text-ink">{Math.round(result.overall_score * 100)}%</h2>
                <p className="mt-2 text-sm text-steel">{result.suspicious_filename} · {result.method}</p>
              </div>
              <div className="w-full max-w-xl">
                <ProgressBar value={result.overall_score} />
                <div className="mt-3 flex justify-between text-sm text-steel">
                  <span>Low</span>
                  <span>Moderate</span>
                  <span>High</span>
                </div>
              </div>
              <button
                type="button"
                className="focus-ring inline-flex items-center justify-center gap-2 rounded bg-moss px-5 py-3 font-semibold text-white hover:bg-moss/90"
                onClick={exportPdf}
              >
                <Download size={18} />
                Export PDF
              </button>
            </div>
          </section>

          <section className="surface rounded p-5">
            <div className="flex items-center gap-2">
              <FileSearch className="text-moss" size={20} />
              <h2 className="text-xl font-semibold text-ink">Top matched documents</h2>
            </div>
            <div className="mt-5 grid gap-4">
              {result.matches.map((match) => (
                <article key={match.source_id} className="rounded border border-ink/10 bg-white p-4">
                  <div className="grid gap-4 lg:grid-cols-[1fr_260px] lg:items-center">
                    <div>
                      <h3 className="font-semibold text-ink">{match.source_filename}</h3>
                      <p className="mt-1 text-sm text-steel">
                        TF-IDF {Math.round(match.tfidf_score * 100)}% · Semantic {Math.round(match.semantic_score * 100)}%
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <ProgressBar value={match.final_score} />
                      <span className="w-14 text-right font-semibold text-ink">{Math.round(match.final_score * 100)}%</span>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3">
                    {match.passages.map((passage, index) => (
                      <TextHighlighter key={`${match.source_id}-${index}`} passage={passage} />
                    ))}
                    {!match.passages.length && <p className="text-sm text-steel">No exact passage overlap was found for this match.</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : (
        <section className="surface rounded p-8 text-center text-steel">
          Run a plagiarism check first, or load an existing report by ID.
        </section>
      )}
    </div>
  );
}
