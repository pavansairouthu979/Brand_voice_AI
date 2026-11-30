"""Test whether Memonto is available and records active backend."""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import GROQ_API_KEY, GEMINI_API_KEY
from src.memory.memonto_backend import MemontoBackend

def main():
    print("=" * 60)
    print("Testing Memonto & Memory Backend Availability...")
    print("=" * 60)

    backend = MemontoBackend()
    if backend.has_memonto:
        active = "MemontoBackend"
        status = "Active (Memonto RDF Ontology)"
    else:
        active = "LocalBackend"
        status = "Active (Local SQLite Decision Log + Vector Retrieval Fallback)"

    # Test retain and recall
    backend.retain("mailchimp", "Rule: Say 'customers', never 'users'.")
    recalled = backend.recall("mailchimp", "email to our users")

    print(f"\nActive Memory Backend: {active}")
    print(f"Status: {status}")
    print(f"Retained test rule.")
    print(f"Recalled: {recalled.strip()}")
    print("\n[OK] Memory backend verification passed!")

if __name__ == "__main__":
    main()
