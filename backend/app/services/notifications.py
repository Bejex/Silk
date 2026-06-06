import uuid
from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models import Notification, NotificationPreference, NotificationSetting, User
from app.models.domain import DepartmentMember
from app.models.enums import (
    ActivityScope,
    NotificationChannel,
    NotificationType,
)
from app.services import authorization as authz


def notif_wants_in_app(
    session: Session, recipient_id: uuid.UUID, notif_type: NotificationType
) -> bool:
    if notif_type == NotificationType.blocked:
        return True
    pref = session.exec(
        select(NotificationPreference).where(
            NotificationPreference.user_id == recipient_id,
            NotificationPreference.type == notif_type,
            NotificationPreference.channel == NotificationChannel.in_app,
            NotificationPreference.enabled == False,  # noqa: E712
        )
    ).first()
    if pref:
        return False
    if notif_type == NotificationType.handoff:
        return True
    setting = session.get(NotificationSetting, recipient_id)
    if setting:
        now = datetime.now(timezone.utc)
        if setting.paused or (
            setting.snooze_until and setting.snooze_until > now
        ):
            return False
    return True


def create_notification(
    session: Session,
    *,
    org_id: uuid.UUID,
    recipient_id: uuid.UUID,
    actor_id: uuid.UUID | None,
    notif_type: NotificationType,
    body: str,
    scope: ActivityScope | None = None,
    scope_id: uuid.UUID | None = None,
    action: bool = False,
) -> None:
    if not notif_wants_in_app(session, recipient_id, notif_type):
        return
    session.add(
        Notification(
            org_id=org_id,
            recipient_id=recipient_id,
            actor_id=actor_id,
            type=notif_type,
            scope=scope,
            scope_id=scope_id,
            body=body,
            action=action,
        )
    )


def notify_dept_bosses(
    session: Session,
    *,
    org_id: uuid.UUID,
    department_id: uuid.UUID,
    actor_id: uuid.UUID | None,
    notif_type: NotificationType,
    body: str,
    scope: ActivityScope | None = None,
    scope_id: uuid.UUID | None = None,
    action: bool = False,
) -> None:
    members = session.exec(
        select(DepartmentMember).where(
            DepartmentMember.department_id == department_id,
        )
    ).all()
    bosses: list[DepartmentMember] = []
    for m in members:
        user = session.get(User, m.user_id)
        if user and authz.has_dept_permission(
            session, user, department_id, "dept.manage"
        ):
            bosses.append(m)
    for boss in bosses:
        if boss.user_id == actor_id:
            continue
        create_notification(
            session,
            org_id=org_id,
            recipient_id=boss.user_id,
            actor_id=actor_id,
            notif_type=notif_type,
            body=body,
            scope=scope,
            scope_id=scope_id,
            action=action,
        )


def notify_user(
    session: Session,
    *,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    actor_id: uuid.UUID | None,
    notif_type: NotificationType,
    body: str,
    scope: ActivityScope | None = None,
    scope_id: uuid.UUID | None = None,
) -> None:
    if user_id == actor_id:
        return
    create_notification(
        session,
        org_id=org_id,
        recipient_id=user_id,
        actor_id=actor_id,
        notif_type=notif_type,
        body=body,
        scope=scope,
        scope_id=scope_id,
    )
