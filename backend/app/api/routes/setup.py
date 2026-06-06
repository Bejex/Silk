from typing import Any

from fastapi import APIRouter, HTTPException

from app.api.deps import CurrentUser, SessionDep
from app.core.security import get_password_hash
from app.models import (
    Department,
    DepartmentMember,
    InviteUserPayload,
    Message,
    Organization,
    SetupPayload,
    User,
)
from app.models.enums import UserStatus
from app.services import authorization as authz
from app.services.permissions import require_org
from app.services.role_seeding import seed_all_roles
from app.services.roles import resolve_dept_role_id, resolve_org_role_id

router = APIRouter(prefix="/setup", tags=["setup"])


@router.post("/", response_model=Message)
def run_setup(
    session: SessionDep, current_user: CurrentUser, body: SetupPayload
) -> Any:
    authz.require_org_permission(session, current_user, "organization.settings")
    org_id = require_org(current_user)
    seed_all_roles(session, org_id)

    owner_role_id = resolve_dept_role_id(session, org_id, None, "owner")

    for d in body.departments:
        dept = Department(
            org_id=org_id,
            name=d.name,
            icon=d.icon,
            color=d.color,
        )
        session.add(dept)
        session.flush()
        session.add(
            DepartmentMember(
                org_id=org_id,
                department_id=dept.id,
                user_id=current_user.id,
                dept_role_id=owner_role_id,
            )
        )

    for invite in body.invites:
        _invite_user(session, org_id, invite)

    org = session.get(Organization, org_id)
    if org:
        org.setup_complete = True
        session.add(org)

    session.commit()
    return Message(message="Setup completed")


def _invite_user(session: SessionDep, org_id: Any, invite: InviteUserPayload) -> User:
    from sqlmodel import select

    email = invite.email.lower()
    org_role_id = resolve_org_role_id(
        session,
        org_id,
        invite.org_role_id,
        invite.org_role.value if invite.org_role else None,
    )
    member_dept_role_id = resolve_dept_role_id(session, org_id, None, "member")

    existing = session.exec(select(User).where(User.email == email)).first()
    if existing:
        existing.org_role_id = org_role_id
        existing.org_id = org_id
        existing.user_status = UserStatus.invited
        existing.is_active = False
        session.add(existing)
        user = existing
    else:
        user = User(
            email=email,
            org_id=org_id,
            org_role_id=org_role_id,
            user_status=UserStatus.invited,
            hashed_password=get_password_hash("changeme-invited"),
            is_active=False,
        )
        session.add(user)
        session.flush()

    for dept_id in invite.dept_ids:
        existing_member = session.exec(
            select(DepartmentMember).where(
                DepartmentMember.department_id == dept_id,
                DepartmentMember.user_id == user.id,
            )
        ).first()
        if existing_member:
            existing_member.dept_role_id = member_dept_role_id
            session.add(existing_member)
        else:
            session.add(
                DepartmentMember(
                    org_id=org_id,
                    department_id=dept_id,
                    user_id=user.id,
                    dept_role_id=member_dept_role_id,
                )
            )
    return user
