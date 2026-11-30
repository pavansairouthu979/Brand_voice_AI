"""Run crawler for Mailchimp and Stripe with dataset summary."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.crawl.crawler import BrandCrawler
from src.crawl.categorize import classify_page_type

def main():
    print("=" * 60)
    print("Starting BrandVoice AI Web Crawler (Firecrawl + Disk Cache)...")
    print("=" * 60)

    crawler = BrandCrawler()
    summary = []

    for brand in ["mailchimp", "stripe"]:
        print(f"\nCrawling brand: {brand.title()}...")
        records = crawler.crawl_brand(brand, target_pages=5)
        for r in records:
            r["page_type"] = classify_page_type(r)
        
        type_counts = {}
        total_words = 0
        for r in records:
            type_counts[r["page_type"]] = type_counts.get(r["page_type"], 0) + 1
            total_words += r.get("word_count", 0)

        summary.append({
            "Brand": brand.title(),
            "Pages Crawled": len(records),
            "Total Words": total_words,
            "Avg Words/Page": round(total_words / max(1, len(records)), 1),
            "Page Types": ", ".join(f"{k}:{v}" for k, v in type_counts.items())
        })

    print("\n" + "=" * 60)
    print("DATASET CRAWL SUMMARY")
    print("=" * 60)
    for s in summary:
        print(f"Brand: {s['Brand']} | Pages: {s['Pages Crawled']} | Total Words: {s['Total Words']} | Types: {s['Page Types']}")
    print("\n[OK] Crawl complete. Raw pages saved to data/raw/")

if __name__ == "__main__":
    main()
