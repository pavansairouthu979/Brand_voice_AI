"""End-to-end orchestration pipeline for BrandVoice AI."""
from typing import Dict, Any, Optional

from src.generation.generate import generate
from src.evaluation.scoring import evaluate_and_revise
from src.memory.memonto_backend import get_active_memory_backend

class BrandVoicePipeline:
    """Orchestrates request -> retrieve -> generate -> score -> revise -> retain."""

    def __init__(self):
        self.memory = get_active_memory_backend()

    def run(
        self,
        brand: str,
        format_type: str,
        request: str,
        mode: str = "write",
        source_text: Optional[str] = None,
        condition: str = "full"
    ) -> Dict[str, Any]:
        """Runs generation, scores the result, and performs a 1-pass revision if below threshold."""
        gen_result = generate(
            brand=brand,
            format_type=format_type,
            request=request,
            mode=mode,
            source_text=source_text,
            condition=condition
        )

        final_text, scores, was_revised = evaluate_and_revise(
            output_text=gen_result["text"],
            brand=brand,
            request=request,
            format_type=format_type
        )

        return {
            "brand": brand,
            "format": format_type,
            "mode": mode,
            "condition": condition,
            "content": final_text,
            "scores": scores,
            "was_revised": was_revised,
            "metadata": gen_result.get("metadata", {})
        }

pipeline = BrandVoicePipeline()
