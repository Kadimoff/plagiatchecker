from __future__ import annotations

import hashlib
import math
import os
import re
import time
from collections import Counter
from dataclasses import dataclass
from typing import Iterable, Sequence

try:
    import numpy as np
except Exception:  # pragma: no cover
    np = None

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has",
    "he", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to",
    "was", "were", "will", "with", "this", "these", "those", "which", "not",
    "və", "bir", "bu", "ilə", "üçün", "olan", "kimi", "ki", "da", "də",
    "isə", "və ya", "həm", "çox", "az", "daha", "sonra", "qədər"
}


@dataclass
class SimilarityBreakdown:
    tfidf_scores: list[float]
    word_scores: list[float]
    char_scores: list[float]
    semantic_scores: list[float]
    semantic_available: bool


def clean_text(text: str) -> str:
    """Normalize text while preserving Azerbaijani and common Latin letters."""
    text = text or ""
    text = re.sub(r"<[^>]+>", " ", text)
    text = text.replace("\x00", " ")
    text = re.sub(r"[^\w\səöğçşüıƏÖĞÇŞÜIİ-]", " ", text, flags=re.UNICODE)
    text = re.sub(r"\s+", " ", text, flags=re.UNICODE).strip().lower()
    return text


def tokenize(text: str) -> list[str]:
    cleaned = clean_text(text)
    return re.findall(r"[\wəöğçşüıƏÖĞÇŞÜIİ-]+", cleaned, flags=re.UNICODE)


def remove_stopwords(tokens: Sequence[str]) -> list[str]:
    return [token for token in tokens if token not in STOPWORDS and len(token) > 1]


def generate_word_ngrams(tokens: Sequence[str], n: int = 4) -> list[str]:
    if len(tokens) < n:
        return list(tokens)
    return [" ".join(tokens[index:index + n]) for index in range(len(tokens) - n + 1)]


def generate_char_ngrams(text: str, min_n: int = 5, max_n: int = 8) -> list[str]:
    cleaned = clean_text(text).replace(" ", "_")
    grams: list[str] = []
    for n in range(min_n, max_n + 1):
        if len(cleaned) < n:
            continue
        grams.extend(cleaned[index:index + n] for index in range(len(cleaned) - n + 1))
    return grams


def _counter_cosine(left: Iterable[str], right: Iterable[str]) -> float:
    left_counter = Counter(left)
    right_counter = Counter(right)
    if not left_counter or not right_counter:
        return 0.0
    overlap = set(left_counter) & set(right_counter)
    numerator = sum(left_counter[token] * right_counter[token] for token in overlap)
    left_norm = math.sqrt(sum(value * value for value in left_counter.values()))
    right_norm = math.sqrt(sum(value * value for value in right_counter.values()))
    return numerator / (left_norm * right_norm) if left_norm and right_norm else 0.0


def compute_tfidf_similarity(suspicious_text: str, source_texts: Sequence[str]) -> list[float]:
    """Compute combined word and character n-gram TF-IDF cosine similarity."""
    if not source_texts:
        return []

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        documents = [suspicious_text, *source_texts]
        word_vectorizer = TfidfVectorizer(
            preprocessor=clean_text,
            tokenizer=lambda value: remove_stopwords(tokenize(value)),
            token_pattern=None,
            ngram_range=(1, 4),
            min_df=1
        )
        char_vectorizer = TfidfVectorizer(
            preprocessor=clean_text,
            analyzer="char_wb",
            ngram_range=(5, 8),
            min_df=1
        )
        word_matrix = word_vectorizer.fit_transform(documents)
        char_matrix = char_vectorizer.fit_transform(documents)
        word_scores = cosine_similarity(word_matrix[0:1], word_matrix[1:]).flatten()
        char_scores = cosine_similarity(char_matrix[0:1], char_matrix[1:]).flatten()
        combined = (0.55 * word_scores) + (0.45 * char_scores)
        return [float(max(0.0, min(1.0, score))) for score in combined]
    except Exception:
        suspicious_tokens = remove_stopwords(tokenize(suspicious_text))
        suspicious_words = generate_word_ngrams(suspicious_tokens, 4)
        suspicious_chars = generate_char_ngrams(suspicious_text)
        scores = []
        for source in source_texts:
            source_tokens = remove_stopwords(tokenize(source))
            word_score = _counter_cosine(suspicious_words, generate_word_ngrams(source_tokens, 4))
            char_score = _counter_cosine(suspicious_chars, generate_char_ngrams(source))
            scores.append((0.55 * word_score) + (0.45 * char_score))
        return scores


def compute_word_char_scores(suspicious_text: str, source_texts: Sequence[str]) -> tuple[list[float], list[float]]:
    suspicious_tokens = remove_stopwords(tokenize(suspicious_text))
    suspicious_words = generate_word_ngrams(suspicious_tokens, 4)
    suspicious_chars = generate_char_ngrams(suspicious_text)
    word_scores: list[float] = []
    char_scores: list[float] = []

    for source in source_texts:
        source_tokens = remove_stopwords(tokenize(source))
        word_scores.append(_counter_cosine(suspicious_words, generate_word_ngrams(source_tokens, 4)))
        char_scores.append(_counter_cosine(suspicious_chars, generate_char_ngrams(source)))
    return word_scores, char_scores


