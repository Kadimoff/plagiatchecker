"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { FileUp, KeyRound, Trash2 } from "lucide-react";

import {
  apiErrorMessage,
  apiUrl,
  authHeaders,
  getAdminApiKey,
  setAdminApiKey
} from "@/lib/api-client";
import type { SourceDocument } from "@/lib/types";

export default function CorpusPage() {
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [adminKey, setAdminKey] = useState("");
  const [adminKeySaved, setAdminKeySaved] = useState(false);

  async function loadDocuments() {
    const response = await fetch(apiUrl("/documents/source"), { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) throw new Error(apiErrorMessage(data, "Could not load source documents."));
    setDocuments(data.documents ?? []);
  }

  useEffect(() => {
    const savedKey = getAdminApiKey();
    setAdminKey(savedKey);
    setAdminKeySaved(Boolean(savedKey));
    loadDocuments().catch(() => setMessage("Could not load source documents."));
  }, []);

  function saveAdminKey() {
    setAdminApiKey(adminKey);
    setAdminKeySaved(Boolean(adminKey.trim()));
    setMessage(adminKey.trim() ? "Admin key saved for this browser tab." : "Admin key cleared.");
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage("");
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(apiUrl("/documents/source"), {
      method: "POST",
      headers: authHeaders({ admin: true }),
      body: formData
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(apiErrorMessage(data, "Upload failed."));
      return;
    }
    setMessage(`${data.filename} was added to the reference corpus.`);
    await loadDocuments();
    event.target.value = "";
  }

  async function remove(id: string) {
    const response = await fetch(apiUrl(`/documents/source/${id}`), {
      method: "DELETE",
      headers: authHeaders({ admin: true })
    });
    if (!response.ok) {
      const data = await response.json();
      setMessage(apiErrorMessage(data, "Could not delete the source document."));
      return;
    }
    await loadDocuments();
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl font-bold text-fg">Reference Corpus</h1>
        <p className="mt-2 text-muted">Upload TXT, PDF, or DOCX source material used as comparison documents.</p>
      </section>

      <section className="surface p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="text-accent" size={20} />
          <h2 className="font-display text-lg font-semibold text-fg">Production admin access</h2>
        </div>
        <p className="mt-2 text-sm text-muted">
          Source upload and deletion require the ADMIN_API_KEY configured on the backend.
          The key is kept only for this browser tab.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={adminKey}
            onChange={(event) => {
              setAdminKey(event.target.value);
              setAdminKeySaved(false);
            }}
            className="focus-ring min-w-0 flex-1 rounded-lg border border-border bg-bg2 px-3 py-2 text-sm text-fg placeholder:text-dim"
            placeholder="Enter admin API key"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={saveAdminKey}
            className="focus-ring rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent transition hover:bg-accent/15"
          >
            {adminKeySaved ? "Saved" : "Save for session"}
          </button>
        </div>
      </section>

      <section className="surface p-5">
        <label className="focus-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-accent/50 bg-accent/5 px-6 py-10 text-center transition hover:bg-accent/10">
          <FileUp className="text-accent" size={30} />
          <span className="font-display font-semibold text-fg">Upload source documents</span>
          <span className="text-sm text-muted">TXT, PDF, DOCX up to 12 MB per file</span>
          <input className="hidden" type="file" accept=".txt,.pdf,.docx" onChange={upload} disabled={busy} />
        </label>
        {message && <p className="mt-3 text-sm text-muted">{message}</p>}
      </section>

      <section className="surface p-5">
        <h2 className="font-display text-xl font-semibold text-fg">Uploaded source documents</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="py-3 pr-4">File</th>
                <th className="py-3 pr-4">Size</th>
                <th className="py-3 pr-4">Preview</th>
                <th className="py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <tr key={document.id} className="border-b border-border align-top transition-colors hover:bg-bg2/60">
                  <td className="py-3 pr-4 font-medium text-fg">{document.filename}</td>
                  <td className="py-3 pr-4 text-muted">{Math.ceil(document.size / 1024)} KB</td>
                  <td className="py-3 pr-4 text-muted">{document.text_preview}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      className="focus-ring inline-flex items-center gap-2 rounded-lg border border-red/30 px-3 py-2 text-red transition hover:bg-red/10"
                      onClick={() => remove(document.id)}
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!documents.length && (
                <tr>
                  <td className="py-8 text-center text-muted" colSpan={4}>No source documents uploaded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
