import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any

from pydantic import EmailStr
from sqlalchemy import DateTime
from sqlmodel import Field, SQLModel

from .roles import (  # noqa: F401
    DeptRoleDef,
    DeptRolePermission,
    OrgRoleDef,
    OrgRolePermission,
)
from .domain import (  # noqa: F401
    Activity,
    ChecklistItem,
    Comment,
    Department,
    DepartmentMember,
    Handoff,
    HandoffMessage,
    Notification,
    NotificationPreference,
    NotificationSetting,
    Organization,
    Project,
    ProjectDepartment,
    Task,
    WorkstreamEdge,
)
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


# ---------------------------------------------------------------------------
# User (auth + org identity)
# ---------------------------------------------------------------------------

class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    full_name: str | None = Field(default=None, max_length=255)


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)
    org_role_id: uuid.UUID | None = None
    org_role: OrgRole = OrgRole.member  # legacy slug for bootstrap


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)


class UserUpdate(UserBase):
    email: EmailStr | None = Field(default=None, max_length=255)  # type: ignore[assignment]
    password: str | None = Field(default=None, min_length=8, max_length=128)
    org_role_id: uuid.UUID | None = None
    user_status: UserStatus | None = None


class UserUpdateMe(SQLModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    org_id: uuid.UUID | None = Field(
        default=None, foreign_key="organization.id", ondelete="CASCADE"
    )
    org_role_id: uuid.UUID | None = Field(
        default=None, foreign_key="org_role.id", ondelete="RESTRICT"
    )
    user_status: UserStatus = Field(default=UserStatus.active)
    avatar_color: str = Field(default="#64748b", max_length=32)
    avatar_url: str | None = Field(default=None, max_length=2048)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )


class UserPublic(UserBase):
    id: uuid.UUID
    org_id: uuid.UUID | None = None
    org_role_id: uuid.UUID | None = None
    org_role: str = "member"
    org_role_name: str | None = None
    user_status: UserStatus = UserStatus.active
    avatar_color: str = "#64748b"
    avatar_url: str | None = None
    created_at: datetime | None = None


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


class UserMembershipPublic(SQLModel):
    department_id: uuid.UUID
    dept_role_id: uuid.UUID | None = None
    dept_role: str = "member"
    dept_role_name: str | None = None
    dept_permissions: list[str] = []


class MePublic(SQLModel):
    user: UserPublic
    org_permissions: list[str] = []
    memberships: list[UserMembershipPublic]


# ---------------------------------------------------------------------------
# Organization
# ---------------------------------------------------------------------------

class OrganizationPublic(SQLModel):
    id: uuid.UUID
    name: str
    logo_url: str | None = None
    settings: dict[str, Any] = {}
    setup_complete: bool = False


class OrganizationUpdate(SQLModel):
    name: str | None = None
    logo_url: str | None = None
    settings: dict[str, Any] | None = None


class OrgPoliciesUpdate(SQLModel):
    policies: dict[str, bool]


# ---------------------------------------------------------------------------
# Department
# ---------------------------------------------------------------------------