def _hash_embedding(text: str, dimensions: int = 384) -> list[float]:
    vector = [0.0] * dimensions
    tokens = remove_stopwords(tokenize(text))
    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % dimensions
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vector[index] += sign
    norm = math.sqrt(sum(value * value for value in vector))
    return [value / norm for value in vector] if norm else vector


def compute_semantic_similarity(suspicious_text: str, source_texts: Sequence[str]) -> tuple[list[float], bool]:
    """Use Sentence-BERT + FAISS when installed; otherwise use hashed embeddings."""
    if not source_texts:
        return [], False

    if os.getenv("ENABLE_SBERT", "").lower() not in {"1", "true", "yes"}:
        suspicious_vector = _hash_embedding(suspicious_text)
        scores = []
        for source in source_texts:
            source_vector = _hash_embedding(source)
            scores.append(sum(left * right for left, right in zip(suspicious_vector, source_vector)))
        return [max(0.0, min(1.0, score)) for score in scores], False

    try:
        import faiss  # type: ignore
        from sentence_transformers import SentenceTransformer  # type: ignore

        if np is None:
            raise RuntimeError("numpy is unavailable")

        model_name = "sentence-transformers/all-MiniLM-L6-v2"
        model = SentenceTransformer(model_name)
        embeddings = model.encode([suspicious_text, *source_texts], normalize_embeddings=True)
        embeddings = np.asarray(embeddings, dtype="float32")
        index = faiss.IndexFlatIP(embeddings.shape[1])
        index.add(embeddings[1:])
        _, candidate_indexes = index.search(embeddings[0:1], len(source_texts))
        scores = [0.0] * len(source_texts)
        for source_index in candidate_indexes[0]:
            if source_index >= 0:
                score = float(np.dot(embeddings[0], embeddings[source_index + 1]))
                scores[int(source_index)] = max(0.0, min(1.0, score))
        return scores, True
    except Exception:
        suspicious_vector = _hash_embedding(suspicious_text)
        scores = []
        for source in source_texts:
            source_vector = _hash_embedding(source)
            scores.append(sum(left * right for left, right in zip(suspicious_vector, source_vector)))
        return [max(0.0, min(1.0, score)) for score in scores], False


def get_top_k_matches(scores: Sequence[float], k: int = 10) -> list[tuple[int, float]]:
    indexed = list(enumerate(scores))
    indexed.sort(key=lambda item: item[1], reverse=True)
    return indexed[:k]


def _sentences(text: str) -> list[str]:
    pieces = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [piece.strip() for piece in pieces if len(piece.strip()) > 20]


def highlight_matches(suspicious_text: str, source_text: str) -> list[dict]:
    """Return matched passages based on overlapping 4-grams and sentence snippets."""
    suspicious_sentences = _sentences(suspicious_text)
    source_sentences = _sentences(source_text)
    passages: list[dict] = []

    for suspicious_sentence in suspicious_sentences[:40]:
        suspicious_grams = set(generate_word_ngrams(remove_stopwords(tokenize(suspicious_sentence)), 4))
        if not suspicious_grams:
            continue
        best_source = ""
        best_overlap: set[str] = set()
        for source_sentence in source_sentences[:80]:
            source_grams = set(generate_word_ngrams(remove_stopwords(tokenize(source_sentence)), 4))
            overlap = suspicious_grams & source_grams
            if len(overlap) > len(best_overlap):
                best_overlap = overlap
                best_source = source_sentence
        if best_overlap:
            passages.append({
                "suspicious": suspicious_sentence[:700],
                "source": best_source[:700],
                "overlap": sorted(best_overlap)[:12]
            })
        if len(passages) >= 6:
            break

    if passages:
        return passages

    suspicious_tokens = set(remove_stopwords(tokenize(suspicious_text)))
    source_tokens = set(remove_stopwords(tokenize(source_text)))
    overlap = sorted(suspicious_tokens & source_tokens)[:18]
    if overlap:
        return [{
            "suspicious": suspicious_text[:700],
            "source": source_text[:700],
            "overlap": overlap
        }]
    return []


def score_documents(
    suspicious_text: str,
    source_texts: Sequence[str],
    mode: str = "classical"
) -> SimilarityBreakdown:
    start = time.perf_counter()
    tfidf_scores = compute_tfidf_similarity(suspicious_text, source_texts)
    word_scores: list[float] = []
    char_scores: list[float] = []
    semantic_scores = [0.0] * len(source_texts)
    semantic_available = False

    if mode in {"semantic", "hybrid"}:
        semantic_scores, semantic_available = compute_semantic_similarity(suspicious_text, source_texts)

    # Touch elapsed time so profiling call sites can remain tiny and explicit.
    _ = time.perf_counter() - start
    return SimilarityBreakdown(tfidf_scores, word_scores, char_scores, semantic_scores, semantic_available)


def combine_scores(tfidf_score: float, semantic_score: float, mode: str) -> float:
    if mode == "semantic":
        return semantic_score
    if mode == "hybrid":
        return (0.6 * tfidf_score) + (0.4 * semantic_score)
    return tfidf_score
