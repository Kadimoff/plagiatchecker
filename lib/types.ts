export type DetectionMode = "classical" | "semantic" | "hybrid";

export type SourceDocument = {
  id: string;
  filename: string;
  size: number;
  text_preview: string;
  created_at: string;
};

export type SuspiciousDocument = {
  id: string;
  filename: string;
  size: number;
  text_preview: string;
  created_at: string;
};

export type MatchPassage = {
  suspicious: string;
  source: string;
  overlap: string[];
};

export type MatchResult = {
  source_id: string;
  source_filename: string;
  tfidf_score: number;
  semantic_score: number;
  final_score: number;
  passages: MatchPassage[];
};

export type CheckResult = {
  id: string;
  suspicious_id: string;
  suspicious_filename: string;
  mode: DetectionMode;
  overall_score: number;
  runtime_ms: number;
  method: string;
  created_at: string;
  suspicious_preview: string;
  matches: MatchResult[];
};

export type DashboardStats = {
  total_checked: number;
  source_documents: number;
  average_similarity: number;
  recent_checks: CheckResult[];
};

export type EvaluationResult = {
  precision_at_k: number;
  recall_at_k: number;
  runtime_ms: number;
  documents_processed: number;
  word_ngram_score: number;
  char_ngram_score: number;
  semantic_available: boolean;
};
