import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import delete, select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    DeptRoleCreate,
    DeptRolePublic,
    DeptRolesPublic,
    DeptRoleUpdate,
    Message,
    OrgRoleCreate,
    OrgRolePublic,
    OrgRolesPublic,
    OrgRoleUpdate,
    PermissionCatalogPublic,
)
from app.models import DepartmentMember, User
from app.models.roles import DeptRoleDef, DeptRolePermission, OrgRoleDef, OrgRolePermission
from app.permissions.catalog import (
    DEPT_PERMISSION_CATALOG,
    DEPT_PERMISSION_KEYS,
    ORG_PERMISSION_CATALOG,
    ORG_PERMISSION_KEYS,
)
from app.services import authorization as authz
from app.services.permissions import require_org
from app.services.role_seeding import seed_all_roles

router = APIRouter(prefix="/roles", tags=["roles"])


def _validate_permissions(perms: list[str], *, allowed: set[str]) -> list[str]:
    clean = sorted(set(perms))
    unknown = [p for p in clean if p not in allowed]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unknown permissions: {', '.join(unknown)}")
    return clean


def _require_roles_read(session: SessionDep, current_user: CurrentUser) -> None:
    if (
        authz.has_org_permission(session, current_user, "roles.manage")
        or authz.has_org_permission(session, current_user, "organization.policies")
        or authz.has_org_permission(session, current_user, "users.manage")
    ):
        return
    raise HTTPException(status_code=403, detail="Missing permission: roles.read")


def _org_role_public(session: SessionDep, role: OrgRoleDef) -> OrgRolePublic:
    perms = sorted(
        session.exec(
            select(OrgRolePermission.permission).where(OrgRolePermission.role_id == role.id)
        ).all()
    )
    return OrgRolePublic(
        id=role.id,
        org_id=role.org_id,
        name=role.name,
        slug=role.slug,
        description=role.description,
        is_system=role.is_system,
        permissions=perms,
    )


def _dept_role_public(session: SessionDep, role: DeptRoleDef) -> DeptRolePublic:
    perms = sorted(
        session.exec(
            select(DeptRolePermission.permission).where(DeptRolePermission.role_id == role.id)
        ).all()
    )
    return DeptRolePublic(
        id=role.id,
        org_id=role.org_id,
        name=role.name,
        slug=role.slug,
        description=role.description,
        is_system=role.is_system,
        permissions=perms,
    )


@router.get("/permissions", response_model=PermissionCatalogPublic)
def permission_catalog(session: SessionDep, current_user: CurrentUser) -> Any:
    require_org(current_user)
    _require_roles_read(session, current_user)
    return PermissionCatalogPublic(
        org=[dict(x) for x in ORG_PERMISSION_CATALOG],
        dept=[dict(x) for x in DEPT_PERMISSION_CATALOG],
    )


