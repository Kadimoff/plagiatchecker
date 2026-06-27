"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { FileUp, Trash2 } from "lucide-react";

import { AuthSettings } from "@/components/AuthSettings";
import { apiUrl, authHeaders } from "@/lib/api-client";
import type { SourceDocument } from "@/lib/types";

export default function CorpusPage() {
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadDocuments() {
    const response = await fetch(apiUrl("/documents/source"), { headers: authHeaders() });
    const data = await response.json();
    setDocuments(data.documents ?? []);
  }

  useEffect(() => {
    loadDocuments().catch(() => setMessage("Could not load source documents."));
  }, []);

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
      setMessage(data.error || "Upload failed.");
      return;
    }
    setMessage(`${data.filename} was added to the reference corpus.`);
    await loadDocuments();
    event.target.value = "";
  }

  async function remove(id: string) {
    await fetch(apiUrl(`/documents/source/${id}`), {
      method: "DELETE",
      headers: authHeaders({ admin: true })
    });
    await loadDocuments();
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-semibold text-ink">Reference Corpus</h1>
        <p className="mt-2 text-steel">Upload TXT, PDF, or DOCX source material used as comparison documents.</p>
      </section>

      <AuthSettings admin />

      <section className="surface rounded p-5">
        <label className="focus-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded border border-dashed border-moss/50 bg-moss/5 px-6 py-10 text-center">
          <FileUp className="text-moss" size={30} />
          <span className="font-semibold text-ink">Upload source documents</span>
          <span className="text-sm text-steel">TXT, PDF, DOCX up to 12 MB per file</span>
          <input className="hidden" type="file" accept=".txt,.pdf,.docx" onChange={upload} disabled={busy} />
        </label>
        {message && <p className="mt-3 text-sm text-steel">{message}</p>}
      </section>

      <section className="surface rounded p-5">
        <h2 className="text-xl font-semibold text-ink">Uploaded source documents</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-ink/10 text-steel">
              <tr>
                <th className="py-3 pr-4">File</th>
                <th className="py-3 pr-4">Size</th>
                <th className="py-3 pr-4">Preview</th>
                <th className="py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <tr key={document.id} className="border-b border-ink/10 align-top">
                  <td className="py-3 pr-4 font-medium text-ink">{document.filename}</td>
                  <td className="py-3 pr-4 text-steel">{Math.ceil(document.size / 1024)} KB</td>
                  <td className="py-3 pr-4 text-steel">{document.text_preview}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      className="focus-ring inline-flex items-center gap-2 rounded border border-brick/30 px-3 py-2 text-brick hover:bg-brick/10"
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
                  <td className="py-8 text-center text-steel" colSpan={4}>No source documents uploaded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
