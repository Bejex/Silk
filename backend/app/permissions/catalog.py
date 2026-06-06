ORG_PERMISSION_CATALOG: tuple[dict[str, str], ...] = (
    {
        "key": "projects.view_all",
        "label": "View all projects",
        "description": "See every project in the organization.",
    },
    {
        "key": "projects.create",
        "label": "Create projects",
        "description": "Create new projects and initial workstreams.",
    },
    {
        "key": "projects.manage",
        "label": "Manage projects",
        "description": "Edit project settings and metadata.",
    },
    {
        "key": "departments.manage",
        "label": "Manage departments",
        "description": "Create departments and manage membership.",
    },
    {
        "key": "users.manage",
        "label": "Manage users",
        "description": "Update user status and organization roles.",
    },
    {
        "key": "users.invite",
        "label": "Invite users",
        "description": "Invite members into the organization.",
    },
    {
        "key": "roles.manage",
        "label": "Manage roles",
        "description": "Create and modify custom org and department roles.",
    },
    {
        "key": "organization.settings",
        "label": "Organization settings",
        "description": "Update organization settings and branding.",
    },
    {
        "key": "organization.policies",
        "label": "Organization policies",
        "description": "Update policy toggles affecting behavior.",
    },
    {
        "key": "portfolio.view",
        "label": "View portfolio",
        "description": "Access portfolio metrics and gate queue.",
    },
    {
        "key": "handoffs.view_all",
        "label": "View all handoffs",
        "description": "View handoffs across all departments.",
    },
)


DEPT_PERMISSION_CATALOG: tuple[dict[str, str], ...] = (
    {
        "key": "dept.manage",
        "label": "Manage department",
        "description": "Manage members and department-level settings.",
    },
    {
        "key": "tasks.read",
        "label": "Read tasks",
        "description": "View workstream tasks.",
    },
    {
        "key": "tasks.write",
        "label": "Write tasks",
        "description": "Create and edit tasks in the workstream.",
    },
    {
        "key": "tasks.reassign",
        "label": "Reassign tasks",
        "description": "Reassign tasks inside the department workstream.",
    },
    {
        "key": "handoffs.create",
        "label": "Create handoffs",
        "description": "Create handoff or approval requests from this department.",
    },
    {
        "key": "handoffs.resolve",
        "label": "Resolve handoffs",
        "description": "Approve, reject, or request changes for incoming handoffs.",
    },
)


ORG_PERMISSION_KEYS = {p["key"] for p in ORG_PERMISSION_CATALOG}
DEPT_PERMISSION_KEYS = {p["key"] for p in DEPT_PERMISSION_CATALOG}
ALL_PERMISSION_KEYS = ORG_PERMISSION_KEYS | DEPT_PERMISSION_KEYS


def permission_exists(permission: str) -> bool:
    return permission in ALL_PERMISSION_KEYS
