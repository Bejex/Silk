from typing import Any

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import DepartmentMember, MePublic, UserMembershipPublic
from app.services import authorization as authz
from app.services.user_roles import membership_to_public, user_to_public

router = APIRouter(prefix="/me", tags=["me"])


@router.get("/", response_model=MePublic)
def read_me(session: SessionDep, current_user: CurrentUser) -> Any:
    memberships = session.exec(
        select(DepartmentMember).where(DepartmentMember.user_id == current_user.id)
    ).all()
    org_permissions = sorted(authz.get_org_permissions(session, current_user))
    return MePublic(
        user=user_to_public(session, current_user),
        org_permissions=org_permissions,
        memberships=[
            UserMembershipPublic.model_validate(membership_to_public(session, m))
            for m in memberships
        ],
    )
