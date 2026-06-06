from typing import Any

from fastapi import APIRouter, HTTPException

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Department,
    DepartmentMember,
    InviteUserPayload,
    Message,
    Organization,
    SetupPayload,
    User,
)
from app.core.security import get_password_hash
from app.models.enums import DeptRole, OrgRole, UserStatus
from app.services.permissions import is_admin, require_org

router = APIRouter(prefix="/setup", tags=["setup"])


@router.post("/", response_model=Message)
def run_setup(
    session: SessionDep, current_user: CurrentUser, body: SetupPayload
) -> Any:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
    org_id = require_org(current_user)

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
                dept_role=DeptRole.owner,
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
    existing = session.exec(select(User).where(User.email == email)).first()
    if existing:
        existing.org_role = invite.org_role
        existing.org_id = org_id
        existing.user_status = UserStatus.invited
        session.add(existing)
        user = existing
    else:
        user = User(
            email=email,
            org_id=org_id,
            org_role=invite.org_role,
            user_status=UserStatus.invited,
            hashed_password=get_password_hash("changeme-invited"),
            is_active=False,
        )
        session.add(user)
        session.flush()

    for dept_id in invite.dept_ids:
        session.add(
            DepartmentMember(
                org_id=org_id,
                department_id=dept_id,
                user_id=user.id,
                dept_role=DeptRole.member,
            )
        )
    return user
