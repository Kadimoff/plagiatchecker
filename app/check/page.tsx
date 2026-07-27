"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { AlertTriangle, FileText, Play, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";

import { ModeToggle } from "@/components/ModeToggle";
import { ScanReveal } from "@/components/ScanReveal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/Toast";
import { apiErrorMessage, apiUrl, authHeaders } from "@/lib/api-client";
import type { DetectionMode, SuspiciousDocument } from "@/lib/types";

export default function CheckPage() {
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<DetectionMode>("classical");
  const [uploaded, setUploaded] = useState<SuspiciousDocument | null>(null);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [sourceCount, setSourceCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    fetch(apiUrl("/documents/source"), { headers: authHeaders() })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(apiErrorMessage(data, "Could not load source documents."));
        if (active) setSourceCount(Array.isArray(data.documents) ? data.documents.length : 0);
      })
      .catch(() => {
        if (active) setSourceCount(null);
      });

    return () => {
      active = false;
    };
  }, []);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setUploaded(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sourceCount === 0) {
      const error = "Upload at least one source document to the Reference Corpus before running a check.";
      setMessage(error);
      toast.push(error, "error");
      return;
    }

    setBusy(true);
    setMessage("");
    setStatus(file ? "Uploading and extracting document text..." : "Preparing pasted text...");

    try {
      const formData = new FormData();
      if (file) formData.append("file", file);
      formData.append("text", text);

      const uploadResponse = await fetch(apiUrl("/documents/suspicious"), {
        method: "POST",
        headers: authHeaders(),
        body: formData
      });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) {
        const error = apiErrorMessage(uploadData, "Could not submit document.");
        setMessage(error);
        toast.push(error, "error");
        return;
      }

      setUploaded(uploadData);
      setStatus(`Running ${mode} plagiarism analysis...`);

      const checkResponse = await fetch(apiUrl("/checks/run"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ suspiciousId: uploadData.id, mode, topK: 10 })
      });
      const checkData = await checkResponse.json();
      if (!checkResponse.ok) {
        const error = apiErrorMessage(checkData, "Could not run plagiarism check.");
        if (error.toLowerCase().includes("source document")) setSourceCount(0);
        setMessage(error);
        toast.push(error, "error");
        return;
      }

      localStorage.setItem("lastCheckId", String(checkData.id));
      toast.push("Analysis complete.", "success");
      router.push(`/results?id=${checkData.id}`);
    } catch {
      const error = "Could not connect to the plagiarism service. Please try again.";
      setMessage(error);
      toast.push(error, "error");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  const scanText = text || uploaded?.text_preview || "";

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl font-bold text-fg">Run Plagiarism Check</h1>
        <p className="mt-2 text-muted">
          Upload a suspicious document or paste text manually, then choose a detection mode.
        </p>
      </section>

      {sourceCount === 0 && (
        <section
          role="alert"
          className="flex flex-col gap-4 rounded-xl border border-amber/30 bg-amber/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber" size={20} />
            <div>
              <p className="font-display font-semibold text-fg">Reference corpus is empty</p>
              <p className="mt-1 text-sm text-muted">
                Add at least one source document before checking suspicious text.
              </p>
            </div>
          </div>
          <Link
            href="/corpus"
            className="focus-ring inline-flex shrink-0 items-center justify-center rounded-lg bg-amber px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Add source documents
          </Link>
        </section>
      )}

      {scanText.trim() && (
        <ScanReveal
          text={scanText}
          active
          status={busy ? status || "Scanning against source corpus…" : "Preview — ready to scan"}
        />
      )}

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="surface p-5">
          <div className="flex items-center gap-2">
            <FileText className="text-accent" size={20} />
            <h2 className="font-display text-xl font-semibold text-fg">Suspicious text</h2>
          </div>
          <textarea
            className="focus-ring mt-4 min-h-[280px] w-full resize-y rounded-lg border border-border bg-bg2 p-4 text-sm leading-7 text-fg placeholder:text-dim"
            placeholder="Paste suspicious text here..."
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </section>

        <aside className="space-y-4">
          <section className="surface p-5">
            <label className="focus-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-accent/50 bg-accent/5 px-5 py-8 text-center transition hover:bg-accent/10">
              <UploadCloud className="text-accent" size={30} />
              <span className="font-display font-semibold text-fg">Upload suspicious document</span>
              <span className="text-sm text-muted">TXT, PDF, DOCX up to 12 MB</span>
              <input className="hidden" type="file" accept=".txt,.pdf,.docx" onChange={chooseFile} />
            </label>
            {file && (
              <div className="mt-4 rounded-lg border border-border bg-bg2 p-3 text-sm text-muted">
                <p className="font-medium text-fg">{file.name}</p>
                <p>{Math.ceil(file.size / 1024)} KB selected</p>
              </div>
            )}
            {uploaded && (
              <div className="mt-4 rounded-lg border border-accent/20 bg-accent/5 p-3 text-sm text-muted">
                <p className="font-medium text-fg">Extracted preview</p>
                <p className="mt-1">{uploaded.text_preview}</p>
              </div>
            )}
            {status && !busy && (
              <div className="mt-4 rounded-lg border border-amber/30 bg-amber/10 p-3 text-sm text-fg">
                {status}
              </div>
            )}
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-lg font-semibold text-fg">Detection mode</h2>
            <div className="mt-4">
              <ModeToggle value={mode} onChange={setMode} />
            </div>
          </section>

          {message && (
            <p className="rounded-lg border border-red/30 bg-red/10 p-3 text-sm text-red">{message}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={busy || sourceCount === 0}
            className="w-full py-3"
          >
            <Play size={18} />
            {busy ? "Analyzing..." : sourceCount === 0 ? "Add Source Documents First" : "Run Analysis"}
          </Button>
        </aside>
      </form>
    </div>
  );
}
