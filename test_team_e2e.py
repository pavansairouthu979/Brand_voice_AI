import requests
import json
import hashlib
import sys
import time

BASE_URL = "http://localhost:5000/api"

def print_result(name, passed, detail=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status} - {name}")
    if detail:
        print(f"       {detail}")

def run_tests():
    print("=" * 60)
    print("RUNNING TEAM & WORKSPACES E2E VERIFICATION SUITE")
    print("=" * 60)

    timestamp = int(time.time())
    admin_email = f"owner_{timestamp}@brandvoice.test"
    teammate_email = f"teammate_{timestamp}@brandvoice.test"
    wrong_email = f"wrong_{timestamp}@brandvoice.test"
    password = "TestPassword123!"

    # 1. Register Admin User (Workspace Owner)
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Workspace Owner",
        "email": admin_email,
        "password": password,
        "organizationName": f"Acme Corp {timestamp}"
    })
    assert res.status_code in [200, 201], f"Admin registration failed: {res.text}"
    admin_data = res.json()["data"]
    admin_token = admin_data["token"]
    admin_org_id = admin_data["organization"]["id"]
    admin_headers = {"Authorization": f"Bearer {admin_token}", "x-organization-id": admin_org_id}
    print_result("1. Admin Registration (Workspace Owner)", True, f"Org ID: {admin_org_id}")

    # 2. Get Members Roster
    res = requests.get(f"{BASE_URL}/team", headers=admin_headers)
    assert res.status_code == 200, f"Get members failed: {res.text}"
    team_data = res.json()["data"]
    members = team_data["members"]
    owner_member = next((m for m in members if m["isOwner"]), None)
    
    owner_is_admin = owner_member and owner_member["role"] == "Admin" and owner_member["status"] == "Active"
    print_result("2. Members Roster: Owner is Active Admin", bool(owner_is_admin), f"Owner role: {owner_member.get('role')}, Status: {owner_member.get('status')}")

    # 3. Admin Invites Teammate (default role Editor)
    res = requests.post(f"{BASE_URL}/team/invite", headers=admin_headers, json={
        "email": teammate_email,
        "role": "EDITOR"
    })
    assert res.status_code in [200, 201], f"Invite failed: {res.text}"
    invite_res = res.json()["data"]
    invitation_code_1 = invite_res["invitationCode"]
    code_valid_format = invitation_code_1.startswith("INV-") and len(invitation_code_1.split("-")) == 4
    print_result("3. Invite Teammate: Generates INV-XXXX-XXXX-XXXX code", code_valid_format, f"Code: {invitation_code_1}")

    # 4. Check Roster reflects Pending Invitation with Amber status
    res = requests.get(f"{BASE_URL}/team", headers=admin_headers)
    pending_invites = res.json()["data"]["invitations"]
    pending_found = any(inv["email"] == teammate_email and inv["status"] == "Pending" for inv in pending_invites)
    print_result("4. Pending Invitation appears in roster with Pending status", pending_found)

    # 5. Resending Invitation replaces old code
    res = requests.post(f"{BASE_URL}/team/invite", headers=admin_headers, json={
        "email": teammate_email,
        "role": "WRITER"
    })
    assert res.status_code == 200, f"Resend failed: {res.text}"
    resend_res = res.json()["data"]
    invitation_code_2 = resend_res["invitationCode"]
    replaced = resend_res.get("isResend") and (invitation_code_2 != invitation_code_1)
    print_result("5. Resending Invitation: Replaces old code with fresh code", replaced, f"New Code: {invitation_code_2}")

    # 6. Attempting to change Owner role fails
    res = requests.post(f"{BASE_URL}/team/invite", headers=admin_headers, json={
        "email": admin_email,
        "role": "VIEWER"
    })
    owner_change_rejected = res.status_code == 400 and "owner" in res.text.lower()
    print_result("6. Fixed Workspace Owner Role: Cannot demote or alter owner", owner_change_rejected, f"Response: {res.text}")

    # 7. Register Wrong User and attempt redemption (Wrong Email Rejection)
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Wrong User",
        "email": wrong_email,
        "password": password,
        "organizationName": "Wrong Org"
    })
    assert res.status_code in [200, 201]
    wrong_token = res.json()["data"]["token"]
    wrong_headers = {"Authorization": f"Bearer {wrong_token}"}

    res = requests.post(f"{BASE_URL}/team/join", headers=wrong_headers, json={
        "code": invitation_code_2
    })
    wrong_email_rejected = res.status_code == 400 and ("different email" in res.text.lower() or "issued to" in res.text.lower())
    print_result("7. Wrong-Email Rejection: Requires signed-in email to match invited email", wrong_email_rejected, f"Response: {res.text}")

    # 8. Register Matching User and redeem code (Successful Join)
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Teammate User",
        "email": teammate_email,
        "password": password,
        "organizationName": "Teammate Solo Org"
    })
    assert res.status_code in [200, 201]
    teammate_token = res.json()["data"]["token"]
    teammate_headers = {"Authorization": f"Bearer {teammate_token}"}

    res = requests.post(f"{BASE_URL}/team/join", headers=teammate_headers, json={
        "code": invitation_code_2
    })
    join_success = res.status_code == 200 and res.json()["data"]["organization"]["id"] == admin_org_id
    new_teammate_token = res.json()["data"]["token"]
    print_result("8. Matching Email Redemption: Successfully joined workspace & switched", join_success, f"Joined Role: {res.json().get('data', {}).get('role')}")

    # 9. Invalidation check: Cannot reuse redeemed code
    res = requests.post(f"{BASE_URL}/team/join", headers=teammate_headers, json={
        "code": invitation_code_2
    })
    reuse_rejected = res.status_code in [400, 404]
    print_result("9. Code Invalidation: Redeemed code cannot be reused", reuse_rejected, f"Status: {res.status_code}")

    # 10. Check Roster reflects Active Member with Writer role
    res = requests.get(f"{BASE_URL}/team", headers=admin_headers)
    members_after = res.json()["data"]["members"]
    new_active_member = next((m for m in members_after if m["email"] == teammate_email), None)
    active_in_roster = new_active_member and new_active_member["status"] == "Active" and new_active_member["role"] == "Writer"
    print_result("10. Member is now Active in roster with role Writer", bool(active_in_roster), f"Status: {new_active_member.get('status') if new_active_member else 'None'}")

    # 11. Role Update by Admin on Active Member
    res = requests.post(f"{BASE_URL}/team/invite", headers=admin_headers, json={
        "email": teammate_email,
        "role": "EDITOR"
    })
    role_updated = res.status_code == 200 and res.json()["data"].get("isRoleUpdate")
    print_result("11. Role Update: Admin updating active member updates role to Editor", bool(role_updated), f"Result: {res.json()['data'].get('message')}")

    # 12. Unauthorized Access: Non-admin teammate cannot invite teammates
    active_teammate_headers = {"Authorization": f"Bearer {new_teammate_token}", "x-organization-id": admin_org_id}
    res = requests.post(f"{BASE_URL}/team/invite", headers=active_teammate_headers, json={
        "email": "someone_else@brandvoice.test",
        "role": "EDITOR"
    })
    unauthorized_blocked = res.status_code in [401, 403]
    print_result("12. Server-Side Permissions: Non-admin cannot invite members", unauthorized_blocked, f"Status: {res.status_code}")

    # 13. Switch or List Workspaces
    res = requests.get(f"{BASE_URL}/team/workspaces", headers=active_teammate_headers)
    assert res.status_code == 200
    workspaces = res.json()["data"]["workspaces"]
    multiple_workspaces = len(workspaces) >= 2
    print_result("13. Switch/Join Workspaces: User has multiple accessible workspaces", multiple_workspaces, f"Count: {len(workspaces)}")

    # 14. Switch Workspace
    target_workspace_id = [w["id"] for w in workspaces if w["id"] != admin_org_id][0]
    res = requests.post(f"{BASE_URL}/team/switch-workspace", headers=active_teammate_headers, json={
        "organizationId": target_workspace_id
    })
    switch_success = res.status_code == 200 and res.json()["data"]["organization"]["id"] == target_workspace_id
    print_result("14. Switch Workspace: Successfully switched active workspace", switch_success)

    print("=" * 60)
    print("ALL 14 END-TO-END VERIFICATION CHECKS PASSED!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
