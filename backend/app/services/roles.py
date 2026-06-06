import uuid

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models.roles import DeptRoleDef, OrgRoleDef
from app.services.role_seeding import seed_all_roles


def _normalize_slug(value: str | None) -> str | None:
    if value is None:
        return None
    return value.strip().lower()


def resolve_org_role_id(
    session: Session,
    org_id: uuid.UUID,
    explicit_role_id: uuid.UUID | None,
    legacy_slug: str | None,
) -> uuid.UUID:
    seed_all_roles(session, org_id)
    if explicit_role_id:
        role = session.get(OrgRoleDef, explicit_role_id)
        if not role or role.org_id != org_id:
            raise HTTPException(status_code=400, detail="Invalid org role")
        return explicit_role_id

    slug = _normalize_slug(legacy_slug) or "member"
    if slug == "shareholder":
        slug = "viewer"
    role = session.exec(
        select(OrgRoleDef).where(OrgRoleDef.org_id == org_id, OrgRoleDef.slug == slug)
    ).first()
    if role:
        return role.id
    fallback = session.exec(
        select(OrgRoleDef).where(OrgRoleDef.org_id == org_id, OrgRoleDef.slug == "member")
    ).first()
    if not fallback:
        raise HTTPException(status_code=400, detail="No default org role found")
    return fallback.id


def resolve_dept_role_id(
    session: Session,
    org_id: uuid.UUID,
    explicit_role_id: uuid.UUID | None,
    legacy_slug: str | None,
) -> uuid.UUID:
    seed_all_roles(session, org_id)
    if explicit_role_id:
        role = session.get(DeptRoleDef, explicit_role_id)
        if not role or role.org_id != org_id:
            raise HTTPException(status_code=400, detail="Invalid department role")
        return explicit_role_id

    slug = _normalize_slug(legacy_slug) or "member"
    if slug == "pm":
        # Legacy alias in UI/routes.
        slug = "owner"
    role = session.exec(
        select(DeptRoleDef).where(DeptRoleDef.org_id == org_id, DeptRoleDef.slug == slug)
    ).first()
    if role:
        return role.id
    fallback = session.exec(
        select(DeptRoleDef).where(DeptRoleDef.org_id == org_id, DeptRoleDef.slug == "member")
    ).first()
    if not fallback:
        raise HTTPException(status_code=400, detail="No default department role found")
    return fallback.id
