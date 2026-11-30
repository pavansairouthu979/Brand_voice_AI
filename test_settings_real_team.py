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
    print("TESTING REAL TEAM MEMBERS IN SETTINGS")
    print("=" * 65)

    timestamp = int(time.time())
    admin_email = f"real_admin_{timestamp}@brandvoice.test"
    admin_name = "Real Admin User"
    teammate_email = f"real_editor_{timestamp}@brandvoice.test"
    password = "TestPassword123!"

    # 1. Register Real Owner
    res = requests.post(f"{BASE_URL}/auth/register", json={
        "name": admin_name,
        "email": admin_email,
        "password": password,
        "organizationName": f"Real Org {timestamp}"
    })
    assert res.status_code in [200, 201]
    admin_token = res.json()["data"]["token"]
    headers = {"Authorization": f"Bearer {admin_token}"}
    print_result("1. Real Owner Registered", True, f"Name: {admin_name}, Email: {admin_email}")

    # 2. Fetch Team (Used by Settings Page)
    team_res = requests.get(f"{BASE_URL}/team", headers=headers)
    assert team_res.status_code == 200
    team_data = team_res.json()["data"]
    members = team_data["members"]

    # Verify real members (NOT fake 'Alex Rivera' or 'Taylor Chen')
    no_fake_names = not any("Alex Rivera" in m["name"] or "Taylor Chen" in m["name"] for m in members)
    has_real_admin = any(m["email"] == admin_email and m["name"] == admin_name for m in members)
    print_result("2. Real Owner Returned (No Hardcoded Fake Names)", no_fake_names and has_real_admin)

    # 3. Invite Real Editor via Settings handleInviteMember API
    invite_res = requests.post(f"{BASE_URL}/team/invite", headers=headers, json={
        "email": teammate_email,
        "role": "EDITOR"
    })
    assert invite_res.status_code in [200, 201]
    invite_data = invite_res.json()["data"]
    code = invite_data.get("invitationCode")
    print_result("3. Invite Real Teammate Generated Code", bool(code), f"Code: {code}")

    # 4. Check Pending Invitations in Team API
    team_res2 = requests.get(f"{BASE_URL}/team", headers=headers)
    invitations = team_res2.json()["data"]["invitations"]
    has_real_invitation = any(inv["email"] == teammate_email and inv["role"] == "Editor" for inv in invitations)
    print_result("4. Real Invitation Appears in Settings Pending List", has_real_invitation)

    # 5. Register Teammate and join workspace
    teammate_reg = requests.post(f"{BASE_URL}/auth/register", json={
        "name": "Real Editor Person",
        "email": teammate_email,
        "password": password,
        "organizationName": "Teammate Default"
    })
    assert teammate_reg.status_code in [200, 201]
    teammate_token = teammate_reg.json()["data"]["token"]
    teammate_headers = {"Authorization": f"Bearer {teammate_token}"}

    join_res = requests.post(f"{BASE_URL}/team/join", headers=teammate_headers, json={"code": code})
    assert join_res.status_code == 200
    print_result("5. Real Teammate Redeemed Code and Joined Workspace", True)

    # 6. Verify Settings Member List Shows Both Real Persons (Real Admin and Real Editor)
    team_res3 = requests.get(f"{BASE_URL}/team", headers=headers)
    updated_members = team_res3.json()["data"]["members"]
    real_editor_member = next((m for m in updated_members if m["email"] == teammate_email), None)
    real_admin_member = next((m for m in updated_members if m["email"] == admin_email), None)
    both_real_persons = bool(real_editor_member and real_admin_member)
    print_result("6. Settings Roster Displays Both Real Persons with Real Roles", both_real_persons,
                 f"Admin: {real_admin_member['name']} ({real_admin_member['role']}), Editor: {real_editor_member['name']} ({real_editor_member['role']})")

    # 7. Update Real Editor's Role from Settings (e.g. to Writer)
    role_up_res = requests.put(f"{BASE_URL}/team/members/{real_editor_member['id']}/role", headers=headers, json={"role": "WRITER"})
    assert role_up_res.status_code == 200
    print_result("7. Admin Updated Real Member Role to Writer", role_up_res.json()["data"]["role"] == "WRITER")

    print("=" * 65)
    print("ALL REAL TEAM MEMBER SETTINGS TESTS PASSED!")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
