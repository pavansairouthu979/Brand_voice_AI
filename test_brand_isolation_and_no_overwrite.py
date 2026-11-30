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
    print("TESTING BRAND ISOLATION & SUBMISSION OVERWRITE PREVENTION")
    print("=" * 70)

    timestamp = int(time.time())
    admin_email = f"lead_{timestamp}@isolation.test"
    password = "TestPassword123!"

    # 1. Register User / Organization
    reg_res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Agency Content Director",
        "email": admin_email,
        "password": password,
        "organizationName": f"Multi-Brand Agency {timestamp}"
    })
    assert reg_res.status_code in [200, 201], f"Register failed: {reg_res.text}"
    token = reg_res.json()["data"]["token"]
    headers = {"Authorization": f"Bearer {token}"}
    print_result("1. User Registered & Authenticated", True)

    # 2. Setup Brand A (US Polo Assn)
    res_a = requests.post(f"{BASE_URL}/brands", headers=headers, json={
        "name": f"US Polo Assn {timestamp}",
        "websiteUrl": "https://uspoloassn.com",
        "industry": "Fashion & Apparel",
        "description": "Sporty, classic, heritage-inspired authentic polo lifestyle"
    })
    assert res_a.status_code in [200, 201], f"Brand A creation failed: {res_a.text}"
    brand_a = res_a.json()["data"]
    brand_a_id = brand_a["id"]
    print_result("2. Brand A Created (US Polo Assn)", True, f"ID: {brand_a_id}")

    # 3. Setup Brand B (Amazon Retail)
    res_b = requests.post(f"{BASE_URL}/brands", headers=headers, json={
        "name": f"Amazon Retail {timestamp}",
        "websiteUrl": "https://aboutamazon.com",
        "industry": "E-Commerce & Tech",
        "description": "Authoritative, customer-obsessed global innovations and logistics"
    })
    assert res_b.status_code in [200, 201], f"Brand B creation failed: {res_b.text}"
    brand_b = res_b.json()["data"]
    brand_b_id = brand_b["id"]
    print_result("3. Brand B Created (Amazon Retail)", True, f"ID: {brand_b_id}")

    # 4. Generate Post 1 for Brand A
    topic_1 = "Classic Cotton Oxford Shirt"
    gen_1 = requests.post(f"{BASE_URL}/content/generate", headers=headers, json={
        "brandId": brand_a_id,
        "platform": "INSTAGRAM",
        "contentType": "POST",
        "contentLength": "medium",
        "topic": topic_1,
        "productDescription": "100% combed cotton, button-down collar, double-horse embroidery.",
        "tone": "Sporty"
    })
    assert gen_1.status_code in [200, 201], f"Generate Post 1 failed: {gen_1.text}"
    post_1 = gen_1.json()["data"]
    post_1_id = post_1["id"]
    print_result("4. Post 1 Generated for Brand A", True, f"Post ID: {post_1_id}, Title: {topic_1}")

    # 5. Writer Submits Post 1 to Admin for Review
    submit_1 = requests.patch(f"{BASE_URL}/content/{post_1_id}/status", headers=headers, json={
        "status": "IN_REVIEW"
    })
    assert submit_1.status_code == 200, f"Submit Post 1 failed: {submit_1.text}"
    print_result("5. Post 1 Submitted to Admin (IN_REVIEW)", True, f"Post ID: {post_1_id}")

    # 6. Verify Post 1 is safely IN_REVIEW in database
    get_1 = requests.get(f"{BASE_URL}/content/{post_1_id}", headers=headers)
    assert get_1.status_code == 200
    post_1_db = get_1.json()["data"]
    assert post_1_db["status"] == "IN_REVIEW", f"Expected IN_REVIEW, got {post_1_db['status']}"
    assert post_1_db["brandId"] == brand_a_id
    original_post_1_content = post_1_db["content"]
    original_post_1_title = post_1_db["title"]
    print_result("6. Post 1 Verified IN_REVIEW in Database", True, f"Status: {post_1_db['status']}")

    # 7. Writer creates Post 2 for Brand A (Decoupled workflow - Write Next Post)
    topic_2 = "Heritage Padded Bomber Jacket"
    # Testing the POST /content endpoint implemented to prevent overwriting
    create_2 = requests.post(f"{BASE_URL}/content", headers=headers, json={
        "brandId": brand_a_id,
        "platform": "INSTAGRAM",
        "topic": topic_2,
        "content": "Defy the elements in authentic heritage style. Water-resistant outer shell with thermal lining.",
        "status": "IN_REVIEW",
        "consistencyScore": 92
    })
    assert create_2.status_code in [200, 201], f"Create Post 2 failed: {create_2.text}"
    post_2 = create_2.json()["data"]
    post_2_id = post_2["id"]
    print_result("7. Post 2 Created & Submitted (Write Next Post)", True, f"Post 2 ID: {post_2_id}")

    # 8. CRITICAL CHECK: Verify Post 1 was NOT overwritten by Post 2!
    get_1_again = requests.get(f"{BASE_URL}/content/{post_1_id}", headers=headers)
    assert get_1_again.status_code == 200
    post_1_after = get_1_again.json()["data"]
    assert post_1_after["id"] == post_1_id
    assert post_1_after["title"] == original_post_1_title, f"Post 1 title was overwritten! {post_1_after['title']}"
    assert post_1_after["content"] == original_post_1_content, "Post 1 content was overwritten!"
    assert post_1_after["status"] == "IN_REVIEW", "Post 1 status was altered!"
    assert post_1_id != post_2_id, "Post 1 and Post 2 have the same ID!"
    print_result("8. Overwrite Prevention Verified (Post 1 Intact in Review)", True, 
                 f"Post 1 ({post_1_id}) & Post 2 ({post_2_id}) are distinct!")

    # 9. Verify Brand Isolation - Brand B Listing must have 0 content initially
    list_b = requests.get(f"{BASE_URL}/content?brandId={brand_b_id}", headers=headers)
    assert list_b.status_code == 200
    b_items = list_b.json()["data"]["items"]
    assert len(b_items) == 0, f"Brand B leaked content from Brand A! Found {len(b_items)} items"
    print_result("9. Brand B Isolation Verified (No Content Bleed from Brand A)", True, 
                 "Brand B has 0 items before generation")

    # 10. Generate Content for Brand B (Amazon Echo Dot)
    topic_b = "Amazon Echo Dot Smart Speaker"
    gen_b = requests.post(f"{BASE_URL}/content/generate", headers=headers, json={
        "brandId": brand_b_id,
        "platform": "INSTAGRAM",
        "contentType": "POST",
        "contentLength": "medium",
        "topic": topic_b,
        "productDescription": "Rich sound, compact design, voice control with Alexa, built-in smart home hub.",
        "tone": "Informative"
    })
    assert gen_b.status_code in [200, 201], f"Generate Brand B failed: {gen_b.text}"
    post_b = gen_b.json()["data"]
    post_b_id = post_b["id"]
    print_result("10. Content Generated for Brand B", True, f"Brand B Post ID: {post_b_id}")

    # 11. Verify Brand B Content is isolated to Brand B
    get_b = requests.get(f"{BASE_URL}/content/{post_b_id}", headers=headers)
    assert get_b.status_code == 200
    post_b_db = get_b.json()["data"]
    assert post_b_db["brandId"] == brand_b_id
    assert "polo" not in post_b_db["content"].lower(), "Brand B content contaminated with Brand A keywords!"
    print_result("11. Brand B Content Strictly Scoped to Brand B", True, f"Brand ID matches {brand_b_id}")

    # 12. Verify Brand A Listing only shows Brand A's 2 posts
    list_a = requests.get(f"{BASE_URL}/content?brandId={brand_a_id}", headers=headers)
    assert list_a.status_code == 200
    a_items = list_a.json()["data"]["items"]
    assert len(a_items) == 2, f"Expected 2 items for Brand A, got {len(a_items)}"
    for item in a_items:
        assert item["brandId"] == brand_a_id, f"Found item with non-matching brandId: {item['brandId']}"
    print_result("12. Brand A Content Listing Fully Isolated", True, f"Exactly {len(a_items)} items belonging to Brand A")

    print("=" * 70)
    print("ALL 12 TESTS PASSED! BRAND ISOLATION & NO-OVERWRITE CONFIRMED.")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
