"use client";

import { useEffect, useState } from "react";
import { KeyRound, Save } from "lucide-react";

import { readAuthValues, storeAuthValues } from "@/lib/api-client";

export function AuthSettings({ admin = false }: { admin?: boolean }) {
  const [accessToken, setAccessToken] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const values = readAuthValues();
    setAccessToken(values.accessToken);
    setAdminKey(values.adminKey);
  }, []);

  function save() {
    storeAuthValues(accessToken, adminKey);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  return (
    <section className="surface rounded p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="text-moss" size={18} />
        <h2 className="text-lg font-semibold text-ink">Authentication</h2>
      </div>
      <div className="mt-4 grid gap-3">
        <input
          className="focus-ring w-full rounded border border-ink/10 bg-white px-3 py-2 text-sm"
          placeholder="Supabase access token"
          value={accessToken}
          onChange={(event) => setAccessToken(event.target.value)}
        />
        {admin && (
          <input
            className="focus-ring w-full rounded border border-ink/10 bg-white px-3 py-2 text-sm"
            placeholder="Admin API key"
            value={adminKey}
            onChange={(event) => setAdminKey(event.target.value)}
          />
        )}
        <button
          type="button"
          onClick={save}
          className="focus-ring inline-flex items-center justify-center gap-2 rounded bg-moss px-4 py-2 text-sm font-semibold text-white hover:bg-moss/90"
        >
          <Save size={16} />
          {saved ? "Saved" : "Save credentials"}
        </button>
      </div>
    </section>
  );
}
