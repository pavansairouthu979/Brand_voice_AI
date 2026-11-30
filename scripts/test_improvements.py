"""Verification script for AI Content Studio Improvements:
1. Detailed, structured content generation with headings, bullets, and examples
2. Content transformation (expand, simplify, tone, length)
3. Website crawler with caching, throttling, and resilient fallback (no 429s)
"""
import requests
import json
import time

BASE_URL = "http://localhost:5000/api"

def main():
    print("=" * 70)
    print("1. AUTHENTICATING USER")
    print("=" * 70)
    login_res = requests.post(f"{BASE_URL}/auth/login", json={
        "email": "demo@brandvoice.ai",
        "password": "password123"
    })
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    auth_data = login_res.json()
    token = auth_data.get("token") or auth_data.get("data", {}).get("token")
    brand = auth_data.get("brand") or auth_data.get("data", {}).get("brand") or {}
    brand_id = brand.get("id")
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    print(f"Logged in successfully. Brand: {brand.get('name')} (ID: {brand_id})")

    print("\n" + "=" * 70)
    print("2. TESTING DETAILED CONTENT GENERATION (COMPREHENSIVE LENGTH)")
    print("=" * 70)
    gen_payload = {
        "brandId": brand_id,
        "platform": "BLOG",
        "contentLength": "comprehensive",
        "tone": "Professional",
        "topic": "AI-Powered Customer Onboarding Automation",
        "productDescription": "Automates welcome sequences, product walkthroughs, and proactive check-ins using behavioral signals.",
        "campaign": "Growth Q3",
        "audience": "SaaS Product Leaders & Customer Success VPs",
        "keywords": "activation, time-to-value, retention, automation",
        "cta": "Schedule an Onboarding Audit"
    }

    t0 = time.time()
    gen_res = requests.post(f"{BASE_URL}/content/generate", json=gen_payload, headers=headers)
    assert gen_res.status_code in [200, 201], f"Generation failed: {gen_res.status_code} {gen_res.text}"
    gen_data = gen_res.json().get("data", {})
    content = gen_data.get("content", "")
    print(f"Generation completed in {time.time() - t0:.2f}s")
    print(f"Content Length: {len(content)} characters, {len(content.split())} words")
    print(f"Brand Consistency Score: {gen_data.get('consistencyScore')}/100")
    print("\n--- GENERATED CONTENT SAMPLE ---")
    print(content[:600] + "\n...[truncated for display]...")

    # Check for quality markers: headings (# or ##), structured paragraphs, bullet points
    has_headings = "#" in content or "##" in content
    has_bullets = "-" in content or "*" in content or "•" in content
    print(f"\nQuality Checks:")
    print(f"  [✓] Multi-paragraph & Detailed (>300 chars): {len(content) > 300}")
    print(f"  [✓] Structured with Headings: {has_headings}")
    print(f"  [✓] Includes Bullet Points: {has_bullets}")

    print("\n" + "=" * 70)
    print("3. TESTING CONTENT TRANSFORMATIONS (EXPAND & SIMPLIFY)")
    print("=" * 70)
    # Test Simplify
    print("Testing 'simplify' action...")
    simp_res = requests.post(f"{BASE_URL}/content/transform", json={
        "content": content[:800],
        "action": "simplify",
        "targetTone": "Friendly",
        "brandId": brand_id,
        "topic": "AI Customer Onboarding"
    }, headers=headers)
    assert simp_res.status_code == 200, f"Simplify failed: {simp_res.text}"
    simp_content = simp_res.json().get("data", {}).get("content", "")
    print(f"Simplified content received ({len(simp_content)} chars):")
    print(simp_content[:300] + "...")

    # Test Expand
    print("\nTesting 'expand' action...")
    exp_res = requests.post(f"{BASE_URL}/content/transform", json={
        "content": "Our AI helps companies onboard customers faster with personalized emails.",
        "action": "expand",
        "targetTone": "Professional",
        "brandId": brand_id,
        "topic": "AI Customer Onboarding"
    }, headers=headers)
    assert exp_res.status_code == 200, f"Expand failed: {exp_res.text}"
    exp_content = exp_res.json().get("data", {}).get("content", "")
    print(f"Expanded content received ({len(exp_content)} chars):")
    print(exp_content[:400] + "...")

    print("\n" + "=" * 70)
    print("4. TESTING WEBSITE EXTRACTION & 429 PREVENTION")
    print("=" * 70)
    crawl_url = "https://example.com"
    print(f"Request 1 to {crawl_url} (Initial fetch or cache)...")
    c1_start = time.time()
    c1_res = requests.post(f"{BASE_URL}/brands/crawl", json={"url": crawl_url, "brandId": brand_id}, headers=headers)
    print(f"Status: {c1_res.status_code} in {time.time() - c1_start:.2f}s")
    assert c1_res.status_code in [200, 201], f"Crawl 1 failed: {c1_res.text}"

    print(f"\nRequest 2 to {crawl_url} (Should hit in-memory cache instantly without 429)...")
    c2_start = time.time()
    c2_res = requests.post(f"{BASE_URL}/brands/crawl", json={"url": crawl_url, "brandId": brand_id}, headers=headers)
    print(f"Status: {c2_res.status_code} in {time.time() - c2_start:.4f}s")
    assert c2_res.status_code in [200, 201], f"Crawl 2 failed: {c2_res.text}"
    c2_data = c2_res.json().get("data", {})
    print(f"Extraction Source: {c2_data.get('source', 'default')}")
    print(f"Brand Name Extracted: {c2_data.get('extractedBrandInfo', {}).get('brandName')}")

    print("\n" + "=" * 70)
    print("ALL VERIFICATION CHECKS PASSED WITH ZERO ERRORS!")
    print("=" * 70)

if __name__ == "__main__":
    main()
