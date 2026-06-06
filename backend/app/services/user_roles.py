from sqlmodel import Session

from app.models import DepartmentMember, User, UserMembershipPublic, UserPublic
from sqlmodel import select

from app.models.roles import DeptRoleDef, DeptRolePermission, OrgRoleDef


def _legacy_org_slug(role: OrgRoleDef | None) -> str:
    if role and role.slug:
        if role.slug == "viewer":
            return "shareholder"
        return role.slug
    return "member"


def _legacy_dept_slug(role: DeptRoleDef | None) -> str:
    if role and role.slug:
        return role.slug
    return "member"


def user_to_public(session: Session, user: User) -> UserPublic:
    role = session.get(OrgRoleDef, user.org_role_id) if user.org_role_id else None
    return UserPublic(
        id=user.id,
        email=user.email,
        is_active=user.is_active,
        is_superuser=user.is_superuser,
        full_name=user.full_name,
        org_id=user.org_id,
        org_role_id=user.org_role_id,
        org_role=_legacy_org_slug(role),
        org_role_name=role.name if role else None,
        user_status=user.user_status,
        avatar_color=user.avatar_color,
        avatar_url=user.avatar_url,
        created_at=user.created_at,
    )


def membership_to_public(
    session: Session, membership: DepartmentMember
) -> UserMembershipPublic:
    role = session.get(DeptRoleDef, membership.dept_role_id) if membership.dept_role_id else None
    perms: list[str] = []
    if membership.dept_role_id:
        perms = sorted(
            session.exec(
                select(DeptRolePermission.permission).where(
                    DeptRolePermission.role_id == membership.dept_role_id
                )
            ).all()
        )
    return UserMembershipPublic(
        department_id=membership.department_id,
        dept_role_id=membership.dept_role_id,
        dept_role=_legacy_dept_slug(role),
        dept_role_name=role.name if role else None,
        dept_permissions=perms,
    )


def member_to_public(session: Session, membership: DepartmentMember) -> dict:
    role = session.get(DeptRoleDef, membership.dept_role_id) if membership.dept_role_id else None
    user = session.get(User, membership.user_id)
    return {
        "id": membership.id,
        "department_id": membership.department_id,
        "user_id": membership.user_id,
        "profile_id": membership.user_id,
        "dept_role_id": membership.dept_role_id,
        "dept_role": _legacy_dept_slug(role),
        "dept_role_name": role.name if role else None,
        "user": user_to_public(session, user) if user else None,
        "profile": user_to_public(session, user) if user else None,
    }
