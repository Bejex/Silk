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
)
from app.services.permissions import is_admin, require_org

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
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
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
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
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
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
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
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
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
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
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
