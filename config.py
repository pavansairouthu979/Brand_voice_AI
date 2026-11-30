"""Global configuration for BrandVoice AI."""
import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# LLM Providers
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()

GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_AI_API_KEY", "")).strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
FIRECRAWL_API_KEY = os.getenv("FIRECRAWL_API_KEY", "").strip()

# Memory Backend setting
MEMORY_BACKEND = os.getenv("MEMORY_BACKEND", "local").strip().lower()

# Paths
DATA_DIR = BASE_DIR / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
PROCESSED_DATA_DIR = DATA_DIR / "processed"
PROFILES_DIR = BASE_DIR / "profiles"
RESULTS_DIR = BASE_DIR / "results"
REPORT_DIR = BASE_DIR / "report"
CACHE_DIR = BASE_DIR / ".cache"
MEMORY_STORE_DIR = BASE_DIR / "memory_store"

# Ensure runtime directories exist
for d in [DATA_DIR, RAW_DATA_DIR, PROCESSED_DATA_DIR, PROFILES_DIR, RESULTS_DIR, REPORT_DIR, CACHE_DIR, MEMORY_STORE_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# Evaluation Weights & Thresholds
SIMILARITY_WEIGHT = 0.4
FEATURE_MATCH_WEIGHT = 0.3
JUDGE_WEIGHT = 0.3
REVISION_THRESHOLD = 0.70

# Target Brands from PRD
BRANDS = {
    "mailchimp": {
        "name": "Mailchimp",
        "url": "https://mailchimp.com",
        "tone_archetype": "Playful, friendly, encouraging, welcoming",
        "sample_urls": [
            "https://mailchimp.com",
            "https://mailchimp.com/features/",
            "https://mailchimp.com/about/",
            "https://mailchimp.com/resources/",
        ]
    },
    "stripe": {
        "name": "Stripe",
        "url": "https://stripe.com",
        "tone_archetype": "Precise, calm, developer-centric, authoritative",
        "sample_urls": [
            "https://stripe.com",
            "https://stripe.com/payments",
            "https://stripe.com/about",
            "https://stripe.com/resources",
        ]
    }
}
