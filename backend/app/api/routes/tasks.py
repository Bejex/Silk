import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Activity,
    ActivityPublic,
    ChecklistItem,
    ChecklistItemCreate,
    ChecklistItemPublic,
    ChecklistItemUpdate,
    Comment,
    CommentCreate,
    CommentPublic,
    Message,
    Organization,
    Task,
    TaskCreate,
    TaskDetail,
    TaskPublic,
    TasksPublic,
    TaskUpdate,
    User,
    UserPublic,
)
from app.services.activity import log_task_created, log_task_updated
from app.services.notifications import notify_user
from app.models.enums import ActivityScope, NotificationType
from app.services import authorization as authz
from app.services.permissions import (
    can_read_workstream,
    can_write_workstream,
    require_org,
)
from app.services.projects import next_task_key

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("/workstream/{pd_id}", response_model=TasksPublic)
def list_workstream_tasks(
    session: SessionDep, current_user: CurrentUser, pd_id: uuid.UUID
) -> Any:
    if not can_read_workstream(session, current_user, pd_id):
        raise HTTPException(status_code=403, detail="No access to workstream")
    tasks = session.exec(
        select(Task)
        .where(Task.project_department_id == pd_id)
        .order_by(Task.position)
    ).all()
    data = [TaskPublic.model_validate(t) for t in tasks]
    return TasksPublic(data=data, count=len(data))


@router.get("/by-key/{key}", response_model=TaskDetail)
def get_task_by_key(
    session: SessionDep, current_user: CurrentUser, key: str
) -> Any:
    org_id = require_org(current_user)
    task = session.exec(
        select(Task).where(Task.org_id == org_id, Task.key == key.upper())
    ).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not can_read_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")

    checklist = session.exec(
        select(ChecklistItem)
        .where(ChecklistItem.task_id == task.id)
        .order_by(ChecklistItem.position)
    ).all()
    comments = session.exec(
        select(Comment).where(Comment.task_id == task.id).order_by(Comment.created_at)
    ).all()
    activity = session.exec(
        select(Activity)
        .where(Activity.scope == "task", Activity.scope_id == task.id)
        .order_by(Activity.created_at.desc())  # type: ignore
    ).all()
    users = session.exec(select(User).where(User.org_id == org_id)).all()

    return TaskDetail(
        task=TaskPublic.model_validate(task),
        checklist=[ChecklistItemPublic.model_validate(c) for c in checklist],
        comments=[CommentPublic.model_validate(c) for c in comments],
        activity=[ActivityPublic.model_validate(a) for a in activity],
        users=[UserPublic.model_validate(u) for u in users],
    )


@router.post("/", response_model=TaskPublic)
def create_task(
    session: SessionDep, current_user: CurrentUser, body: TaskCreate
) -> Any:
    if not can_write_workstream(session, current_user, body.project_department_id):
        raise HTTPException(status_code=403, detail="No access")
    org_id = require_org(current_user)
    key = next_task_key(session, body.project_id)
    task = Task(
        org_id=org_id,
        project_id=body.project_id,
        project_department_id=body.project_department_id,
        key=key,
        title=body.title,
        status=body.status,
        assignee_id=body.assignee_id,
        reporter_id=current_user.id,
        priority=body.priority,
        due_date=body.due_date,
        description=body.description,
        labels=body.labels,
    )
    session.add(task)
    session.flush()
    log_task_created(session, task, current_user.id)
    if task.assignee_id:
        notify_user(
            session,
            org_id=org_id,
            user_id=task.assignee_id,
            actor_id=current_user.id,
            notif_type=NotificationType.assigned,
            body=f"Assigned: {task.title} ({task.key})",
            scope=ActivityScope.task,
            scope_id=task.id,
        )
    session.commit()
    session.refresh(task)
    return TaskPublic.model_validate(task)


@router.patch("/{task_id}", response_model=TaskPublic)
def update_task(
    session: SessionDep,
    current_user: CurrentUser,
    task_id: uuid.UUID,
    body: TaskUpdate,
) -> Any:
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not can_write_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")

    org = session.get(Organization, task.org_id)
    org_settings = org.settings if org else {}
    if body.assignee_id is not None and body.assignee_id != task.assignee_id:
        if not authz.can_reassign_task(
            session, current_user, org_settings, task.project_department_id
        ):
            raise HTTPException(status_code=403, detail="Reassign not allowed")

    old_assignee = task.assignee_id
    old_status = task.status
    task.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(task)
    session.flush()
    log_task_updated(session, task, current_user.id, old_assignee, old_status)
    if body.assignee_id is not None and body.assignee_id != old_assignee and body.assignee_id:
        notify_user(
            session,
            org_id=task.org_id,
            user_id=body.assignee_id,
            actor_id=current_user.id,
            notif_type=NotificationType.reassigned
            if old_assignee
            else NotificationType.assigned,
            body=f"{'Reassigned' if old_assignee else 'Assigned'}: {task.title}",
            scope=ActivityScope.task,
            scope_id=task.id,
        )
    session.commit()
    session.refresh(task)
    return TaskPublic.model_validate(task)


@router.post("/{task_id}/checklist", response_model=ChecklistItemPublic)
def add_checklist_item(
    session: SessionDep,
    current_user: CurrentUser,
    task_id: uuid.UUID,
    body: ChecklistItemCreate,
) -> Any:
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not can_write_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")
    item = ChecklistItem(
        org_id=task.org_id, task_id=task_id, body=body.body, position=body.position
    )
    session.add(item)
    session.commit()
    session.refresh(item)
    return ChecklistItemPublic.model_validate(item)


@router.patch("/checklist/{item_id}", response_model=ChecklistItemPublic)
def update_checklist_item(
    session: SessionDep,
    current_user: CurrentUser,
    item_id: uuid.UUID,
    body: ChecklistItemUpdate,
) -> Any:
    item = session.get(ChecklistItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    task = session.get(Task, item.task_id)
    if not task or not can_write_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")
    item.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(item)
    session.commit()
    session.refresh(item)
    return ChecklistItemPublic.model_validate(item)


@router.delete("/checklist/{item_id}", response_model=Message)
def delete_checklist_item(
    session: SessionDep,
    current_user: CurrentUser,
    item_id: uuid.UUID,
) -> Any:
    item = session.get(ChecklistItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    task = session.get(Task, item.task_id)
    if not task or not can_write_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")
    session.delete(item)
    session.commit()
    return Message(message="Checklist item deleted")


@router.post("/{task_id}/comments", response_model=CommentPublic)
def add_comment(
    session: SessionDep,
    current_user: CurrentUser,
    task_id: uuid.UUID,
    body: CommentCreate,
) -> Any:
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not can_read_workstream(session, current_user, task.project_department_id):
        raise HTTPException(status_code=403, detail="No access")
    comment = Comment(
        org_id=task.org_id,
        task_id=task_id,
        author_id=current_user.id,
        body=body.body,
    )
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return CommentPublic.model_validate(comment)


@router.get("/composer/list")
def composer_tasks(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    from app.models import Project

    tasks = session.exec(
        select(Task).where(Task.org_id == org_id).order_by(Task.key)
    ).all()
    projects = {
        p.id: p.name
        for p in session.exec(select(Project).where(Project.org_id == org_id)).all()
    }
    return [
        {
            "id": str(t.id),
            "key": t.key,
            "title": t.title,
            "project_id": str(t.project_id),
            "project": projects.get(t.project_id, ""),
        }
        for t in tasks
    ]
