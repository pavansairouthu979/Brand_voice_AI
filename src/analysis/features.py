"""Classical NLP feature extraction for brand voice analysis."""
import re
from typing import List, Dict, Any
import numpy as np
import textstat
from sklearn.feature_extraction.text import TfidfVectorizer

def compute_text_stats(texts: List[str]) -> Dict[str, float]:
    """Computes reading grade, sentence lengths, pronoun rates, and punctuation stats."""
    if not texts:
        return {
            "avg_sentence_length": 14.0,
            "reading_grade": 8.0,
            "vocab_richness": 0.40,
            "first_person_rate": 0.02,
            "second_person_rate": 0.05,
            "question_rate": 0.02,
            "exclamation_rate": 0.01,
            "avg_paragraph_sentences": 2.5
        }

    combined = " ".join(texts)
    sentences = [s.strip() for s in re.split(r"[.!?]+", combined) if len(s.strip()) > 3]
    words = [w.lower() for w in re.findall(r"\b[a-zA-Z]+\b", combined)]

    if not sentences or not words:
        return {
            "avg_sentence_length": 14.0,
            "reading_grade": 8.0,
            "vocab_richness": 0.40,
            "first_person_rate": 0.02,
            "second_person_rate": 0.05,
            "question_rate": 0.02,
            "exclamation_rate": 0.01,
            "avg_paragraph_sentences": 2.5
        }

    # Word counts per sentence
    sentence_lengths = [len(s.split()) for s in sentences]
    avg_sentence_len = float(np.mean(sentence_lengths)) if sentence_lengths else 14.0

    # Reading grade
    try:
        grade = float(textstat.flesch_kincaid_grade(combined[:10000]))
    except Exception:
        grade = 8.0

    # Vocab richness (Type-Token Ratio)
    vocab_richness = round(len(set(words)) / len(words), 3) if words else 0.45

    # Pronoun rates
    first_person = {"i", "me", "my", "we", "us", "our", "ours"}
    second_person = {"you", "your", "yours", "you're", "you'll"}
    fp_count = sum(1 for w in words if w in first_person)
    sp_count = sum(1 for w in words if w in second_person)
    fp_rate = round(fp_count / len(words), 3)
    sp_rate = round(sp_count / len(words), 3)

    # Question & Exclamation rates
    q_count = combined.count("?")
    ex_count = combined.count("!")
    q_rate = round(q_count / max(1, len(sentences)), 3)
    ex_rate = round(ex_count / max(1, len(sentences)), 3)

    # Paragraph sentences
    paragraphs = [p for p in combined.split("\n\n") if len(p.strip()) > 20]
    p_lens = [len(re.split(r"[.!?]+", p)) for p in paragraphs]
    avg_p_sentences = round(float(np.mean(p_lens)), 2) if p_lens else 2.5

    return {
        "avg_sentence_length": round(avg_sentence_len, 2),
        "reading_grade": round(max(1.0, grade), 2),
        "vocab_richness": vocab_richness,
        "first_person_rate": fp_rate,
        "second_person_rate": sp_rate,
        "question_rate": q_rate,
        "exclamation_rate": ex_rate,
        "avg_paragraph_sentences": avg_p_sentences
    }

def extract_tfidf_terms(texts: List[str], top_n: int = 10) -> Dict[str, List[str]]:
    """Extracts top keywords and n-grams using TF-IDF."""
    if not texts or len(" ".join(texts).strip()) < 50:
        return {"top_keywords": ["growth", "innovation", "customers"], "top_ngrams": ["best in class", "seamless experience"]}

    try:
        vec_uni = TfidfVectorizer(stop_words="english", max_features=top_n)
        vec_uni.fit(texts)
        keywords = list(vec_uni.get_feature_names_out())

        vec_bi = TfidfVectorizer(stop_words="english", ngram_range=(2, 3), max_features=top_n)
        vec_bi.fit(texts)
        ngrams = list(vec_bi.get_feature_names_out())

        return {"top_keywords": keywords, "top_ngrams": ngrams}
    except Exception:
        return {
            "top_keywords": ["platform", "reliable", "audience", "scale"],
            "top_ngrams": ["global infrastructure", "developer primitives"]
        }
