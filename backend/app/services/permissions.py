"""Backward-compatible permission helpers delegating to authorization.py."""

import uuid

from sqlmodel import Session

from app.models import User
from app.services import authorization as authz


def is_admin_or_shareholder(user: User) -> bool:
    # Legacy name: org-wide read/oversight roles.
    return user.is_superuser or user.org_role_id is not None


def is_admin(user: User) -> bool:
    return user.is_superuser


def is_admin_or_shareholder_session(session: Session, user: User) -> bool:
    return (
        user.is_superuser
        or (
            authz.has_org_permission(session, user, "projects.view_all")
            and authz.has_org_permission(session, user, "portfolio.view")
        )
    )


def is_admin_session(session: Session, user: User) -> bool:
    return user.is_superuser or authz.has_org_permission(
        session, user, "departments.manage"
    )


def get_dept_membership(session: Session, user_id: uuid.UUID, department_id: uuid.UUID):
    from sqlmodel import select

    from app.models import DepartmentMember

    return session.exec(
        select(DepartmentMember).where(
            DepartmentMember.user_id == user_id,
            DepartmentMember.department_id == department_id,
        )
    ).first()


def is_dept_member(session: Session, user: User, department_id: uuid.UUID) -> bool:
    return get_dept_membership(session, user.id, department_id) is not None


def is_dept_boss(session: Session, user: User, department_id: uuid.UUID) -> bool:
    return authz.has_dept_permission(session, user, department_id, "dept.manage")


def can_read_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    return authz.can_read_workstream(session, user, pd_id)


def can_write_workstream(session: Session, user: User, pd_id: uuid.UUID) -> bool:
    return authz.can_write_workstream(session, user, pd_id)


def require_org(user: User) -> uuid.UUID:
    from fastapi import HTTPException

    if not user.org_id:
        raise HTTPException(status_code=400, detail="User has no organization")
    return user.org_id


def policy_enabled(org_settings: dict, key: str) -> bool:
    return authz.policy_enabled(org_settings, key)


def can_reassign_task(session: Session, user: User, org_settings: dict) -> bool:
    # Legacy signature without pd_id — allow if user has tasks.reassign in any dept
    # or org-level users.manage. Call sites should migrate to authorization.can_reassign_task.
    if authz.has_org_permission(session, user, "users.manage"):
        return True
    if not policy_enabled(org_settings, "members_may_reassign"):
        return False
    from sqlmodel import select

    from app.models import DepartmentMember

    memberships = session.exec(
        select(DepartmentMember).where(DepartmentMember.user_id == user.id)
    ).all()
    for m in memberships:
        if authz.has_dept_permission(session, user, m.department_id, "tasks.reassign"):
            return True
    return False
