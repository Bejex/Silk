import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, File, HTTPException, UploadFile
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Message,
    Organization,
    OrganizationPublic,
    OrganizationUpdate,
    OrgPoliciesUpdate,
    OrgUserUpdate,
    User,
    UserPublic,
    UsersPublic,
)
from app.services import authorization as authz
from app.services.permissions import require_org
from app.services.user_roles import user_to_public

router = APIRouter(prefix="/organization", tags=["organization"])

BRANDING_DIR = Path("uploads/branding")


@router.get("/", response_model=OrganizationPublic)
def read_organization(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return org


@router.patch("/", response_model=OrganizationPublic)
def update_organization(
    session: SessionDep,
    current_user: CurrentUser,
    body: OrganizationUpdate,
) -> Any:
    authz.require_org_permission(session, current_user, "organization.settings")
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    data = body.model_dump(exclude_unset=True)
    org.sqlmodel_update(data)
    session.add(org)
    session.commit()
    session.refresh(org)
    return org


@router.post("/complete-setup", response_model=Message)
def complete_setup(session: SessionDep, current_user: CurrentUser) -> Any:
    authz.require_org_permission(session, current_user, "organization.settings")
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.setup_complete = True
    session.add(org)
    session.commit()
    return Message(message="Setup complete")


@router.patch("/policies", response_model=OrganizationPublic)
def update_policies(
    session: SessionDep, current_user: CurrentUser, body: OrgPoliciesUpdate
) -> Any:
    authz.require_org_permission(session, current_user, "organization.policies")
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    settings = dict(org.settings or {})
    settings["policies"] = body.policies
    org.settings = settings
    session.add(org)
    session.commit()
    session.refresh(org)
    return org


@router.post("/logo", response_model=OrganizationPublic)
async def upload_logo(
    session: SessionDep,
    current_user: CurrentUser,
    file: UploadFile = File(...),
) -> Any:
    authz.require_org_permission(session, current_user, "organization.settings")
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    ext = "svg" if file.content_type == "image/svg+xml" else "png"
    BRANDING_DIR.mkdir(parents=True, exist_ok=True)
    dest = BRANDING_DIR / f"org_{org_id}.{ext}"
    content = await file.read()
    dest.write_bytes(content)
    org.logo_url = f"/api/v1/organization/logo/{org_id}.{ext}"
    session.add(org)
    session.commit()
    session.refresh(org)
    return org


@router.delete("/logo", response_model=OrganizationPublic)
def remove_logo(session: SessionDep, current_user: CurrentUser) -> Any:
    authz.require_org_permission(session, current_user, "organization.settings")
    org_id = require_org(current_user)
    org = session.get(Organization, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    for ext in ("png", "svg"):
        path = BRANDING_DIR / f"org_{org_id}.{ext}"
        if path.exists():
            path.unlink()
    org.logo_url = None
    session.add(org)
    session.commit()
    session.refresh(org)
    return org


@router.get("/users", response_model=UsersPublic)
def list_org_users(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "users.manage")
    users = session.exec(
        select(User).where(User.org_id == org_id).order_by(User.created_at)  # type: ignore
    ).all()
    data = [user_to_public(session, u) for u in users]
    return UsersPublic(data=data, count=len(data))


@router.patch("/users/{user_id}", response_model=UserPublic)
def update_org_user(
    session: SessionDep,
    current_user: CurrentUser,
    user_id: uuid.UUID,
    body: OrgUserUpdate,
) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "users.manage")
    user = session.get(User, user_id)
    if not user or user.org_id != org_id:
        raise HTTPException(status_code=404, detail="User not found")
    if body.org_role_id is not None:
        from app.models.roles import OrgRoleDef

        role = session.get(OrgRoleDef, body.org_role_id)
        if not role or role.org_id != org_id:
            raise HTTPException(status_code=400, detail="Invalid org role")
        user.org_role_id = body.org_role_id
    if body.user_status is not None:
        user.user_status = body.user_status
        if body.user_status.value == "disabled":
            user.is_active = False
        elif body.user_status.value == "active":
            user.is_active = True
    session.add(user)
    session.commit()
    session.refresh(user)
    return user_to_public(session, user)
