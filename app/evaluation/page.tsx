"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Clock, FileStack, Target } from "lucide-react";

import { StatCard } from "@/components/StatCard";
import { apiUrl, authHeaders } from "@/lib/api-client";
import type { EvaluationResult } from "@/lib/types";

export default function EvaluationPage() {
  const [result, setResult] = useState<EvaluationResult | null>(null);

  useEffect(() => {
    fetch(apiUrl("/evaluation"), { headers: authHeaders() }).then((res) => res.json()).then(setResult).catch(() => setResult(null));
  }, []);

  const chartData = [
    { method: "Word n-gram TF-IDF", score: Math.round((result?.word_ngram_score ?? 0) * 100) },
    { method: "Char n-gram TF-IDF", score: Math.round((result?.char_ngram_score ?? 0) * 100) }
  ];

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl font-bold text-fg">Experimental Evaluation</h1>
        <p className="mt-2 text-muted">Research-oriented metrics for retrieval quality and runtime.</p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          title="Precision@K"
          value={`${Math.round((result?.precision_at_k ?? 0) * 100)}%`}
          detail="Relevant results among top matches"
          icon={Target}
        />
        <StatCard
          title="Recall@K"
          value={`${Math.round((result?.recall_at_k ?? 0) * 100)}%`}
          detail="Relevant corpus items retrieved"
          icon={FileStack}
        />
        <StatCard
          title="Runtime"
          value={`${result?.runtime_ms ?? 0} ms`}
          detail={`${result?.documents_processed ?? 0} documents processed`}
          icon={Clock}
        />
      </div>

      <section className="surface p-5">
        <h2 className="font-display text-xl font-semibold text-fg">Classical feature comparison</h2>
        <div className="mt-5 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
              <XAxis dataKey="method" tick={{ fill: "rgb(var(--muted))", fontSize: 12 }} />
              <YAxis tick={{ fill: "rgb(var(--muted))", fontSize: 12 }} />
              <Tooltip
                cursor={{ fill: "rgb(var(--accent) / 0.08)" }}
                contentStyle={{
                  background: "rgb(var(--card))",
                  border: "1px solid rgb(var(--border))",
                  borderRadius: 8,
                  color: "rgb(var(--fg))"
                }}
                labelStyle={{ color: "rgb(var(--muted))" }}
                itemStyle={{ color: "rgb(var(--fg))" }}
              />
              <Bar dataKey="score" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-sm text-muted">
          Semantic acceleration is {result?.semantic_available ? "available" : "optional; install sentence-transformers and faiss-cpu to enable SBERT/FAISS"}.
        </p>
      </section>
    </div>
  );
}
