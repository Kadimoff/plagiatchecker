"use client";

import { useEffect, useState } from "react";
import { Activity, Database, Files, Percent } from "lucide-react";

import { ProgressBar } from "@/components/ProgressBar";
import { StatCard } from "@/components/StatCard";
import { apiUrl, authHeaders } from "@/lib/api-client";
import type { DashboardStats } from "@/lib/types";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    fetch(apiUrl("/dashboard"), { headers: authHeaders() }).then((res) => res.json()).then(setStats).catch(() => setStats(null));
  }, []);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl font-bold text-fg">Dashboard</h1>
        <p className="mt-2 text-muted">Operational overview for document checks and corpus growth.</p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Checked documents" value={String(stats?.total_checked ?? 0)} detail="Total plagiarism analyses" icon={Files} />
        <StatCard title="Source documents" value={String(stats?.source_documents ?? 0)} detail="Reference corpus size" icon={Database} />
        <StatCard
          title="Average similarity"
          value={`${Math.round((stats?.average_similarity ?? 0) * 100)}%`}
          detail="Across stored reports"
          icon={Percent}
        />
      </div>

      <section className="surface p-5">
        <div className="flex items-center gap-2">
          <Activity className="text-accent" size={20} />
          <h2 className="font-display text-xl font-semibold text-fg">Recent plagiarism checks</h2>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="py-3 pr-4">Document</th>
                <th className="py-3 pr-4">Mode</th>
                <th className="py-3 pr-4">Similarity</th>
                <th className="py-3 pr-4">Runtime</th>
                <th className="py-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.recent_checks ?? []).map((check) => (
                <tr key={check.id} className="border-b border-border transition-colors hover:bg-bg2/60">
                  <td className="py-3 pr-4 font-medium text-fg">{check.suspicious_filename}</td>
                  <td className="py-3 pr-4 capitalize text-muted">{check.mode}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <ProgressBar value={check.overall_score} />
                      <span className="w-12 text-right text-fg">{Math.round(check.overall_score * 100)}%</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-muted">{check.runtime_ms} ms</td>
                  <td className="py-3 text-muted">{new Date(check.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!stats?.recent_checks?.length && (
                <tr>
                  <td className="py-8 text-center text-muted" colSpan={5}>No checks have been run yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
