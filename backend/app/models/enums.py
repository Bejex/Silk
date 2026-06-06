from enum import Enum


class OrgRole(str, Enum):
    shareholder = "shareholder"  # legacy alias for viewer
    viewer = "viewer"
    admin = "admin"
    member = "member"


class DeptRole(str, Enum):
    owner = "owner"
    pm = "pm"
    member = "member"


class UserStatus(str, Enum):
    active = "active"
    invited = "invited"
    disabled = "disabled"


class ProjectHealth(str, Enum):
    on_track = "on_track"
    at_risk = "at_risk"
    off_track = "off_track"


class ProjectStatus(str, Enum):
    active = "active"
    archived = "archived"


class WorkstreamStatus(str, Enum):
    not_started = "not_started"
    waiting = "waiting"
    in_progress = "in_progress"
    done = "done"
    blocked = "blocked"


class TaskStatus(str, Enum):
    todo = "todo"
    doing = "doing"
    review = "review"
    done = "done"


class TaskPriority(str, Enum):
    low = "low"
    med = "med"
    high = "high"
    urgent = "urgent"


class HandoffKind(str, Enum):
    handoff = "handoff"
    approval = "approval"


class HandoffStatus(str, Enum):
    pending = "pending"
    accepted = "accepted"
    in_progress = "in_progress"
    approved = "approved"
    rejected = "rejected"
    changes_requested = "changes_requested"


class ActivityScope(str, Enum):
    task = "task"
    handoff = "handoff"
    project = "project"
    department = "department"
    workstream = "workstream"


class NotificationType(str, Enum):
    handoff = "handoff"
    approved = "approved"
    rejected = "rejected"
    changes = "changes"
    assigned = "assigned"
    reassigned = "reassigned"
    blocked = "blocked"
    mention = "mention"


class NotificationChannel(str, Enum):
    in_app = "in_app"
    email = "email"
