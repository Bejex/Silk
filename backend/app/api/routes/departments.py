import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import func, select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Department,
    DepartmentCreate,
    DepartmentMember,
    DepartmentMemberCreate,
    DepartmentMemberPublic,
    DepartmentPublic,
    DepartmentsPublic,
    DepartmentUpdate,
    Message,
    Task,
    User,
    UserPublic,
)
from app.models.enums import TaskStatus
from app.services.permissions import is_admin, is_dept_boss, require_org

router = APIRouter(prefix="/departments", tags=["departments"])


def _dept_to_public(
    session: SessionDep, dept: Department
) -> DepartmentPublic:
    members = session.exec(
        select(DepartmentMember).where(DepartmentMember.department_id == dept.id)
    ).all()
    member_list: list[DepartmentMemberPublic] = []
    for m in members:
        user = session.get(User, m.user_id)
        member_list.append(
            DepartmentMemberPublic(
                id=m.id,
                department_id=m.department_id,
                user_id=m.user_id,
                dept_role=m.dept_role,
                user=UserPublic.model_validate(user) if user else None,
            )
        )
    return DepartmentPublic(
        id=dept.id,
        org_id=dept.org_id,
        name=dept.name,
        description=dept.description,
        icon=dept.icon,
        color=dept.color,
        members=member_list,
        member_count=len(member_list),
    )


@router.get("/", response_model=DepartmentsPublic)
def list_departments(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    depts = session.exec(
        select(Department).where(Department.org_id == org_id).order_by(Department.name)
    ).all()
    data = [_dept_to_public(session, d) for d in depts]
    return DepartmentsPublic(data=data, count=len(data))


@router.post("/", response_model=DepartmentPublic)
def create_department(
    session: SessionDep, current_user: CurrentUser, body: DepartmentCreate
) -> Any:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
    org_id = require_org(current_user)
    dept = Department(org_id=org_id, **body.model_dump())
    session.add(dept)
    session.commit()
    session.refresh(dept)
    return _dept_to_public(session, dept)


@router.get("/{dept_id}", response_model=DepartmentPublic)
def get_department(
    session: SessionDep, current_user: CurrentUser, dept_id: uuid.UUID
) -> Any:
    org_id = require_org(current_user)
    dept = session.get(Department, dept_id)
    if not dept or dept.org_id != org_id:
        raise HTTPException(status_code=404, detail="Department not found")
    return _dept_to_public(session, dept)


@router.patch("/{dept_id}", response_model=DepartmentPublic)
def update_department(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    body: DepartmentUpdate,
) -> Any:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
    dept = session.get(Department, dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    dept.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(dept)
    session.commit()
    session.refresh(dept)
    return _dept_to_public(session, dept)


@router.post("/{dept_id}/members", response_model=DepartmentMemberPublic)
def add_member(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    body: DepartmentMemberCreate,
) -> Any:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
    org_id = require_org(current_user)
    dept = session.get(Department, dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    member = DepartmentMember(
        org_id=org_id,
        department_id=dept_id,
        user_id=body.user_id,
        dept_role=body.dept_role,
    )
    session.add(member)
    session.commit()
    session.refresh(member)
    user = session.get(User, member.user_id)
    return DepartmentMemberPublic(
        id=member.id,
        department_id=member.department_id,
        user_id=member.user_id,
        dept_role=member.dept_role,
        user=UserPublic.model_validate(user) if user else None,
    )


@router.delete("/{dept_id}/members/{member_id}")
def remove_member(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    member_id: uuid.UUID,
) -> Message:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin only")
    member = session.get(DepartmentMember, member_id)
    if not member or member.department_id != dept_id:
        raise HTTPException(status_code=404, detail="Member not found")
    session.delete(member)
    session.commit()
    return Message(message="Member removed")


@router.get("/{dept_id}/tasks")
def department_tasks(
    session: SessionDep, current_user: CurrentUser, dept_id: uuid.UUID
) -> Any:
    org_id = require_org(current_user)
    from app.models import ProjectDepartment

    pds = session.exec(
        select(ProjectDepartment).where(
            ProjectDepartment.department_id == dept_id,
            ProjectDepartment.is_milestone.is_(False),  # type: ignore
        )
    ).all()
    pd_rows = [
        {"id": pd.id, "project_id": pd.project_id, "status": pd.status.value}
        for pd in pds
    ]
    pd_ids = [pd.id for pd in pds]
    if not pd_ids:
        return {"tasks": [], "pds": pd_rows}
    tasks = session.exec(
        select(Task)
        .where(Task.project_department_id.in_(pd_ids))  # type: ignore
        .order_by(Task.created_at.desc())  # type: ignore
    ).all()
    return {
        "tasks": [Task.model_validate(t).model_dump() for t in tasks],
        "pds": pd_rows,
    }


@router.get("/{dept_id}/manage")
def department_manage(
    session: SessionDep, current_user: CurrentUser, dept_id: uuid.UUID
) -> Any:
    if not is_dept_boss(session, current_user, dept_id):
        raise HTTPException(status_code=403, detail="Department boss only")
    org_id = require_org(current_user)
    dept = session.get(Department, dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    members = session.exec(
        select(DepartmentMember).where(DepartmentMember.department_id == dept_id)
    ).all()
    member_ids = [m.user_id for m in members]

    from app.models import ProjectDepartment

    pds = session.exec(
        select(ProjectDepartment).where(ProjectDepartment.department_id == dept_id)
    ).all()
    pd_ids = [pd.id for pd in pds]

    tasks: list[Task] = []
    if pd_ids:
        tasks = list(
            session.exec(
                select(Task).where(Task.project_department_id.in_(pd_ids))  # type: ignore
            ).all()
        )

    open_count = sum(1 for t in tasks if t.status != TaskStatus.done)
    users = {
        u.id: u
        for u in session.exec(select(User).where(User.org_id == org_id)).all()
    }

    return {
        "department": _dept_to_public(session, dept),
        "stats": {
            "members": len(members),
            "open_tasks": open_count,
            "total_tasks": len(tasks),
        },
        "tasks": [
            {
                **Task.model_validate(t).model_dump(),
                "assignee": UserPublic.model_validate(users[t.assignee_id])
                if t.assignee_id and t.assignee_id in users
                else None,
            }
            for t in tasks
        ],
        "member_ids": member_ids,
    }
