import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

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
    DeptMemberRoleUpdate,
    Message,
    Task,
    User,
    UserPublic,
)
from app.models.enums import TaskStatus
from app.services import authorization as authz
from app.services.permissions import require_org
from app.services.roles import resolve_dept_role_id
from app.services.user_roles import member_to_public

router = APIRouter(prefix="/departments", tags=["departments"])


def _dept_to_public(
    session: SessionDep, dept: Department
) -> DepartmentPublic:
    members = session.exec(
        select(DepartmentMember).where(DepartmentMember.department_id == dept.id)
    ).all()
    member_list = [
        DepartmentMemberPublic.model_validate(member_to_public(session, m))
        for m in members
    ]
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
    if authz.has_org_permission(session, current_user, "projects.view_all"):
        depts = session.exec(
            select(Department).where(Department.org_id == org_id).order_by(Department.name)
        ).all()
    else:
        dept_ids = authz.get_user_department_ids(session, current_user)
        if not dept_ids:
            depts = []
        else:
            depts = session.exec(
                select(Department)
                .where(Department.org_id == org_id, Department.id.in_(dept_ids))  # type: ignore
                .order_by(Department.name)
            ).all()
    data = [_dept_to_public(session, d) for d in depts]
    return DepartmentsPublic(data=data, count=len(data))


@router.post("/", response_model=DepartmentPublic)
def create_department(
    session: SessionDep, current_user: CurrentUser, body: DepartmentCreate
) -> Any:
    authz.require_org_permission(session, current_user, "departments.manage")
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
    if not authz.can_access_department(session, current_user, dept_id):
        raise HTTPException(status_code=403, detail="No access")
    return _dept_to_public(session, dept)


@router.patch("/{dept_id}", response_model=DepartmentPublic)
def update_department(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    body: DepartmentUpdate,
) -> Any:
    authz.require_org_permission(session, current_user, "departments.manage")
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
    authz.require_org_permission(session, current_user, "departments.manage")
    org_id = require_org(current_user)
    dept = session.get(Department, dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    dept_role_id = resolve_dept_role_id(
        session, org_id, body.dept_role_id, body.dept_role
    )
    member = DepartmentMember(
        org_id=org_id,
        department_id=dept_id,
        user_id=body.user_id,
        dept_role_id=dept_role_id,
    )
    session.add(member)
    session.commit()
    session.refresh(member)
    return DepartmentMemberPublic.model_validate(member_to_public(session, member))


@router.patch("/{dept_id}/members/{member_id}", response_model=DepartmentMemberPublic)
def update_member_role(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    member_id: uuid.UUID,
    body: DeptMemberRoleUpdate,
) -> Any:
    authz.require_org_permission(session, current_user, "departments.manage")
    org_id = require_org(current_user)
    member = session.get(DepartmentMember, member_id)
    if not member or member.department_id != dept_id:
        raise HTTPException(status_code=404, detail="Member not found")
    role = resolve_dept_role_id(session, org_id, body.dept_role_id, None)
    member.dept_role_id = role
    session.add(member)
    session.commit()
    session.refresh(member)
    return DepartmentMemberPublic.model_validate(member_to_public(session, member))


@router.delete("/{dept_id}/members/{member_id}")
def remove_member(
    session: SessionDep,
    current_user: CurrentUser,
    dept_id: uuid.UUID,
    member_id: uuid.UUID,
) -> Message:
    authz.require_org_permission(session, current_user, "departments.manage")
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
    if not authz.can_access_department(session, current_user, dept_id):
        raise HTTPException(status_code=403, detail="No access")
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
    authz.require_dept_permission(session, current_user, dept_id, "dept.manage")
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
