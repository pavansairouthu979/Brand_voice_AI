"""Page type classifier using rules with LLM fallback."""
import re
from typing import Dict, Any

PAGE_TYPES = ["blog", "landing", "about", "product", "email", "docs", "other"]

def classify_page_type(record: Dict[str, Any]) -> str:
    """Classifies a scraped page into one of the PRD page types."""
    url = (record.get("url") or "").lower()
    title = (record.get("title") or "").lower()
    text = (record.get("markdown") or "").lower()[:600]

    if any(k in url for k in ["/blog", "/article", "/posts", "/news", "/insights"]):
        return "blog"
    if any(k in url for k in ["/about", "/our-story", "/company", "/team"]):
        return "about"
    if any(k in url for k in ["/docs", "/documentation", "/api", "/reference", "/developers"]):
        return "docs"
    if any(k in url for k in ["/pricing", "/features", "/products", "/solutions", "/payments"]):
        return "product"
    if any(k in url for k in ["/email", "/newsletter", "/campaigns"]):
        return "email"
    if url.count("/") <= 3 or "home" in title or "landing" in title:
        return "landing"

    # Secondary check on content & title
    if "about us" in title or "who we are" in text:
        return "about"
    if "documentation" in title or "api reference" in text:
        return "docs"
    if "read post" in text or "written by" in text:
        return "blog"

    return "landing"