@router.get("/org", response_model=OrgRolesPublic)
def list_org_roles(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    _require_roles_read(session, current_user)
    seed_all_roles(session, org_id)
    roles = session.exec(
        select(OrgRoleDef).where(OrgRoleDef.org_id == org_id).order_by(OrgRoleDef.name)
    ).all()
    data = [_org_role_public(session, r) for r in roles]
    return OrgRolesPublic(data=data, count=len(data))


@router.post("/org", response_model=OrgRolePublic)
def create_org_role(session: SessionDep, current_user: CurrentUser, body: OrgRoleCreate) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    perms = _validate_permissions(body.permissions, allowed=ORG_PERMISSION_KEYS)
    role = OrgRoleDef(
        org_id=org_id,
        name=body.name.strip(),
        slug=None,
        description=body.description,
        is_system=False,
    )
    session.add(role)
    session.flush()
    for p in perms:
        session.add(OrgRolePermission(role_id=role.id, permission=p))
    session.commit()
    session.refresh(role)
    return _org_role_public(session, role)


@router.patch("/org/{role_id}", response_model=OrgRolePublic)
def update_org_role(
    session: SessionDep, current_user: CurrentUser, role_id: uuid.UUID, body: OrgRoleUpdate
) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    role = session.get(OrgRoleDef, role_id)
    if not role or role.org_id != org_id:
        raise HTTPException(status_code=404, detail="Org role not found")
    if role.is_system and body.name is not None and body.name.strip() != role.name:
        raise HTTPException(status_code=400, detail="System role name is immutable")
    if body.name is not None:
        role.name = body.name.strip()
    if body.description is not None:
        role.description = body.description
    session.add(role)
    if body.permissions is not None:
        perms = _validate_permissions(body.permissions, allowed=ORG_PERMISSION_KEYS)
        session.exec(delete(OrgRolePermission).where(OrgRolePermission.role_id == role.id))
        for p in perms:
            session.add(OrgRolePermission(role_id=role.id, permission=p))
    session.commit()
    session.refresh(role)
    return _org_role_public(session, role)


@router.delete("/org/{role_id}", response_model=Message)
def delete_org_role(
    session: SessionDep, current_user: CurrentUser, role_id: uuid.UUID
) -> Message:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    role = session.get(OrgRoleDef, role_id)
    if not role or role.org_id != org_id:
        raise HTTPException(status_code=404, detail="Org role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System role cannot be deleted")
    in_use = session.exec(select(User).where(User.org_role_id == role_id)).first()
    if in_use:
        raise HTTPException(status_code=400, detail="Role is assigned to one or more users")
    session.exec(delete(OrgRolePermission).where(OrgRolePermission.role_id == role.id))
    session.delete(role)
    session.commit()
    return Message(message="Org role deleted")


@router.get("/dept", response_model=DeptRolesPublic)
def list_dept_roles(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    _require_roles_read(session, current_user)
    seed_all_roles(session, org_id)
    roles = session.exec(
        select(DeptRoleDef).where(DeptRoleDef.org_id == org_id).order_by(DeptRoleDef.name)
    ).all()
    data = [_dept_role_public(session, r) for r in roles]
    return DeptRolesPublic(data=data, count=len(data))


@router.post("/dept", response_model=DeptRolePublic)
def create_dept_role(
    session: SessionDep, current_user: CurrentUser, body: DeptRoleCreate
) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    perms = _validate_permissions(body.permissions, allowed=DEPT_PERMISSION_KEYS)
    role = DeptRoleDef(
        org_id=org_id,
        name=body.name.strip(),
        slug=None,
        description=body.description,
        is_system=False,
    )
    session.add(role)
    session.flush()
    for p in perms:
        session.add(DeptRolePermission(role_id=role.id, permission=p))
    session.commit()
    session.refresh(role)
    return _dept_role_public(session, role)


@router.patch("/dept/{role_id}", response_model=DeptRolePublic)
def update_dept_role(
    session: SessionDep, current_user: CurrentUser, role_id: uuid.UUID, body: DeptRoleUpdate
) -> Any:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    role = session.get(DeptRoleDef, role_id)
    if not role or role.org_id != org_id:
        raise HTTPException(status_code=404, detail="Department role not found")
    if role.is_system and body.name is not None and body.name.strip() != role.name:
        raise HTTPException(status_code=400, detail="System role name is immutable")
    if body.name is not None:
        role.name = body.name.strip()
    if body.description is not None:
        role.description = body.description
    session.add(role)
    if body.permissions is not None:
        perms = _validate_permissions(body.permissions, allowed=DEPT_PERMISSION_KEYS)
        session.exec(delete(DeptRolePermission).where(DeptRolePermission.role_id == role.id))
        for p in perms:
            session.add(DeptRolePermission(role_id=role.id, permission=p))
    session.commit()
    session.refresh(role)
    return _dept_role_public(session, role)


@router.delete("/dept/{role_id}", response_model=Message)
def delete_dept_role(
    session: SessionDep, current_user: CurrentUser, role_id: uuid.UUID
) -> Message:
    org_id = require_org(current_user)
    authz.require_org_permission(session, current_user, "roles.manage")
    role = session.get(DeptRoleDef, role_id)
    if not role or role.org_id != org_id:
        raise HTTPException(status_code=404, detail="Department role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System role cannot be deleted")
    in_use = session.exec(
        select(DepartmentMember).where(DepartmentMember.dept_role_id == role_id)
    ).first()
    if in_use:
        raise HTTPException(
            status_code=400, detail="Role is assigned to one or more department members"
        )
    session.exec(delete(DeptRolePermission).where(DeptRolePermission.role_id == role.id))
    session.delete(role)
    session.commit()
    return Message(message="Department role deleted")
