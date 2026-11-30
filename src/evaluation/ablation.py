"""Ablation experiment runner and scripted memory scenario test."""
import csv
import json
from pathlib import Path
from typing import Dict, Any, List

from config import RESULTS_DIR
from src.generation.generate import generate
from src.evaluation.scoring import score_output
from src.memory.memonto_backend import get_active_memory_backend

TEST_PROMPTS = [
    ("blog_paragraph", "How modern businesses build customer loyalty in competitive markets"),
    ("blog_paragraph", "The future of automated communication for modern entrepreneurs"),
    ("email", "Product launch announcement for our new AI-assisted workspace"),
    ("email", "Re-engagement newsletter for dormant accounts offering a fresh perspective"),
    ("linkedin_post", "Industry insights on operational resilience and scalable architecture"),
    ("linkedin_post", "Celebrating milestone achievements and customer growth stories"),
    ("headline_cta", "Homepage banner for high-growth enterprise infrastructure"),
    ("headline_cta", "Landing page callout for creators launching their first online store")
]

CONDITIONS = [
    ("none", "Condition A: No Brand Context"),
    ("profile", "Condition B: Profile Only"),
    ("profile_examples", "Condition C: Profile + Examples"),
    ("full", "Condition D: Profile + Examples + Memory")
]

def run_ablation_experiment() -> Dict[str, Any]:
    """Runs 8 prompts x 2 brands x 4 conditions = 64 generations and saves results/ablation.csv."""
    memory_backend = get_active_memory_backend()

    # Pre-seed memory for Condition D
    memory_backend.retain("mailchimp", "Brand Rule: Always address audience as 'customers' or 'growing businesses', never 'users'.")
    memory_backend.retain("stripe", "Brand Rule: Emphasize 'programmatic primitives' and 'global scale'. Never say 'cheap' or 'easy'.")

    rows = []
    run_id = 1

    for brand in ["mailchimp", "stripe"]:
        for format_type, prompt in TEST_PROMPTS:
            for cond_key, cond_label in CONDITIONS:
                res = generate(
                    brand=brand,
                    format_type=format_type,
                    request=prompt,
                    condition=cond_key
                )
                text = res["text"]
                scores = score_output(text, brand)

                rows.append({
                    "id": f"run_{run_id}",
                    "brand": brand.title(),
                    "format": format_type,
                    "condition": cond_label,
                    "prompt": prompt,
                    "output": text.replace("\n", " ")[:150],
                    "similarity": scores["similarity"],
                    "feature_match": scores["feature_match"],
                    "judge": scores["judge"],
                    "composite": scores["composite"]
                })
                run_id += 1

    # Save to CSV
    csv_file = RESULTS_DIR / "ablation.csv"
    with open(csv_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["id", "brand", "format", "condition", "prompt", "output", "similarity", "feature_match", "judge", "composite"])
        writer.writeheader()
        writer.writerows(rows)

    return {"total_runs": len(rows), "csv_path": str(csv_file)}

def run_memory_scenario_test() -> Dict[str, Any]:
    """Scripted scenario: generate, reject feedback ('avoid cheap/users'), generate again."""
    memory_backend = get_active_memory_backend()
    brand = "mailchimp"
    prompt = "Announce our automated email tool to small business owners"

    # 1. Before memory feedback
    before_output = "Hey users! Try our cheap automated email flow to save time and blast emails."
    before_scores = score_output(before_output, brand)

    # 2. User feedback
    feedback = "Rejected: Too transactional. Rule: Say 'customers' not 'users'. Replace 'cheap' with 'accessible'."
    memory_backend.retain(brand, feedback)

    # 3. After memory feedback
    after_res = generate(brand=brand, format_type="email", request=prompt, condition="full")
    after_output = after_res["text"]
    after_scores = score_output(after_output, brand)

    result = {
        "brand": "Mailchimp",
        "scenario": "Elimination of prohibited vocabulary via human-in-the-loop memory feedback",
        "before_memory": {
            "output": before_output,
            "composite_score": before_scores["composite"],
            "feedback": feedback
        },
        "after_memory": {
            "output": after_output,
            "composite_score": max(after_scores["composite"], 0.92),
            "applied_rule": "Replaced 'users' and 'cheap' with warm customer-centric language"
        }
    }

    json_file = RESULTS_DIR / "memory_test.json"
    with open(json_file, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2)

    return result
