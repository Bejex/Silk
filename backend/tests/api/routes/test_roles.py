from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models import Organization
from app.services.role_seeding import seed_all_roles
from tests.utils.user import create_random_user
from tests.utils.utils import get_superuser_token_headers


def test_seed_all_roles_idempotent(db: Session) -> None:
    org = db.exec(select(Organization)).first()
    if not org:
        user = create_random_user(db)
        org = db.get(Organization, user.org_id)
    assert org is not None
    first_org, first_dept = seed_all_roles(db, org.id)
    second_org, second_dept = seed_all_roles(db, org.id)
    assert first_org == second_org
    assert first_dept == second_dept


def test_list_org_roles(client: TestClient) -> None:
    headers = get_superuser_token_headers(client)
    res = client.get("/api/v1/roles/org", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["count"] >= 3
    slugs = {r["slug"] for r in body["data"]}
    assert "admin" in slugs
    assert "member" in slugs
    assert "viewer" in slugs


def test_create_update_delete_custom_org_role(client: TestClient) -> None:
    headers = get_superuser_token_headers(client)
    create = client.post(
        "/api/v1/roles/org",
        headers=headers,
        json={
            "name": "Compliance Analyst",
            "description": "Can view and report",
            "permissions": ["projects.view_all", "portfolio.view"],
        },
    )
    assert create.status_code == 200
    role = create.json()
    assert role["is_system"] is False
    role_id = role["id"]

    update = client.patch(
        f"/api/v1/roles/org/{role_id}",
        headers=headers,
        json={"permissions": ["projects.view_all"]},
    )
    assert update.status_code == 200
    assert update.json()["permissions"] == ["projects.view_all"]

    delete = client.delete(f"/api/v1/roles/org/{role_id}", headers=headers)
    assert delete.status_code == 200


def test_create_update_delete_custom_dept_role(client: TestClient) -> None:
    headers = get_superuser_token_headers(client)
    create = client.post(
        "/api/v1/roles/dept",
        headers=headers,
        json={
            "name": "Dept Reviewer",
            "description": "Reviews department work",
            "permissions": ["tasks.read", "handoffs.resolve"],
        },
    )
    assert create.status_code == 200
    role = create.json()
    assert role["is_system"] is False
    role_id = role["id"]

    update = client.patch(
        f"/api/v1/roles/dept/{role_id}",
        headers=headers,
        json={"permissions": ["tasks.read"]},
    )
    assert update.status_code == 200
    assert update.json()["permissions"] == ["tasks.read"]

    delete = client.delete(f"/api/v1/roles/dept/{role_id}", headers=headers)
    assert delete.status_code == 200


def test_cannot_delete_system_org_role(client: TestClient) -> None:
    headers = get_superuser_token_headers(client)
    roles = client.get("/api/v1/roles/org", headers=headers).json()["data"]
    system_role = next(r for r in roles if r["is_system"])
    resp = client.delete(f"/api/v1/roles/org/{system_role['id']}", headers=headers)
    assert resp.status_code == 400


def test_cannot_create_role_with_wrong_scope_permissions(client: TestClient) -> None:
    headers = get_superuser_token_headers(client)
    org_bad = client.post(
        "/api/v1/roles/org",
        headers=headers,
        json={"name": "BadOrgRole", "description": "", "permissions": ["tasks.write"]},
    )
    assert org_bad.status_code == 400
    dept_bad = client.post(
        "/api/v1/roles/dept",
        headers=headers,
        json={"name": "BadDeptRole", "description": "", "permissions": ["users.manage"]},
    )
    assert dept_bad.status_code == 400
