import uuid
from typing import Iterable

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models import DepartmentMember, ProjectDepartment, User
from app.models.roles import DeptRolePermission, OrgRolePermission


def _as_set(rows: Iterable[str]) -> set[str]:
    return {r for r in rows if r}


def get_org_permissions(session: Session, user: User) -> set[str]:
    if user.is_superuser:
        return {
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
        }
    if not user.org_role_id:
        return set()
    rows = session.exec(
        select(OrgRolePermission.permission).where(
            OrgRolePermission.role_id == user.org_role_id
        )
    ).all()
    return _as_set(rows)


def get_dept_permissions(
    session: Session, user: User, department_id: uuid.UUID
) -> set[str]:
    membership = session.exec(
        select(DepartmentMember).where(
            DepartmentMember.user_id == user.id,
            DepartmentMember.department_id == department_id,
        )
    ).first()
    if not membership or not membership.dept_role_id:
        return set()
    rows = session.exec(
        select(DeptRolePermission.permission).where(
            DeptRolePermission.role_id == membership.dept_role_id
        )
    ).all()
    return _as_set(rows)


def has_org_permission(session: Session, user: User, permission: str) -> bool:
    return permission in get_org_permissions(session, user)


def has_dept_permission(
    session: Session, user: User, department_id: uuid.UUID, permission: str
) -> bool:
    if has_org_permission(session, user, "departments.manage"):
        return True
    return permission in get_dept_permissions(session, user, department_id)


def require_org_permission(session: Session, user: User, permission: str) -> None:
    if not has_org_permission(session, user, permission):
        raise HTTPException(status_code=403, detail=f"Missing permission: {permission}")


def require_dept_permission(
    session: Session, user: User, department_id: uuid.UUID, permission: str
) -> None:
    if not has_dept_permission(session, user, department_id, permission):
        raise HTTPException(status_code=403, detail=f"Missing permission: {permission}")


def get_user_department_ids(session: Session, user: User) -> list[uuid.UUID]:
    rows = session.exec(
        select(DepartmentMember.department_id).where(DepartmentMember.user_id == user.id)
    ).all()
    return list(rows)


def can_access_department(session: Session, user: User, department_id: uuid.UUID) -> bool:
    if has_org_permission(session, user, "projects.view_all"):
        return True
    return department_id in get_user_department_ids(session, user)


def can_read_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    pd = session.get(ProjectDepartment, pd_id)
    if not pd or not pd.department_id:
        return False
    if has_org_permission(session, user, "projects.view_all"):
        return True
    return has_dept_permission(session, user, pd.department_id, "tasks.read")


def can_write_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    pd = session.get(ProjectDepartment, pd_id)
    if not pd or not pd.department_id:
        return False
    if has_org_permission(session, user, "projects.manage"):
        return True
    return has_dept_permission(session, user, pd.department_id, "tasks.write")


def policy_enabled(org_settings: dict, key: str) -> bool:
    policies = (org_settings or {}).get("policies", {})
    value = policies.get(key)
    return bool(value) if value is not None else False


def can_reassign_task(
    session: Session,
    user: User,
    org_settings: dict,
    project_department_id: uuid.UUID,
) -> bool:
    if has_org_permission(session, user, "users.manage"):
        return True
    if not policy_enabled(org_settings, "members_may_reassign"):
        return False
    pd = session.get(ProjectDepartment, project_department_id)
    if not pd or not pd.department_id:
        return False
    return has_dept_permission(session, user, pd.department_id, "tasks.reassign")
