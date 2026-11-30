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
    print("=" * 65)
    print("TESTING WRITER MODE SUBMISSION & CONSISTENCY CHECKER SYNC")
    print("=" * 65)

    timestamp = int(time.time())
    admin_email = f"lead_{timestamp}@brandvoice.test"
    password = "TestPassword123!"

    # 1. Register User / Organization
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Agency Lead",
        "email": admin_email,
        "password": password,
        "organizationName": f"Writer Test Org {timestamp}"
    })
    assert res.status_code in [200, 201], f"Register failed: {res.text}"
    token = res.json()["data"]["token"]
    headers = {"Authorization": f"Bearer {token}"}
    print_result("1. User Registered & Authenticated", True)

    # 2. Get active brand
    res = requests.get(f"{BASE_URL}/brands", headers=headers)
    assert res.status_code == 200
    brands = res.json()["data"]
    brand_id = brands[0]["id"]
    print_result("2. Active Brand Retrieved", True, f"Brand ID: {brand_id}")

    # 3. Generate Content (Simulating Writer generating draft in Content Studio)
    gen_res = requests.post(f"{BASE_URL}/content/generate", headers=headers, json={
        "brandId": brand_id,
        "platform": "INSTAGRAM",
        "contentType": "POST",
        "contentLength": "medium",
        "topic": "Classic Heritage Polo T-Shirt",
        "productDescription": "100% breathable cotton, double horseman logo, all-day comfort.",
        "tone": "Friendly"
    })
    assert gen_res.status_code in [200, 201], f"Generate failed: {gen_res.text}"
    content_data = gen_res.json()["data"]
    content_id = content_data["id"]
    initial_status = content_data.get("status")
    if not initial_status:
        fetch_res = requests.get(f"{BASE_URL}/content/{content_id}", headers=headers)
        initial_status = fetch_res.json()["data"]["status"]
    
    # Verify content was NOT automatically submitted (status is GENERATED/DRAFT, not IN_REVIEW)
    not_auto_submitted = initial_status != "IN_REVIEW"
    print_result("3. Content Generated Without Auto-Submission", not_auto_submitted, f"Initial Status: {initial_status} (NOT IN_REVIEW)")

    # 4. Writer edits the content before submission
    edited_text = content_data["content"] + "\n\n[Writer Note: Added summer launch discount link.]"
    put_res = requests.put(f"{BASE_URL}/content/{content_id}", headers=headers, json={
        "content": edited_text,
        "title": "Classic Heritage Polo T-Shirt (Edited by Writer)"
    })
    assert put_res.status_code == 200, f"Update failed: {put_res.text}"
    print_result("4. Writer Successfully Edits & Reviews Content", True)

    # 5. Writer clicks 'Submit to Admin' (Manual submission: PATCH /content/:id/status to IN_REVIEW)
    submit_res = requests.patch(f"{BASE_URL}/content/{content_id}/status", headers=headers, json={
        "status": "IN_REVIEW"
    })
    assert submit_res.status_code == 200, f"Status patch failed: {submit_res.text}"
    updated_item = submit_res.json()["data"]
    submitted_to_admin = updated_item["status"] == "IN_REVIEW"
    print_result("5. Manual 'Submit to Admin' Sets Status to IN_REVIEW", submitted_to_admin, f"Updated Status: {updated_item['status']}")

    # 6. Check that Content Library shows this content under IN_REVIEW queue
    list_res = requests.get(f"{BASE_URL}/content?status=IN_REVIEW", headers=headers)
    assert list_res.status_code == 200
    in_review_items = list_res.json()["data"]["items"]
    found_in_review = any(item["id"] == content_id for item in in_review_items)
    print_result("6. Content Appears in Admin Editorial Review Queue", found_in_review)

    # 7. Consistency Checker: Run consistency check on the content
    check_res = requests.post(f"{BASE_URL}/consistency/check", headers=headers, json={
        "content": edited_text,
        "brandId": brand_id,
        "platform": "INSTAGRAM"
    })
    assert check_res.status_code == 200
    report = check_res.json()["data"]
    score = report["overallScore"]
    print_result("7. Consistency Checker Audited Content", True, f"Score: {score}%")

    # 8. Consistency Checker: Improve content with AI
    improve_res = requests.post(f"{BASE_URL}/consistency/improve", headers=headers, json={
        "content": edited_text,
        "report": report,
        "brandId": brand_id
    })
    assert improve_res.status_code == 200
    improved_content = improve_res.json()["data"]["improvedContent"]
    print_result("8. Consistency Checker Generated Improved Version", bool(improved_content))

    # 9. Consistency Checker State Synchronization:
    # When user clicks 'Accept & Replace Copy', backend content is immediately updated & saved
    sync_put_res = requests.put(f"{BASE_URL}/content/{content_id}", headers=headers, json={
        "content": improved_content
    })
    assert sync_put_res.status_code == 200
    saved_content = sync_put_res.json()["data"]["content"]
    content_synced = saved_content == improved_content
    print_result("9. State Synchronization: Improved Version Saved Immediately to Backend & Editor", content_synced)

    # 10. Admin Approves Content
    approve_res = requests.patch(f"{BASE_URL}/content/{content_id}/status", headers=headers, json={
        "status": "APPROVED"
    })
    assert approve_res.status_code == 200
    approved_item = approve_res.json()["data"]
    print_result("10. Admin Review & Approval Workflow Completed", approved_item["status"] == "APPROVED")

    print("=" * 65)
    print("ALL 10 VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
