import uuid

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models import DepartmentMember, ProjectDepartment, User
from app.models.enums import DeptRole, OrgRole


def is_admin_or_shareholder(user: User) -> bool:
    return user.org_role in (OrgRole.admin, OrgRole.shareholder) or user.is_superuser


def is_admin(user: User) -> bool:
    return user.org_role == OrgRole.admin or user.is_superuser


def get_dept_membership(
    session: Session, user_id: uuid.UUID, department_id: uuid.UUID
) -> DepartmentMember | None:
    return session.exec(
        select(DepartmentMember).where(
            DepartmentMember.user_id == user_id,
            DepartmentMember.department_id == department_id,
        )
    ).first()


def is_dept_member(session: Session, user: User, department_id: uuid.UUID) -> bool:
    return get_dept_membership(session, user.id, department_id) is not None


def is_dept_boss(session: Session, user: User, department_id: uuid.UUID) -> bool:
    m = get_dept_membership(session, user.id, department_id)
    return m is not None and m.dept_role in (DeptRole.owner, DeptRole.pm)


def can_read_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    if is_admin_or_shareholder(user):
        return True
    pd = session.get(ProjectDepartment, pd_id)
    if not pd or not pd.department_id:
        return is_admin_or_shareholder(user)
    return is_dept_member(session, user, pd.department_id)


def can_write_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    if is_admin(user):
        return True
    pd = session.get(ProjectDepartment, pd_id)
    if not pd or not pd.department_id:
        return False
    return is_dept_member(session, user, pd.department_id)


def require_org(user: User) -> uuid.UUID:
    if not user.org_id:
        raise HTTPException(status_code=400, detail="User has no organization")
    return user.org_id


def policy_enabled(org_settings: dict, key: str) -> bool:
    policies = org_settings.get("policies", {})
    if key == "gate_required":
        return True
    return policies.get(key, True)


def can_reassign_task(session: Session, user: User, org_settings: dict) -> bool:
    if is_admin_or_shareholder(user):
        return True
    if not policy_enabled(org_settings, "members_may_reassign"):
        return False
    return True
