import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Department,
    Handoff,
    HandoffCreate,
    HandoffMessage,
    HandoffMessagePublic,
    HandoffPublic,
    HandoffResolve,
    HandoffsPublic,
    Project,
)
from app.services import authorization as authz
from app.services.handoffs import create_handoff, resolve_handoff
from app.services.permissions import require_org

router = APIRouter(prefix="/handoffs", tags=["handoffs"])


def _handoff_public(session: SessionDep, h: Handoff) -> HandoffPublic:
    depts = {
        d.id: d
        for d in session.exec(select(Department).where(Department.org_id == h.org_id)).all()
    }
    project = session.get(Project, h.project_id) if h.project_id else None
    messages = session.exec(
        select(HandoffMessage)
        .where(HandoffMessage.handoff_id == h.id)
        .order_by(HandoffMessage.created_at)
    ).all()
    from_dept = depts.get(h.from_department_id)
    to_dept = depts.get(h.to_department_id)
    return HandoffPublic(
        id=h.id,
        org_id=h.org_id,
        project_id=h.project_id,
        from_department_id=h.from_department_id,
        to_department_id=h.to_department_id,
        source_task_id=h.source_task_id,
        target_task_id=h.target_task_id,
        kind=h.kind,
        status=h.status,
        title=h.title,
        note=h.note,
        created_by_id=h.created_by_id,
        resolved_by_id=h.resolved_by_id,
        created_at=h.created_at,
        resolved_at=h.resolved_at,
        from_dept={
            "id": str(from_dept.id),
            "name": from_dept.name,
            "color": from_dept.color,
            "icon": from_dept.icon,
        }
        if from_dept
        else None,
        to_dept={
            "id": str(to_dept.id),
            "name": to_dept.name,
            "color": to_dept.color,
            "icon": to_dept.icon,
        }
        if to_dept
        else None,
        project={
            "id": str(project.id),
            "key": project.key,
            "name": project.name,
        }
        if project
        else None,
        messages=[HandoffMessagePublic.model_validate(m) for m in messages],
    )


def _visible_handoffs(session: SessionDep, current_user, org_id: uuid.UUID) -> list[Handoff]:
    handoffs = session.exec(
        select(Handoff)
        .where(Handoff.org_id == org_id)
        .order_by(Handoff.created_at.desc())  # type: ignore
    ).all()
    if authz.has_org_permission(session, current_user, "handoffs.view_all"):
        return list(handoffs)
    dept_ids = authz.get_user_department_ids(session, current_user)
    return [
        h
        for h in handoffs
        if h.from_department_id in dept_ids or h.to_department_id in dept_ids
    ]


@router.get("/", response_model=HandoffsPublic)
def list_handoffs(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    handoffs = _visible_handoffs(session, current_user, org_id)
    data = [_handoff_public(session, h) for h in handoffs]
    return HandoffsPublic(data=data, count=len(data))


@router.post("/", response_model=HandoffPublic)
def create_new_handoff(
    session: SessionDep, current_user: CurrentUser, body: HandoffCreate
) -> Any:
    org_id = require_org(current_user)
    authz.require_dept_permission(
        session, current_user, body.from_department_id, "handoffs.create"
    )

    handoff = Handoff(
        org_id=org_id,
        from_department_id=body.from_department_id,
        to_department_id=body.to_department_id,
        kind=body.kind,
        title=body.title,
        note=body.note,
        target_task_id=body.target_task_id,
        project_id=body.project_id,
        created_by_id=current_user.id,
    )
    try:
        result = create_handoff(session, current_user, handoff)
        session.commit()
        session.refresh(result)
        return _handoff_public(session, result)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=str(e)) from e


@router.post("/{handoff_id}/resolve", response_model=HandoffPublic)
def resolve_handoff_endpoint(
    session: SessionDep,
    current_user: CurrentUser,
    handoff_id: uuid.UUID,
    body: HandoffResolve,
) -> Any:
    try:
        result = resolve_handoff(
            session, current_user, handoff_id, body.decision, body.note
        )
        session.commit()
        session.refresh(result)
        return _handoff_public(session, result)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
