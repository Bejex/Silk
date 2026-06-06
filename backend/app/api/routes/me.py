from typing import Any

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import DepartmentMember, MePublic, UserMembershipPublic, UserPublic

router = APIRouter(prefix="/me", tags=["me"])


@router.get("/", response_model=MePublic)
def read_me(session: SessionDep, current_user: CurrentUser) -> Any:
    memberships = session.exec(
        select(DepartmentMember).where(DepartmentMember.user_id == current_user.id)
    ).all()
    return MePublic(
        user=UserPublic.model_validate(current_user),
        memberships=[
            UserMembershipPublic(
                department_id=m.department_id, dept_role=m.dept_role
            )
            for m in memberships
        ],
    )
