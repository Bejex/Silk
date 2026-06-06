import uuid

from sqlmodel import Session, col, or_, select

from app.models import Department, Handoff, Project, Task, User
from app.models.enums import OrgRole
from app.services import authorization as authz


def search_everything(
    session: Session, user: User, query: str, limit: int = 20
) -> list[dict]:
    if not user.org_id:
        return []
    q = f"%{query.strip().lower()}%"
    org_id = user.org_id
    results: list[dict] = []

    projects = session.exec(
        select(Project)
        .where(
            Project.org_id == org_id,
            or_(
                col(Project.name).ilike(q),
                col(Project.key).ilike(q),
            ),
        )
        .limit(limit)
    ).all()
    for p in projects:
        results.append(
            {
                "kind": "project",
                "id": str(p.id),
                "label": p.name,
                "sublabel": p.key,
                "href": f"/projects/{p.key}",
            }
        )

    tasks = session.exec(
        select(Task)
        .where(
            Task.org_id == org_id,
            or_(col(Task.title).ilike(q), col(Task.key).ilike(q)),
        )
        .limit(limit)
    ).all()
    for t in tasks:
        results.append(
            {
                "kind": "task",
                "id": str(t.id),
                "label": t.title,
                "sublabel": t.key,
                "href": f"/tasks/{t.key}",
            }
        )

    depts = session.exec(
        select(Department)
        .where(Department.org_id == org_id, col(Department.name).ilike(q))
        .limit(limit)
    ).all()
    for d in depts:
        results.append(
            {
                "kind": "department",
                "id": str(d.id),
                "label": d.name,
                "sublabel": None,
                "href": f"/departments/{d.id}/manage",
            }
        )

    if authz.has_org_permission(session, user, "users.manage"):
        users = session.exec(
            select(User)
            .where(
                User.org_id == org_id,
                or_(
                    col(User.full_name).ilike(q),
                    col(User.email).ilike(q),
                ),
            )
            .limit(limit)
        ).all()
        for u in users:
            results.append(
                {
                    "kind": "person",
                    "id": str(u.id),
                    "label": u.full_name or u.email,
                    "sublabel": u.email,
                    "href": "/users",
                }
            )

    handoffs = session.exec(
        select(Handoff)
        .where(Handoff.org_id == org_id, col(Handoff.title).ilike(q))
        .limit(limit)
    ).all()
    for h in handoffs:
        results.append(
            {
                "kind": "handoff",
                "id": str(h.id),
                "label": h.title,
                "sublabel": h.status.value,
                "href": "/handoffs",
            }
        )

    return results[:limit]
