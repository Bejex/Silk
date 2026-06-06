import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any

from pydantic import EmailStr
from sqlalchemy import Column, DateTime, Numeric, Text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlmodel import Field, Relationship, SQLModel

from .enums import (
    ActivityScope,
    DeptRole,
    HandoffKind,
    HandoffStatus,
    NotificationChannel,
    NotificationType,
    OrgRole,
    ProjectHealth,
    ProjectStatus,
    TaskPriority,
    TaskStatus,
    UserStatus,
    WorkstreamStatus,
)


def get_datetime_utc() -> datetime:
    return datetime.now(timezone.utc)


class Organization(SQLModel, table=True):
    __tablename__ = "organization"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=255)
    logo_url: str | None = Field(default=None, max_length=2048)
    settings: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSONB))
    setup_complete: bool = Field(default=False)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Department(SQLModel, table=True):
    __tablename__ = "department"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    name: str = Field(max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    icon: str = Field(default="building-2", max_length=64)
    color: str = Field(default="#64748b", max_length=32)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class DepartmentMember(SQLModel, table=True):
    __tablename__ = "department_member"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    department_id: uuid.UUID = Field(foreign_key="department.id", ondelete="CASCADE")
    user_id: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    dept_role_id: uuid.UUID | None = Field(
        default=None, foreign_key="dept_role.id", ondelete="RESTRICT"
    )
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Project(SQLModel, table=True):
    __tablename__ = "project"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    key: str = Field(max_length=32)
    name: str = Field(max_length=255)
    description: str | None = Field(default=None, sa_column=Column(Text))
    created_by_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    status: ProjectStatus = Field(default=ProjectStatus.active)
    health: ProjectHealth = Field(default=ProjectHealth.on_track)
    start_date: date | None = None
    target_date: date | None = None
    task_seq: int = Field(default=0)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class ProjectDepartment(SQLModel, table=True):
    __tablename__ = "project_department"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    project_id: uuid.UUID = Field(foreign_key="project.id", ondelete="CASCADE")
    department_id: uuid.UUID | None = Field(
        default=None, foreign_key="department.id", ondelete="RESTRICT"
    )
    lead_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    status: WorkstreamStatus = Field(default=WorkstreamStatus.not_started)
    stage_index: int = Field(default=0)
    parallel_group: int | None = None
    is_milestone: bool = Field(default=False)
    milestone_label: str | None = Field(default=None, max_length=255)
    milestone_date: date | None = None
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class WorkstreamEdge(SQLModel, table=True):
    __tablename__ = "workstream_edge"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    project_id: uuid.UUID = Field(foreign_key="project.id", ondelete="CASCADE")
    from_pd_id: uuid.UUID = Field(foreign_key="project_department.id", ondelete="CASCADE")
    to_pd_id: uuid.UUID = Field(foreign_key="project_department.id", ondelete="CASCADE")
    kind: HandoffKind
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Activity(SQLModel, table=True):
    __tablename__ = "activity"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    scope: ActivityScope
    scope_id: uuid.UUID
    actor_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    type: str = Field(max_length=64)
    payload: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSONB))
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Task(SQLModel, table=True):
    __tablename__ = "task"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    project_id: uuid.UUID = Field(foreign_key="project.id", ondelete="CASCADE")
    project_department_id: uuid.UUID = Field(
        foreign_key="project_department.id", ondelete="CASCADE"
    )
    key: str = Field(max_length=64)
    title: str = Field(max_length=512)
    description: str | None = Field(default=None, sa_column=Column(Text))
    status: TaskStatus = Field(default=TaskStatus.todo)
    priority: TaskPriority = Field(default=TaskPriority.med)
    assignee_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    reporter_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    due_date: date | None = None
    position: Decimal = Field(default=Decimal("0"), sa_column=Column(Numeric))
    locked: bool = Field(default=False)
    labels: list[str] = Field(
        default_factory=list, sa_column=Column(ARRAY(Text), nullable=False)
    )
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class ChecklistItem(SQLModel, table=True):
    __tablename__ = "checklist_item"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    task_id: uuid.UUID = Field(foreign_key="task.id", ondelete="CASCADE")
    body: str = Field(max_length=2000)
    done: bool = Field(default=False)
    assignee_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    position: Decimal = Field(default=Decimal("0"), sa_column=Column(Numeric))
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Comment(SQLModel, table=True):
    __tablename__ = "comment"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    task_id: uuid.UUID = Field(foreign_key="task.id", ondelete="CASCADE")
    author_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    body: str = Field(sa_column=Column(Text))
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Handoff(SQLModel, table=True):
    __tablename__ = "handoff"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    project_id: uuid.UUID | None = Field(
        default=None, foreign_key="project.id", ondelete="CASCADE"
    )
    from_department_id: uuid.UUID = Field(foreign_key="department.id", ondelete="RESTRICT")
    to_department_id: uuid.UUID = Field(foreign_key="department.id", ondelete="RESTRICT")
    source_task_id: uuid.UUID | None = Field(
        default=None, foreign_key="task.id", ondelete="SET NULL"
    )
    target_task_id: uuid.UUID | None = Field(
        default=None, foreign_key="task.id", ondelete="SET NULL"
    )
    kind: HandoffKind
    status: HandoffStatus = Field(default=HandoffStatus.pending)
    title: str = Field(max_length=512)
    note: str | None = Field(default=None, sa_column=Column(Text))
    created_by_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    resolved_by_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    resolved_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True)  # type: ignore
    )


class HandoffMessage(SQLModel, table=True):
    __tablename__ = "handoff_message"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    handoff_id: uuid.UUID = Field(foreign_key="handoff.id", ondelete="CASCADE")
    author_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    body: str = Field(sa_column=Column(Text))
    is_system: bool = Field(default=False)
    system_kind: str | None = Field(default=None, max_length=32)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class Notification(SQLModel, table=True):
    __tablename__ = "notification"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    recipient_id: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    actor_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL"
    )
    type: NotificationType
    scope: ActivityScope | None = None
    scope_id: uuid.UUID | None = None
    body: str = Field(sa_column=Column(Text))
    action: bool = Field(default=False)
    read_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True)  # type: ignore
    )
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class NotificationPreference(SQLModel, table=True):
    __tablename__ = "notification_preference"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    user_id: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    type: NotificationType
    channel: NotificationChannel
    enabled: bool = Field(default=True)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class NotificationSetting(SQLModel, table=True):
    __tablename__ = "notification_setting"

    user_id: uuid.UUID = Field(
        foreign_key="user.id", primary_key=True, ondelete="CASCADE"
    )
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    paused: bool = Field(default=False)
    snooze_until: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True)  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
