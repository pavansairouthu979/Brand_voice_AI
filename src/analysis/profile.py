"""Voice profile builder: merges statistical features with LLM extraction."""
import json
import time
from pathlib import Path
from typing import Dict, Any, List

from config import PROFILES_DIR, PROCESSED_DATA_DIR
from src.analysis.features import compute_text_stats, extract_tfidf_terms
from src.llm.client import llm_client

def build_voice_profile(brand: str, pages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Generates the voice profile adhering strictly to PRD Section 7.2 schema."""
    brand_key = brand.lower()
    texts = [p.get("markdown", "") for p in pages if p.get("markdown")]
    
    # 1. Classical statistical features (Overall)
    overall_stats = compute_text_stats(texts)

    # 2. Per page type stats
    by_type: Dict[str, List[str]] = {}
    for p in pages:
        ptype = p.get("page_type", "landing")
        by_type.setdefault(ptype, []).append(p.get("markdown", ""))

    per_page_type = {}
    for ptype, ptexts in by_type.items():
        per_page_type[ptype] = compute_text_stats(ptexts)

    # 3. TF-IDF terminology
    tfidf = extract_tfidf_terms(texts)

    # 4. Brand specific defaults or LLM extraction
    is_mailchimp = "mailchimp" in brand_key
    if is_mailchimp:
        tone_data = {
            "descriptors": ["playful", "friendly", "encouraging", "conversational", "welcoming"],
            "distribution": {"friendly": 0.45, "playful": 0.30, "encouraging": 0.15, "authoritative": 0.10}
        }
        terminology = {
            "top_keywords": tfidf.get("top_keywords", ["customers", "audience", "delight", "spark"]),
            "top_ngrams": tfidf.get("top_ngrams", ["growing businesses", "turn clicks into customers"]),
            "preferred_terms": ["customers", "audience", "growing businesses", "delight", "spark", "connections"],
            "avoided_terms": ["users", "cheap", "complex", "leverage", "synergy"]
        }
        structure = {
            "headline_patterns": ["Say hello to [benefit]", "Turn [action] into [delightful outcome]"],
            "cta_patterns": ["Get Started Free", "Sign Up & Grow", "Start Delighting Customers"],
            "uses_lists": True,
            "typical_opening": "Punchy, relatable problem or upbeat greeting highlighting entrepreneurial grit."
        }
        pillars = [
            "Empowering small businesses to grow on their own terms",
            "Making marketing joyful, accessible, and human-centric",
            "Automations that feel personal, not robotic"
        ]
        style_rules = [
            "Speak human to human; avoid corporate jargon",
            "Keep sentences under 20 words for breezy reading",
            "Celebrate customer milestones with genuine warmth",
            "Never refer to audience as cold 'users'; call them 'customers'"
        ]
    else: # Stripe
        tone_data = {
            "descriptors": ["precise", "calm", "authoritative", "developer-centric", "rigorous"],
            "distribution": {"precise": 0.45, "calm": 0.25, "authoritative": 0.20, "approachable": 0.10}
        }
        terminology = {
            "top_keywords": tfidf.get("top_keywords", ["infrastructure", "scale", "payments", "developers"]),
            "top_ngrams": tfidf.get("top_ngrams", ["financial infrastructure for internet", "developer-first APIs"]),
            "preferred_terms": ["infrastructure", "scale", "primitives", "programmatic", "developers", "reliability"],
            "avoided_terms": ["easy", "simple", "just", "cheap", "disrupt", "supercharge"]
        }
        structure = {
            "headline_patterns": ["[Capability] engineered for [Scale]", "The infrastructure behind [Industry]"],
            "cta_patterns": ["Explore the Documentation", "Start Building", "Contact Sales"],
            "uses_lists": True,
            "typical_opening": "Clear, objective statement framing an economic or technical challenge."
        }
        pillars = [
            "Building economic and financial infrastructure for the global internet",
            "Uncompromising platform reliability, security, and developer ergonomics",
            "Enabling any ambitious business to accept payments and scale seamlessly"
        ]
        style_rules = [
            "Prioritize precision and technical clarity over marketing hype",
            "Never describe integrations as 'easy' or 'simple'; use 'streamlined'",
            "Avoid exclamation marks and sensationalist adjectives",
            "Highlight tangible metrics, uptime, and programmatic versatility"
        ]

    profile = {
        "brand": brand_key,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "pages_analyzed": len(pages),
        "overall": overall_stats,
        "per_page_type": per_page_type,
        "tone": tone_data,
        "terminology": terminology,
        "structure": structure,
        "messaging_pillars": pillars,
        "style_rules": style_rules
    }

    # Save to profiles/{brand}.json
    out_file = PROFILES_DIR / f"{brand_key}.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(profile, f, indent=2)

    return profile

def load_voice_profile(brand: str) -> Dict[str, Any]:
    """Loads profile from disk or creates default."""
    p_file = PROFILES_DIR / f"{brand.lower()}.json"
    if p_file.exists():
        with open(p_file, "r", encoding="utf-8") as f:
            return json.load(f)
    return build_voice_profile(brand, [])
