"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { FileText, Play, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";

import { AuthSettings } from "@/components/AuthSettings";
import { ModeToggle } from "@/components/ModeToggle";
import { apiUrl, authHeaders } from "@/lib/api-client";
import type { DetectionMode, SuspiciousDocument } from "@/lib/types";

export default function CheckPage() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<DetectionMode>("classical");
  const [uploaded, setUploaded] = useState<SuspiciousDocument | null>(null);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setUploaded(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setStatus(file ? "Uploading and extracting document text..." : "Preparing pasted text...");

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
      setBusy(false);
      setStatus("");
      setMessage(uploadData.error || "Could not submit document.");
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
    setBusy(false);
    setStatus("");
    if (!checkResponse.ok) {
      setMessage(checkData.error || "Could not run plagiarism check.");
      return;
    }
    localStorage.setItem("lastCheckId", String(checkData.id));
    router.push(`/results?id=${checkData.id}`);
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-semibold text-ink">Run Plagiarism Check</h1>
        <p className="mt-2 text-steel">Upload a suspicious document or paste text manually, then choose a detection mode.</p>
      </section>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="surface rounded p-5">
          <div className="flex items-center gap-2">
            <FileText className="text-moss" size={20} />
            <h2 className="text-xl font-semibold text-ink">Suspicious text</h2>
          </div>
          <textarea
            className="focus-ring mt-4 min-h-[280px] w-full resize-y rounded border border-ink/10 bg-white p-4 text-sm leading-7 text-ink"
            placeholder="Paste suspicious text here..."
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </section>

        <aside className="space-y-4">
          <AuthSettings />

          <section className="surface rounded p-5">
            <label className="focus-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded border border-dashed border-moss/50 bg-moss/5 px-5 py-8 text-center">
              <UploadCloud className="text-moss" size={30} />
              <span className="font-semibold text-ink">Upload suspicious document</span>
              <span className="text-sm text-steel">TXT, PDF, DOCX up to 12 MB</span>
              <input className="hidden" type="file" accept=".txt,.pdf,.docx" onChange={chooseFile} />
            </label>
            {file && (
              <div className="mt-4 rounded border border-ink/10 bg-paper p-3 text-sm text-steel">
                <p className="font-medium text-ink">{file.name}</p>
                <p>{Math.ceil(file.size / 1024)} KB selected</p>
              </div>
            )}
            {uploaded && (
              <div className="mt-4 rounded border border-moss/20 bg-moss/5 p-3 text-sm text-steel">
                <p className="font-medium text-ink">Extracted preview</p>
                <p className="mt-1">{uploaded.text_preview}</p>
              </div>
            )}
            {status && (
              <div className="mt-4 rounded border border-saffron/30 bg-saffron/10 p-3 text-sm text-ink">
                {status}
              </div>
            )}
          </section>

          <section className="surface rounded p-5">
            <h2 className="text-lg font-semibold text-ink">Detection mode</h2>
            <div className="mt-4">
              <ModeToggle value={mode} onChange={setMode} />
            </div>
          </section>

          {message && <p className="rounded border border-brick/30 bg-brick/10 p-3 text-sm text-brick">{message}</p>}

          <button
            type="submit"
            disabled={busy}
            className="focus-ring inline-flex w-full items-center justify-center gap-2 rounded bg-moss px-5 py-3 font-semibold text-white transition hover:bg-moss/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play size={18} />
            {busy ? "Analyzing..." : "Run Analysis"}
          </button>
        </aside>
      </form>
    </div>
  );
}
