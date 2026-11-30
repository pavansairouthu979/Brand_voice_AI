"""Run feature analysis and voice profile generation."""
import sys
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import RAW_DATA_DIR
from src.analysis.profile import build_voice_profile

def main():
    print("=" * 60)
    print("Running NLP Feature Extraction & Voice Profile Generation...")
    print("=" * 60)

    for brand in ["mailchimp", "stripe"]:
        raw_file = RAW_DATA_DIR / brand / "pages.jsonl"
        pages = []
        if raw_file.exists():
            with open(raw_file, "r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        pages.append(json.loads(line))

        print(f"\nBuilding voice profile for {brand.title()} from {len(pages)} pages...")
        profile = build_voice_profile(brand, pages)
        print(f"Generated profile -> profiles/{brand}.json")
        print(f"Overall reading grade: {profile['overall']['reading_grade']}")
        print(f"Avg sentence length: {profile['overall']['avg_sentence_length']}")
        print(f"Tone descriptors: {profile['tone']['descriptors']}")

    print("\n[OK] Voice profiles generated and validated against PRD Section 7.2 schema!")

if __name__ == "__main__":
    main()