class DepartmentCreate(SQLModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    icon: str = "building-2"
    color: str = "#64748b"


class DepartmentUpdate(SQLModel):
    name: str | None = None
    description: str | None = None
    icon: str | None = None
    color: str | None = None


class DepartmentMemberCreate(SQLModel):
    user_id: uuid.UUID
    dept_role_id: uuid.UUID | None = None
    dept_role: str | None = None


class DepartmentMemberPublic(SQLModel):
    id: uuid.UUID
    department_id: uuid.UUID
    user_id: uuid.UUID
    dept_role_id: uuid.UUID | None = None
    dept_role: str = "member"
    dept_role_name: str | None = None
    user: UserPublic | None = None


class DepartmentPublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    name: str
    description: str | None = None
    icon: str
    color: str
    members: list[DepartmentMemberPublic] = []
    member_count: int = 0


class DepartmentsPublic(SQLModel):
    data: list[DepartmentPublic]
    count: int


# ---------------------------------------------------------------------------
# Project
# ---------------------------------------------------------------------------

class ProjectDepartmentInput(SQLModel):
    department_id: uuid.UUID
    stage_index: int = 0
    parallel_group: int | None = None
    lead_id: uuid.UUID | None = None


class WorkstreamEdgeInput(SQLModel):
    from_department_id: uuid.UUID
    to_department_id: uuid.UUID
    kind: HandoffKind


class MilestoneInput(SQLModel):
    label: str
    milestone_date: date | None = None
    stage_index: int = 999


class ProjectCreatePayload(SQLModel):
    name: str
    key: str | None = None
    description: str | None = None
    target_date: date | None = None
    departments: list[ProjectDepartmentInput] = []
    edges: list[WorkstreamEdgeInput] = []
    milestone: MilestoneInput | None = None


class ProjectUpdate(SQLModel):
    name: str | None = None
    description: str | None = None
    health: ProjectHealth | None = None
    status: ProjectStatus | None = None
    start_date: date | None = None
    target_date: date | None = None


class ProjectStats(SQLModel):
    total: int = 0
    done: int = 0
    progress: int = 0


class ProjectPublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    key: str
    name: str
    description: str | None = None
    status: ProjectStatus
    health: ProjectHealth
    start_date: date | None = None
    target_date: date | None = None
    created_at: datetime | None = None
    progress: int = 0
    departments: list[dict[str, Any]] = []
    bottleneck: dict[str, str] | None = None
    pending_gate_count: int = 0
    next_gate: dict[str, str] | None = None


class ProjectsDashboard(SQLModel):
    projects: list[ProjectPublic]
    gate_queue: list[dict[str, Any]]
    at_risk: list[ProjectPublic]


class WorkstreamStats(SQLModel):
    total: int = 0
    done: int = 0
    open: int = 0
    progress: int = 0


class ProjectDepartmentPublic(SQLModel):
    id: uuid.UUID
    project_id: uuid.UUID
    department_id: uuid.UUID | None = None
    lead_id: uuid.UUID | None = None
    status: WorkstreamStatus
    stage_index: int
    parallel_group: int | None = None
    is_milestone: bool = False
    milestone_label: str | None = None
    milestone_date: date | None = None
    department: dict[str, Any] | None = None
    progress: int = 0
    open: int = 0


class WorkstreamEdgePublic(SQLModel):
    id: uuid.UUID
    project_id: uuid.UUID
    from_pd_id: uuid.UUID
    to_pd_id: uuid.UUID
    kind: HandoffKind


class ProjectDetail(SQLModel):
    project: ProjectPublic
    nodes: list[ProjectDepartmentPublic]
    edges: list[WorkstreamEdgePublic]


# ---------------------------------------------------------------------------
# Task
# ---------------------------------------------------------------------------

class TaskCreate(SQLModel):
    project_id: uuid.UUID
    project_department_id: uuid.UUID
    title: str = Field(min_length=1, max_length=512)
    status: TaskStatus = TaskStatus.todo
    assignee_id: uuid.UUID | None = None
    priority: TaskPriority = TaskPriority.med
    due_date: date | None = None
    description: str | None = None
    labels: list[str] = []


class TaskUpdate(SQLModel):
    title: str | None = None
    description: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee_id: uuid.UUID | None = None
    due_date: date | None = None
    position: Decimal | None = None
    labels: list[str] | None = None


class TaskPublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    project_id: uuid.UUID
    project_department_id: uuid.UUID
    key: str
    title: str
    description: str | None = None
    status: TaskStatus
    priority: TaskPriority
    assignee_id: uuid.UUID | None = None
    reporter_id: uuid.UUID | None = None
    due_date: date | None = None
    position: Decimal
    locked: bool
    labels: list[str]
    created_at: datetime | None = None
    updated_at: datetime | None = None


class TasksPublic(SQLModel):
    data: list[TaskPublic]
    count: int


class ChecklistItemCreate(SQLModel):
    body: str
    position: Decimal = Decimal("0")


class ChecklistItemUpdate(SQLModel):
    body: str | None = None
    done: bool | None = None
    assignee_id: uuid.UUID | None = None
    position: Decimal | None = None


class ChecklistItemPublic(SQLModel):
    id: uuid.UUID
    task_id: uuid.UUID
    body: str
    done: bool
    assignee_id: uuid.UUID | None = None
    position: Decimal


class CommentCreate(SQLModel):
    body: str


class CommentPublic(SQLModel):
    id: uuid.UUID
    task_id: uuid.UUID
    author_id: uuid.UUID | None = None
    body: str
    created_at: datetime | None = None


class ActivityPublic(SQLModel):
    id: uuid.UUID
    scope: ActivityScope
    scope_id: uuid.UUID
    actor_id: uuid.UUID | None = None
    type: str
    payload: dict[str, Any]
    created_at: datetime | None = None


class TaskDetail(SQLModel):
    task: TaskPublic
    checklist: list[ChecklistItemPublic]
    comments: list[CommentPublic]
    activity: list[ActivityPublic]
    users: list[UserPublic]


# ---------------------------------------------------------------------------
# Handoff
# ---------------------------------------------------------------------------

class HandoffCreate(SQLModel):
    from_department_id: uuid.UUID
    to_department_id: uuid.UUID
    kind: HandoffKind
    title: str
    note: str | None = None
    target_task_id: uuid.UUID | None = None
    project_id: uuid.UUID | None = None


class HandoffResolve(SQLModel):
    decision: str  # approve | reject | changes
    note: str | None = None


class HandoffMessageCreate(SQLModel):
    body: str


class HandoffMessagePublic(SQLModel):
    id: uuid.UUID
    handoff_id: uuid.UUID
    author_id: uuid.UUID | None = None
    body: str
    is_system: bool
    system_kind: str | None = None
    created_at: datetime | None = None


class HandoffPublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    project_id: uuid.UUID | None = None
    from_department_id: uuid.UUID
    to_department_id: uuid.UUID
    source_task_id: uuid.UUID | None = None
    target_task_id: uuid.UUID | None = None
    kind: HandoffKind
    status: HandoffStatus
    title: str
    note: str | None = None
    created_by_id: uuid.UUID | None = None
    resolved_by_id: uuid.UUID | None = None
    created_at: datetime | None = None
    resolved_at: datetime | None = None
    from_dept: dict[str, Any] | None = None
    to_dept: dict[str, Any] | None = None
    project: dict[str, Any] | None = None
    messages: list[HandoffMessagePublic] = []


class HandoffsPublic(SQLModel):
    data: list[HandoffPublic]
    count: int


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------

class NotificationPublic(SQLModel):
    id: uuid.UUID
    type: NotificationType
    scope: ActivityScope | None = None
    scope_id: uuid.UUID | None = None
    body: str
    action: bool
    read_at: datetime | None = None
    created_at: datetime | None = None
    actor: UserPublic | None = None
    group: str = "earlier"


class NotificationsPublic(SQLModel):
    items: list[NotificationPublic]
    unread_count: int


class NotificationPrefUpdate(SQLModel):
    type: NotificationType
    channel: NotificationChannel
    enabled: bool


class NotificationPauseUpdate(SQLModel):
    paused: bool
    snooze_until: datetime | None = None


class NotificationPrefsPublic(SQLModel):
    prefs: list[dict[str, Any]]
    setting: dict[str, Any] | None = None


# ---------------------------------------------------------------------------
# Search / Invite / Setup
# ---------------------------------------------------------------------------

class SearchResult(SQLModel):
    kind: str
    id: uuid.UUID
    label: str
    sublabel: str | None = None
    href: str | None = None


class SearchResultsPublic(SQLModel):
    data: list[SearchResult]


class InviteUserPayload(SQLModel):
    email: EmailStr
    org_role_id: uuid.UUID | None = None
    org_role: OrgRole | None = None
    dept_ids: list[uuid.UUID] = []


class OrgRolePublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    name: str
    slug: str | None = None
    description: str | None = None
    is_system: bool = False
    permissions: list[str] = []


class OrgRolesPublic(SQLModel):
    data: list[OrgRolePublic]
    count: int


class DeptRolePublic(SQLModel):
    id: uuid.UUID
    org_id: uuid.UUID
    name: str
    slug: str | None = None
    description: str | None = None
    is_system: bool = False
    permissions: list[str] = []


class DeptRolesPublic(SQLModel):
    data: list[DeptRolePublic]
    count: int


class OrgRoleCreate(SQLModel):
    name: str = Field(max_length=128)
    description: str | None = Field(default=None, max_length=2000)
    permissions: list[str] = []


class OrgRoleUpdate(SQLModel):
    name: str | None = Field(default=None, max_length=128)
    description: str | None = Field(default=None, max_length=2000)
    permissions: list[str] | None = None


class DeptRoleCreate(SQLModel):
    name: str = Field(max_length=128)
    description: str | None = Field(default=None, max_length=2000)
    permissions: list[str] = []


class DeptRoleUpdate(SQLModel):
    name: str | None = Field(default=None, max_length=128)
    description: str | None = Field(default=None, max_length=2000)
    permissions: list[str] | None = None


class OrgUserUpdate(SQLModel):
    org_role_id: uuid.UUID | None = None
    user_status: UserStatus | None = None


class PermissionCatalogPublic(SQLModel):
    org: list[dict[str, str]]
    dept: list[dict[str, str]]


class DeptMemberRoleUpdate(SQLModel):
    dept_role_id: uuid.UUID


class SetupDepartmentInput(SQLModel):
    name: str
    icon: str = "building-2"
    color: str = "#64748b"


class SetupPayload(SQLModel):
    departments: list[SetupDepartmentInput]
    invites: list[InviteUserPayload] = []


# ---------------------------------------------------------------------------
# Auth tokens
# ---------------------------------------------------------------------------

class Message(SQLModel):
    message: str


class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)
