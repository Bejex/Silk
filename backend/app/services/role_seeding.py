import uuid

from sqlmodel import Session, delete, select

from app.models.roles import (
    DeptRoleDef,
    DeptRolePermission,
    OrgRoleDef,
    OrgRolePermission,
)

SYSTEM_ORG_ROLES: tuple[dict[str, object], ...] = (
    {
        "slug": "admin",
        "name": "Admin",
        "description": "Full workspace administration.",
        "permissions": (
            "projects.view_all",
            "projects.create",
            "projects.manage",
            "departments.manage",
            "users.manage",
            "users.invite",
            "roles.manage",
            "organization.settings",
            "organization.policies",
            "portfolio.view",
            "handoffs.view_all",
        ),
    },
    {
        "slug": "member",
        "name": "Member",
        "description": "Collaborate in assigned departments.",
        "permissions": ("projects.view_all",),
    },
    {
        "slug": "viewer",
        "name": "Viewer",
        "description": "Read-only visibility into portfolio and projects.",
        "permissions": ("projects.view_all", "portfolio.view"),
    },
)

SYSTEM_DEPT_ROLES: tuple[dict[str, object], ...] = (
    {
        "slug": "owner",
        "name": "Owner",
        "description": "Department lead with full control.",
        "permissions": (
            "dept.manage",
            "tasks.read",
            "tasks.write",
            "tasks.reassign",
            "handoffs.create",
            "handoffs.resolve",
        ),
    },
    {
        "slug": "member",
        "name": "Member",
        "description": "Department collaborator.",
        "permissions": ("tasks.read", "tasks.write", "handoffs.create"),
    },
    {
        "slug": "viewer",
        "name": "Viewer",
        "description": "Read-only department access.",
        "permissions": ("tasks.read",),
    },
)


def _upsert_org_role(
    session: Session, org_id: uuid.UUID, *, slug: str, name: str, description: str
) -> OrgRoleDef:
    role = session.exec(
        select(OrgRoleDef).where(OrgRoleDef.org_id == org_id, OrgRoleDef.slug == slug)
    ).first()
    if role is None:
        role = OrgRoleDef(
            org_id=org_id,
            slug=slug,
            name=name,
            description=description,
            is_system=True,
        )
        session.add(role)
        session.flush()
    else:
        role.name = name
        role.description = description
        role.is_system = True
        session.add(role)
        session.flush()
    return role


def _upsert_dept_role(
    session: Session, org_id: uuid.UUID, *, slug: str, name: str, description: str
) -> DeptRoleDef:
    role = session.exec(
        select(DeptRoleDef).where(DeptRoleDef.org_id == org_id, DeptRoleDef.slug == slug)
    ).first()
    if role is None:
        role = DeptRoleDef(
            org_id=org_id,
            slug=slug,
            name=name,
            description=description,
            is_system=True,
        )
        session.add(role)
        session.flush()
    else:
        role.name = name
        role.description = description
        role.is_system = True
        session.add(role)
        session.flush()
    return role


def _replace_org_permissions(
    session: Session, role_id: uuid.UUID, permissions: tuple[str, ...]
) -> None:
    session.exec(delete(OrgRolePermission).where(OrgRolePermission.role_id == role_id))
    for p in permissions:
        session.add(OrgRolePermission(role_id=role_id, permission=p))


def _replace_dept_permissions(
    session: Session, role_id: uuid.UUID, permissions: tuple[str, ...]
) -> None:
    session.exec(delete(DeptRolePermission).where(DeptRolePermission.role_id == role_id))
    for p in permissions:
        session.add(DeptRolePermission(role_id=role_id, permission=p))


def seed_all_roles(
    session: Session, org_id: uuid.UUID
) -> tuple[dict[str, uuid.UUID], dict[str, uuid.UUID]]:
    org_map: dict[str, uuid.UUID] = {}
    dept_map: dict[str, uuid.UUID] = {}

    for spec in SYSTEM_ORG_ROLES:
        role = _upsert_org_role(
            session,
            org_id,
            slug=spec["slug"],  # type: ignore[arg-type]
            name=spec["name"],  # type: ignore[arg-type]
            description=spec["description"],  # type: ignore[arg-type]
        )
        _replace_org_permissions(
            session, role.id, tuple(spec["permissions"])  # type: ignore[arg-type]
        )
        org_map[str(spec["slug"])] = role.id

    for spec in SYSTEM_DEPT_ROLES:
        role = _upsert_dept_role(
            session,
            org_id,
            slug=spec["slug"],  # type: ignore[arg-type]
            name=spec["name"],  # type: ignore[arg-type]
            description=spec["description"],  # type: ignore[arg-type]
        )
        _replace_dept_permissions(
            session, role.id, tuple(spec["permissions"])  # type: ignore[arg-type]
        )
        dept_map[str(spec["slug"])] = role.id

    session.flush()
    return org_map, dept_map


def get_org_role_by_slug(
    session: Session, org_id: uuid.UUID, slug: str
) -> OrgRoleDef | None:
    return session.exec(
        select(OrgRoleDef).where(OrgRoleDef.org_id == org_id, OrgRoleDef.slug == slug)
    ).first()
