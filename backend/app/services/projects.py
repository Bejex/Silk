import re
import uuid

from sqlmodel import Session, col, func, select

from app.models import (
    Handoff,
    Project,
    ProjectCreatePayload,
    ProjectDepartment,
    Task,
    User,
    WorkstreamEdge,
)
from app.models.enums import HandoffKind, HandoffStatus, ProjectHealth, TaskStatus
from app.services import authorization as authz


def derive_key(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]", "", name or "")
    return (cleaned[:6] or "PROJ").upper()


def next_task_key(session: Session, project_id: uuid.UUID) -> str:
    project = session.get(Project, project_id)
    if not project:
        raise ValueError("Project not found")
    project.task_seq += 1
    session.add(project)
    session.flush()
    return f"{project.key}-{project.task_seq}"


def create_project(
    session: Session, user: User, payload: ProjectCreatePayload
) -> Project:
    if not authz.has_org_permission(session, user, "projects.create"):
        raise PermissionError("only users with projects.create can create projects")
    org_id = user.org_id
    if not org_id:
        raise ValueError("User has no organization")

    key = (payload.key or derive_key(payload.name)).upper()
    base = key
    n = 1
    while session.exec(
        select(Project).where(Project.org_id == org_id, Project.key == key)
    ).first():
        n += 1
        key = f"{base}-{n}"

    project = Project(
        org_id=org_id,
        key=key,
        name=payload.name,
        description=payload.description,
        created_by_id=user.id,
        target_date=payload.target_date,
        health=ProjectHealth.on_track,
    )
    session.add(project)
    session.flush()

    pd_map: dict[uuid.UUID, uuid.UUID] = {}
    for d in payload.departments:
        pd = ProjectDepartment(
            org_id=org_id,
            project_id=project.id,
            department_id=d.department_id,
            stage_index=d.stage_index,
            parallel_group=d.parallel_group,
            lead_id=d.lead_id,
        )
        session.add(pd)
        session.flush()
        pd_map[d.department_id] = pd.id

    if payload.milestone:
        m = payload.milestone
        session.add(
            ProjectDepartment(
                org_id=org_id,
                project_id=project.id,
                is_milestone=True,
                milestone_label=m.label,
                milestone_date=m.milestone_date,
                stage_index=m.stage_index,
            )
        )

    for e in payload.edges:
        from_pd = pd_map.get(e.from_department_id)
        to_pd = pd_map.get(e.to_department_id)
        if from_pd and to_pd:
            session.add(
                WorkstreamEdge(
                    org_id=org_id,
                    project_id=project.id,
                    from_pd_id=from_pd,
                    to_pd_id=to_pd,
                    kind=e.kind,
                )
            )

    session.refresh(project)
    return project


def project_stats(session: Session, project_id: uuid.UUID) -> dict[str, int]:
    tasks = session.exec(select(Task).where(Task.project_id == project_id)).all()
    total = len(tasks)
    done = sum(1 for t in tasks if t.status == TaskStatus.done)
    progress = round(100.0 * done / total) if total else 0
    return {"total": total, "done": done, "progress": int(progress)}


def workstream_stats(session: Session, pd_id: uuid.UUID) -> dict[str, int]:
    tasks = session.exec(
        select(Task).where(Task.project_department_id == pd_id)
    ).all()
    total = len(tasks)
    done = sum(1 for t in tasks if t.status == TaskStatus.done)
    open_ = total - done
    progress = round(100.0 * done / total) if total else 0
    return {"total": total, "done": done, "open": open_, "progress": int(progress)}


def get_gate_queue(session: Session, org_id: uuid.UUID) -> list[dict]:
    from app.models import Department

    gates = session.exec(
        select(Handoff).where(
            Handoff.org_id == org_id,
            Handoff.kind == HandoffKind.approval,
            Handoff.status == HandoffStatus.pending,
        )
    ).all()
    projects = {
        p.id: p
        for p in session.exec(select(Project).where(Project.org_id == org_id)).all()
    }
    depts = {
        d.id: d
        for d in session.exec(select(Department).where(Department.org_id == org_id)).all()
    }
    return [
        {
            "id": str(g.id),
            "title": g.title,
            "project_id": str(g.project_id) if g.project_id else None,
            "project_key": projects[g.project_id].key if g.project_id and g.project_id in projects else "",
            "dept_name": depts[g.to_department_id].name if g.to_department_id in depts else "",
        }
        for g in gates
    ]
