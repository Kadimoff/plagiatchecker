"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Clock, FileStack, Target } from "lucide-react";

import { AuthSettings } from "@/components/AuthSettings";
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
        <h1 className="text-3xl font-semibold text-ink">Experimental Evaluation</h1>
        <p className="mt-2 text-steel">Research-oriented metrics for retrieval quality and runtime.</p>
      </section>

      <AuthSettings />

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

      <section className="surface rounded p-5">
        <h2 className="text-xl font-semibold text-ink">Classical feature comparison</h2>
        <div className="mt-5 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d9ded7" />
              <XAxis dataKey="method" tick={{ fill: "#607482", fontSize: 12 }} />
              <YAxis tick={{ fill: "#607482", fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="score" fill="#41695b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-sm text-steel">
          Semantic acceleration is {result?.semantic_available ? "available" : "optional; install sentence-transformers and faiss-cpu to enable SBERT/FAISS"}.
        </p>
      </section>
    </div>
  );
}
