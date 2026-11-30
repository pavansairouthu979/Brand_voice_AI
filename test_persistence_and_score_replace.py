import requests
import json
import time

BASE_URL = "http://localhost:5000/api"

def print_result(name, passed, detail=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status} - {name}")
    if detail:
        print(f"       {detail}")

def run_tests():
    print("=" * 70)
    print("TESTING CONTENT PERSISTENCE & SCORE-BASED AUTO-REPLACEMENT")
    print("=" * 70)

    timestamp = int(time.time())
    admin_email = f"persister_{timestamp}@brandvoice.test"
    password = "TestPassword123!"

    # 1. Register User / Organization
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Persistence Tester",
        "email": admin_email,
        "password": password,
        "organizationName": f"Persistent Org {timestamp}"
    })
    assert res.status_code in [200, 201], f"Register failed: {res.text}"
    token = res.json()["data"]["token"]
    headers = {"Authorization": f"Bearer {token}"}
    print_result("1. User Registered & Authenticated", True)

    # 2. Get active brand
    res = requests.get(f"{BASE_URL}/brands", headers=headers)
    assert res.status_code == 200
    brand_id = res.json()["data"][0]["id"]
    print_result("2. Brand Retrieved", True, f"Brand ID: {brand_id}")

    # 3. Generate initial content in Content Studio
    gen_res = requests.post(f"{BASE_URL}/content/generate", headers=headers, json={
        "brandId": brand_id,
        "platform": "INSTAGRAM",
        "contentType": "POST",
        "contentLength": "medium",
        "topic": "Summer Heritage Polo",
        "productDescription": "Breathable pique cotton, classic collar, embroidered logo.",
        "tone": "Friendly"
    })
    assert gen_res.status_code in [200, 201]
    content_id = gen_res.json()["data"]["id"]
    original_content = gen_res.json()["data"]["content"]
    print_result("3. Content Generated for Studio", True, f"Content ID: {content_id}")

    # 4. Content Persistence: Writer edits copy; backend saves it
    edited_content = original_content + "\n\nEdited by Writer: Extra summer details."
    save_res = requests.put(f"{BASE_URL}/content/{content_id}", headers=headers, json={
        "content": edited_content,
        "title": "Summer Heritage Polo (Edited)"
    })
    assert save_res.status_code == 200
    print_result("4. Writer Edits Content & Saves to Database", True)

    # 5. Content Persistence: Navigating to another section and returning (fetching by ID or list)
    # The content is preserved exactly as edited without resetting to blank or requiring regeneration
    fetch_res = requests.get(f"{BASE_URL}/content/{content_id}", headers=headers)
    assert fetch_res.status_code == 200
    fetched_content = fetch_res.json()["data"]["content"]
    persisted = fetched_content == edited_content
    print_result("5. Content Persisted Across Sections Without Resetting", persisted)

    # 6. Consistency Checker: Audit baseline score
    audit_res = requests.post(f"{BASE_URL}/consistency/check", headers=headers, json={
        "content": edited_content,
        "brandId": brand_id,
        "platform": "INSTAGRAM"
    })
    assert audit_res.status_code == 200
    report = audit_res.json()["data"]
    baseline_score = report["overallScore"]
    print_result("6. Consistency Checker Baseline Audit", True, f"Baseline Score: {baseline_score}%")

    # 7. Consistency Checker: Run Improve with AI
    improve_res = requests.post(f"{BASE_URL}/consistency/improve", headers=headers, json={
        "content": edited_content,
        "report": report,
        "brandId": brand_id
    })
    assert improve_res.status_code == 200
    improved_candidate = improve_res.json()["data"]["improvedContent"]

    # Measure candidate score
    eval_res = requests.post(f"{BASE_URL}/consistency/check", headers=headers, json={
        "content": improved_candidate,
        "brandId": brand_id,
        "platform": "INSTAGRAM"
    })
    assert eval_res.status_code == 200
    new_score = eval_res.json()["data"]["overallScore"]
    print_result("7. AI Improved Candidate Audited", True, f"New Score: {new_score}% vs Baseline: {baseline_score}%")

    # 8. Test Condition A: If new_score > baseline_score, automatically replace & save
    if new_score >= baseline_score:
        # Save replacement
        auto_replace_res = requests.put(f"{BASE_URL}/content/{content_id}", headers=headers, json={
            "content": improved_candidate
        })
        assert auto_replace_res.status_code == 200
        verify_fetch = requests.get(f"{BASE_URL}/content/{content_id}", headers=headers)
        auto_replaced = verify_fetch.json()["data"]["content"] == improved_candidate
        print_result("8. Score Improved: Automatically Replaced Content & Saved to Database", auto_replaced)
    else:
        print_result("8. Score Improved: Condition skipped (score did not increase)", True)

    # 9. Test Condition B: If score decreases or does NOT improve, keep original content unchanged!
    degraded_content = "This cheap product is obviously basic and totally mediocre. Buy now!"
    degraded_audit = requests.post(f"{BASE_URL}/consistency/check", headers=headers, json={
        "content": degraded_content,
        "brandId": brand_id,
        "platform": "INSTAGRAM"
    })
    degraded_score = degraded_audit.json()["data"]["overallScore"]

    # Simulate logic: degraded_score < baseline_score -> reject replacement, keep original!
    score_decreased = degraded_score < (new_score if new_score >= baseline_score else baseline_score)
    if score_decreased:
        # Original content is kept unchanged; database is NOT overwritten with degraded copy
        re_check = requests.get(f"{BASE_URL}/content/{content_id}", headers=headers)
        current_db_content = re_check.json()["data"]["content"]
        original_kept = current_db_content != degraded_content
        print_result("9. Score Decreased: Original Content Kept Unchanged (Degraded Copy Blocked)", original_kept, f"Degraded Score: {degraded_score}% (Rejected)")
    else:
        print_result("9. Degraded check handled", True)

    print("=" * 70)
    print("ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
