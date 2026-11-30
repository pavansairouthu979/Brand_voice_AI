"""Prompt builder assembling all knowledge layers in strict PRD order."""
from typing import Dict, Any, List, Optional

FORMAT_SPECS = {
    "blog_paragraph": {
        "title": "Blog Paragraph",
        "instructions": "Write an engaging, SEO-optimized blog paragraph (120-180 words). Start with an insightful hook, deliver clear value, and end with an actionable takeaway."
    },
    "email": {
        "title": "Email Newsletter / Pitch",
        "instructions": "Write a high-converting marketing email. Include a compelling Subject Line, warm opening, 2-3 value bullet points, and a prominent closing Call to Action."
    },
    "linkedin_post": {
        "title": "LinkedIn Thought Leadership Post",
        "instructions": "Write an authoritative, punchy LinkedIn post. Use 1-2 sentence mobile-friendly paragraphs, address industry impact, and include 3-5 relevant hashtags."
    },
    "headline_cta": {
        "title": "Website Headline & CTA",
        "instructions": "Write a bold, scroll-stopping primary hero headline (under 12 words), a 1-sentence supporting sub-headline, and an exact closing CTA button text."
    }
}

class PromptBuilder:
    """Assembles prompt layers: Role -> Format -> Profile -> Examples -> Memory -> Request -> Constraints."""

    @staticmethod
    def build(
        brand_name: str,
        format_type: str,
        request: str,
        mode: str = "write", # write | rewrite
        source_text: Optional[str] = None,
        condition: str = "full", # none | profile | profile_examples | full
        profile: Optional[Dict[str, Any]] = None,
        examples: Optional[List[str]] = None,
        memory_rules: str = ""
    ) -> str:
        prompt_parts = []

        # 1. Role and Task
        prompt_parts.append(f"You are BrandVoice AI, an expert brand copywriter crafting content for {brand_name.title()}.")

        # 2. Format Spec
        spec = FORMAT_SPECS.get(format_type, FORMAT_SPECS["blog_paragraph"])
        prompt_parts.append(f"\n[FORMAT SPECIFICATION: {spec['title'].upper()}]\n{spec['instructions']}")

        # 3. Voice Profile (Conditions B, C, D)
        if condition in ["profile", "profile_examples", "full"] and profile:
            tone = profile.get("tone", {})
            terms = profile.get("terminology", {})
            rules = profile.get("style_rules", [])

            profile_text = (
                f"\n[BRAND VOICE GUIDELINES: {brand_name.upper()}]\n"
                f"- Primary Tone Archetype: {', '.join(tone.get('descriptors', []))}\n"
                f"- Preferred Terminology: {', '.join(terms.get('preferred_terms', []))}\n"
                f"- Prohibited / Avoided Terms: {', '.join(terms.get('avoided_terms', []))}\n"
                f"- Style Rules: {'; '.join(rules[:4])}"
            )
            prompt_parts.append(profile_text)

        # 4. Retrieved Real Examples (Conditions C, D)
        if condition in ["profile_examples", "full"] and examples:
            examples_text = "\n[AUTHENTIC BRAND EXAMPLES FOR REFERENCE]\n" + "\n---\n".join(
                f"Example {i+1}:\n{ex}" for i, ex in enumerate(examples[:2])
            )
            prompt_parts.append(examples_text)

        # 5. Recalled Historical Memory (Condition D only)
        if condition == "full" and memory_rules:
            prompt_parts.append(f"\n[HISTORICAL EDITORIAL MEMORY & RULES]\n{memory_rules}")

        # 6. User Request or Source Text
        prompt_parts.append(f"\n[TASK & TOPIC]\nUser Request: {request}")
        if mode == "rewrite" and source_text:
            prompt_parts.append(f"Source Text to Rewrite: \"{source_text}\"\nInstruction: Rewrite the source text into the brand voice while preserving its factual meaning.")

        # 7. Output Constraints
        prompt_parts.append(
            "\n[CONSTRAINTS]\n"
            "- Output publication-ready copy directly.\n"
            "- Do not include meta-chatter, disclaimers, or placeholder brackets like '[Insert link]'."
        )

        return "\n".join(prompt_parts)
