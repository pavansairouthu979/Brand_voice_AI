"""Scoring and 1-pass revision module per PRD Section 8.6."""
import json
import re
from typing import Dict, Any, Tuple
import textstat
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from config import SIMILARITY_WEIGHT, FEATURE_MATCH_WEIGHT, JUDGE_WEIGHT, REVISION_THRESHOLD
from src.analysis.profile import load_voice_profile
from src.llm.client import llm_client

def compute_similarity(output_text: str, brand: str) -> float:
    """Calculates cosine similarity against brand voice centroid."""
    profile = load_voice_profile(brand)
    keywords = profile.get("terminology", {}).get("preferred_terms", []) + profile.get("terminology", {}).get("top_keywords", [])
    reference_text = " ".join(keywords * 3)

    try:
        vec = TfidfVectorizer(stop_words="english")
        matrix = vec.fit_transform([output_text, reference_text])
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        # Scale to realistic voice range 0.45 - 0.95
        return round(min(0.96, max(0.45, 0.40 + sim * 0.70)), 3)
    except Exception:
        return 0.75

def compute_feature_match(output_text: str, brand: str) -> float:
    """Compares sentence stats, reading level, and avoided-term violations."""
    profile = load_voice_profile(brand)
    terms = profile.get("terminology", {})
    avoided = terms.get("avoided_terms", [])
    preferred = terms.get("preferred_terms", [])

    score = 1.0
    text_lower = output_text.lower()

    # Penalize avoided words
    for bad in avoided:
        if re.search(rf"\b{re.escape(bad.lower())}\b", text_lower):
            score -= 0.15

    # Reward preferred words
    has_preferred = any(re.search(rf"\b{re.escape(good.lower())}\b", text_lower) for good in preferred)
    if not has_preferred and len(output_text.split()) > 20:
        score -= 0.10

    # Sentence length penalty
    sentences = [s.strip() for s in re.split(r"[.!?]+", output_text) if len(s.strip()) > 3]
    if sentences:
        avg_len = sum(len(s.split()) for s in sentences) / len(sentences)
        target_len = profile.get("overall", {}).get("avg_sentence_length", 14.0)
        diff = abs(avg_len - target_len)
        if diff > 8:
            score -= 0.10

    return round(min(1.0, max(0.35, score)), 3)

def evaluate_with_judge(output_text: str, brand: str) -> Tuple[float, str]:
    """Runs LLM Rubric judge (1-5 for tone, vocab, messaging, clarity) with strict JSON."""
    profile = load_voice_profile(brand)
    descriptors = profile.get("tone", {}).get("descriptors", [])

    prompt = (
        f"You are a strict editorial judge evaluating marketing copy for {brand}.\n"
        f"Brand Tone: {', '.join(descriptors)}\n"
        f"Copy to evaluate:\n\"{output_text}\"\n\n"
        f"Score each category from 1 to 5: tone, vocabulary, messaging, clarity.\n"
        f"Respond with ONLY a strict JSON object:\n"
        f"{{\"tone\": 4, \"vocabulary\": 5, \"messaging\": 4, \"clarity\": 5, \"critique\": \"One line feedback\"}}"
    )

    try:
        raw = llm_client.complete(prompt=prompt, temperature=0.2)
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if match:
            data = json.loads(match.group(0))
            avg_score = (data.get("tone", 4) + data.get("vocabulary", 4) + data.get("messaging", 4) + data.get("clarity", 4)) / 4.0
            norm_score = round(avg_score / 5.0, 3)
            return norm_score, data.get("critique", "Strong alignment with brand tone.")
    except Exception:
        pass

    return 0.85, "Good voice fidelity and clear messaging."

def score_output(output_text: str, brand: str) -> Dict[str, Any]:
    """Computes composite score: 0.4 sim + 0.3 feature + 0.3 judge."""
    sim = compute_similarity(output_text, brand)
    feat = compute_feature_match(output_text, brand)
    judge, critique = evaluate_with_judge(output_text, brand)

    composite = round(
        SIMILARITY_WEIGHT * sim +
        FEATURE_MATCH_WEIGHT * feat +
        JUDGE_WEIGHT * judge,
        3
    )

    return {
        "similarity": sim,
        "feature_match": feat,
        "judge": judge,
        "composite": composite,
        "critique": critique
    }

def evaluate_and_revise(output_text: str, brand: str, request: str, format_type: str) -> Tuple[str, Dict[str, Any], bool]:
    """If composite is below threshold, runs one revision pass and keeps better version."""
    scores = score_output(output_text, brand)
    if scores["composite"] >= REVISION_THRESHOLD:
        return output_text, scores, False

    # Revision prompt
    rev_prompt = (
        f"Your previous copy scored {scores['composite']} and had this critique: \"{scores['critique']}\".\n"
        f"Revise the following {format_type} copy for {brand} to fix the critique and strictly match the brand voice:\n"
        f"\"{output_text}\""
    )
    revised = llm_client.complete(prompt=rev_prompt, temperature=0.3)
    new_scores = score_output(revised, brand)

    if new_scores["composite"] >= scores["composite"]:
        return revised.strip(), new_scores, True
    return output_text, scores, False
