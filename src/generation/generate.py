"""Main generation module supporting write and rewrite modes across the 4 ablation conditions."""
from typing import Dict, Any, Optional

from src.generation.prompt import PromptBuilder
from src.analysis.profile import load_voice_profile
from src.index.embedder import example_index
from src.memory.memonto_backend import get_active_memory_backend
from src.llm.client import llm_client

def generate(
    brand: str,
    format_type: str,
    request: str,
    mode: str = "write", # write | rewrite
    source_text: Optional[str] = None,
    condition: str = "full" # none | profile | profile_examples | full
) -> Dict[str, Any]:
    """Generates on-brand content and returns text + metadata context."""
    brand_key = brand.lower()
    memory_backend = get_active_memory_backend()

    # Load context layers
    profile = load_voice_profile(brand_key) if condition != "none" else None
    examples = example_index.retrieve_examples(brand_key, request, k=2) if condition in ["profile_examples", "full"] else None
    memory_rules = memory_backend.recall(brand_key, request) if condition == "full" else ""

    # Build prompt
    prompt = PromptBuilder.build(
        brand_name=brand,
        format_type=format_type,
        request=request,
        mode=mode,
        source_text=source_text,
        condition=condition,
        profile=profile,
        examples=examples,
        memory_rules=memory_rules
    )

    system_prompt = f"You are BrandVoice AI creating content for {brand} in {format_type} format."
    generated_text = llm_client.complete(prompt=prompt, system_prompt=system_prompt, temperature=0.5)

    return {
        "brand": brand,
        "format": format_type,
        "mode": mode,
        "condition": condition,
        "text": generated_text.strip(),
        "metadata": {
            "prompt_length": len(prompt),
            "examples_used": len(examples) if examples else 0,
            "memory_rules_active": bool(memory_rules),
            "prompt": prompt
        }
    }
