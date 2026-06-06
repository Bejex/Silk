from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Message,
    Notification,
    NotificationPauseUpdate,
    NotificationPreference,
    NotificationPrefUpdate,
    NotificationPrefsPublic,
    NotificationPublic,
    NotificationsPublic,
    UserPublic,
)
from app.services.handoffs import resolve_handoff
from app.services.permissions import require_org

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("/", response_model=NotificationsPublic)
def list_notifications(session: SessionDep, current_user: CurrentUser) -> Any:
    rows = session.exec(
        select(Notification)
        .where(Notification.recipient_id == current_user.id)
        .order_by(Notification.created_at.desc())  # type: ignore
    ).all()
    start_of_today = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    items: list[NotificationPublic] = []
    for n in rows:
        actor = session.get(type(current_user), n.actor_id) if n.actor_id else None
        items.append(
            NotificationPublic(
                id=n.id,
                type=n.type,
                scope=n.scope,
                scope_id=n.scope_id,
                body=n.body,
                action=n.action,
                read_at=n.read_at,
                created_at=n.created_at,
                actor=UserPublic.model_validate(actor) if actor else None,
                group="today"
                if n.created_at and n.created_at >= start_of_today
                else "earlier",
            )
        )
    unread = sum(1 for n in items if not n.read_at)
    return NotificationsPublic(items=items, unread_count=unread)


@router.post("/{notification_id}/read", response_model=Message)
def mark_read(
    session: SessionDep, current_user: CurrentUser, notification_id: str
) -> Any:
    import uuid

    n = session.get(Notification, uuid.UUID(notification_id))
    if not n or n.recipient_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    if not n.read_at:
        n.read_at = datetime.now(timezone.utc)
        session.add(n)
        session.commit()
    return Message(message="Marked read")


@router.post("/read-all", response_model=Message)
def mark_all_read(session: SessionDep, current_user: CurrentUser) -> Any:
    rows = session.exec(
        select(Notification).where(
            Notification.recipient_id == current_user.id,
            Notification.read_at.is_(None),  # type: ignore
        )
    ).all()
    now = datetime.now(timezone.utc)
    for n in rows:
        n.read_at = now
        session.add(n)
    session.commit()
    return Message(message="All marked read")


@router.post("/{notification_id}/act/{action}")
def act_on_notification(
    session: SessionDep,
    current_user: CurrentUser,
    notification_id: str,
    action: str,
) -> Any:
    import uuid
    from app.models.enums import ActivityScope

    n = session.get(Notification, uuid.UUID(notification_id))
    if not n or n.recipient_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")

    if n.scope == ActivityScope.handoff and n.scope_id:
        decision = "approve" if action == "accept" else "reject"
        try:
            resolve_handoff(session, current_user, n.scope_id, decision)
            n.read_at = datetime.now(timezone.utc)
            session.add(n)
            session.commit()
        except (PermissionError, ValueError) as e:
            raise HTTPException(status_code=400, detail=str(e)) from e
    else:
        n.read_at = datetime.now(timezone.utc)
        session.add(n)
        session.commit()
    return Message(message="Action completed")


@router.get("/preferences", response_model=NotificationPrefsPublic)
def get_preferences(session: SessionDep, current_user: CurrentUser) -> Any:
    prefs = session.exec(
        select(NotificationPreference).where(
            NotificationPreference.user_id == current_user.id
        )
    ).all()
    from app.models import NotificationSetting

    setting = session.get(NotificationSetting, current_user.id)
    return NotificationPrefsPublic(
        prefs=[
            {"type": p.type.value, "channel": p.channel.value, "enabled": p.enabled}
            for p in prefs
        ],
        setting={
            "paused": setting.paused,
            "snooze_until": setting.snooze_until.isoformat()
            if setting and setting.snooze_until
            else None,
        }
        if setting
        else None,
    )


@router.put("/preferences", response_model=Message)
def set_preference(
    session: SessionDep, current_user: CurrentUser, body: NotificationPrefUpdate
) -> Any:
    org_id = require_org(current_user)
    existing = session.exec(
        select(NotificationPreference).where(
            NotificationPreference.user_id == current_user.id,
            NotificationPreference.type == body.type,
            NotificationPreference.channel == body.channel,
        )
    ).first()
    if existing:
        existing.enabled = body.enabled
        session.add(existing)
    else:
        session.add(
            NotificationPreference(
                org_id=org_id,
                user_id=current_user.id,
                type=body.type,
                channel=body.channel,
                enabled=body.enabled,
            )
        )
    session.commit()
    return Message(message="Preference updated")


@router.put("/preferences/pause", response_model=Message)
def set_pause(
    session: SessionDep, current_user: CurrentUser, body: NotificationPauseUpdate
) -> Any:
    org_id = require_org(current_user)
    from app.models import NotificationSetting

    existing = session.get(NotificationSetting, current_user.id)
    if existing:
        existing.paused = body.paused
        existing.snooze_until = body.snooze_until
        session.add(existing)
    else:
        session.add(
            NotificationSetting(
                user_id=current_user.id,
                org_id=org_id,
                paused=body.paused,
                snooze_until=body.snooze_until,
            )
        )
    session.commit()
    return Message(message="Pause setting updated")
