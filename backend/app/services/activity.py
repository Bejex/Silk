import uuid
from typing import Any

from sqlmodel import Session

from app.models import Activity, Task
from app.models.enums import ActivityScope, TaskStatus


def log_activity(
    session: Session,
    *,
    org_id: uuid.UUID,
    scope: ActivityScope,
    scope_id: uuid.UUID,
    actor_id: uuid.UUID | None,
    type_: str,
    payload: dict[str, Any] | None = None,
) -> None:
    session.add(
        Activity(
            org_id=org_id,
            scope=scope,
            scope_id=scope_id,
            actor_id=actor_id,
            type=type_,
            payload=payload or {},
        )
    )


def log_task_created(
    session: Session, task: Task, actor_id: uuid.UUID | None
) -> None:
    log_activity(
        session,
        org_id=task.org_id,
        scope=ActivityScope.task,
        scope_id=task.id,
        actor_id=actor_id or task.reporter_id,
        type_="created",
        payload={"title": task.title},
    )
    if task.assignee_id:
        log_activity(
            session,
            org_id=task.org_id,
            scope=ActivityScope.task,
            scope_id=task.id,
            actor_id=actor_id,
            type_="assigned",
            payload={"to": str(task.assignee_id)},
        )


def log_task_updated(
    session: Session,
    task: Task,
    actor_id: uuid.UUID | None,
    old_assignee: uuid.UUID | None,
    old_status: TaskStatus,
) -> None:
    if task.assignee_id != old_assignee:
        log_activity(
            session,
            org_id=task.org_id,
            scope=ActivityScope.task,
            scope_id=task.id,
            actor_id=actor_id,
            type_="reassigned",
            payload={
                "from": str(old_assignee) if old_assignee else None,
                "to": str(task.assignee_id) if task.assignee_id else None,
            },
        )
    if task.status != old_status:
        log_activity(
            session,
            org_id=task.org_id,
            scope=ActivityScope.task,
            scope_id=task.id,
            actor_id=actor_id,
            type_="status_changed",
            payload={"from": old_status.value, "to": task.status.value},
        )
