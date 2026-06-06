import uuid
from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models import Handoff, HandoffMessage, ProjectDepartment, Task, User
from app.models.enums import HandoffKind, HandoffStatus
from app.services.activity import log_activity
from app.services.notifications import notify_dept_bosses
from app.models.enums import ActivityScope, NotificationType


def resolve_handoff(
    session: Session,
    user: User,
    handoff_id: uuid.UUID,
    decision: str,
    note: str | None = None,
) -> Handoff:
    from app.services import authorization as authz

    handoff = session.get(Handoff, handoff_id)
    if not handoff:
        raise ValueError("Hand-off not found")
    if not authz.has_dept_permission(
        session, user, handoff.to_department_id, "handoffs.resolve"
    ):
        raise PermissionError("only target department boss can resolve")

    status_map = {
        "approve": HandoffStatus.approved,
        "reject": HandoffStatus.rejected,
        "changes": HandoffStatus.changes_requested,
    }
    new_status = status_map.get(decision)
    if not new_status:
        raise ValueError(f"invalid decision: {decision}")

    handoff.status = new_status
    handoff.resolved_by_id = user.id
    handoff.resolved_at = datetime.now(timezone.utc)
    session.add(handoff)

    session.add(
        HandoffMessage(
            org_id=handoff.org_id,
            handoff_id=handoff.id,
            author_id=user.id,
            body=note or decision,
            is_system=True,
            system_kind=decision,
        )
    )

    log_activity(
        session,
        org_id=handoff.org_id,
        scope=ActivityScope.handoff,
        scope_id=handoff.id,
        actor_id=user.id,
        type_=new_status.value,
        payload={"handoff": handoff.title},
    )

    notif_type = {
        HandoffStatus.approved: NotificationType.approved,
        HandoffStatus.rejected: NotificationType.rejected,
        HandoffStatus.changes_requested: NotificationType.changes,
    }[new_status]
    if handoff.created_by_id:
        from app.services.notifications import create_notification

        create_notification(
            session,
            org_id=handoff.org_id,
            recipient_id=handoff.created_by_id,
            actor_id=user.id,
            notif_type=notif_type,
            body=f"{handoff.title} — {decision}",
            scope=ActivityScope.handoff,
            scope_id=handoff.id,
        )

    if new_status == HandoffStatus.approved and handoff.project_id:
        pending = session.exec(
            select(Handoff).where(
                Handoff.project_id == handoff.project_id,
                Handoff.to_department_id == handoff.to_department_id,
                Handoff.kind == HandoffKind.approval,
                Handoff.status.in_(  # type: ignore
                    [
                        HandoffStatus.pending,
                        HandoffStatus.accepted,
                        HandoffStatus.in_progress,
                        HandoffStatus.changes_requested,
                    ]
                ),
            )
        ).all()
        if not pending:
            pds = session.exec(
                select(ProjectDepartment).where(
                    ProjectDepartment.project_id == handoff.project_id,
                    ProjectDepartment.department_id == handoff.to_department_id,
                )
            ).all()
            for pd in pds:
                tasks = session.exec(
                    select(Task).where(Task.project_department_id == pd.id)
                ).all()
                for task in tasks:
                    task.locked = False
                    session.add(task)

    session.refresh(handoff)
    return handoff


def create_handoff(session: Session, user: User, handoff: Handoff) -> Handoff:
    from app.models import Department

    session.add(handoff)
    session.flush()

    to_dept = session.get(Department, handoff.to_department_id)
    dept_name = to_dept.name if to_dept else "department"
    notify_dept_bosses(
        session,
        org_id=handoff.org_id,
        department_id=handoff.to_department_id,
        actor_id=user.id,
        notif_type=NotificationType.handoff,
        body=f"Hand-off request to {dept_name}: {handoff.title}",
        scope=ActivityScope.handoff,
        scope_id=handoff.id,
        action=True,
    )
    session.refresh(handoff)
    return handoff
