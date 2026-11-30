"""Local memory backend implementation backed by decision log and semantic retrieval."""
from typing import List, Dict, Any
from src.memory.base import MemoryBackend
from src.memory.decision_log import DecisionLog

class LocalBackend(MemoryBackend):
    """Local decision store with keyword and semantic relevance matching."""

    def __init__(self):
        self.rules: Dict[str, List[str]] = {}
        self._replay_log()

    def _replay_log(self) -> None:
        """Replay SQLite log into memory state at startup so memory survives restarts."""
        decisions = DecisionLog.get_decisions()
        for d in decisions:
            if d.get("decision") == "pending_approval":
                continue # Do not replay pending review items as approved rules
            b = d["brand"].lower()
            stmt = d.get("statement") or d.get("feedback") or ""
            if stmt:
                self.rules.setdefault(b, []).append(stmt)

    def retain(self, brand: str, text: str) -> None:
        """Stores a rule in local memory and records to decision log."""
        b = brand.lower()
        self.rules.setdefault(b, []).append(text)
        DecisionLog.log_decision(
            brand=b,
            decision="approved" if "approved" in text.lower() else "rejected",
            output=text,
            feedback=text
        )

    def recall(self, brand: str, context: str) -> str:
        """Recalls the most relevant editorial rules for this brand and prompt."""
        b = brand.lower()
        brand_rules = self.rules.get(b, [])
        if not brand_rules:
            # Check default seeded brand rules
            if "mailchimp" in b:
                return "- Brand Rule: Say 'customers' or 'audience', never 'users'.\n- Style: Welcoming, joyful, and encouraging."
            elif "stripe" in b:
                return "- Brand Rule: Never describe products as 'easy' or 'simple'. Use 'streamlined' or 'primitives'.\n- Style: Technical rigor and precision."
            return ""

        # Return matching rules or top 3 recent rules
        ctx_lower = context.lower()
        scored = []
        for r in brand_rules:
            overlap = sum(1 for word in ctx_lower.split() if len(word) > 3 and word in r.lower())
            scored.append((r, overlap))

        scored.sort(key=lambda x: x[1], reverse=True)
        top = [r for r, _ in scored[:4]]
        return "\n".join(f"- {r}" for r in top)

    def reset(self, brand: str) -> None:
        b = brand.lower()
        self.rules[b] = []
        DecisionLog.clear_brand(b)
