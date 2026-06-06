import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Department,
    Handoff,
    Project,
    ProjectCreatePayload,
    ProjectDepartment,
    ProjectDepartmentPublic,
    ProjectDetail,
    ProjectPublic,
    ProjectsDashboard,
    ProjectUpdate,
    WorkstreamEdge,
    WorkstreamEdgePublic,
)
from app.models.enums import HandoffKind, HandoffStatus, ProjectHealth, WorkstreamStatus
from app.services import authorization as authz
from app.services.permissions import require_org
from app.services.projects import create_project, get_gate_queue, project_stats, workstream_stats

router = APIRouter(prefix="/projects", tags=["projects"])


def _project_public(
    session: SessionDep, project: Project, *, enrich: bool = True
) -> ProjectPublic:
    stats = project_stats(session, project.id)
    pub = ProjectPublic.model_validate(project)
    pub.progress = stats["progress"]

    if not enrich:
        return pub

    pds = session.exec(
        select(ProjectDepartment).where(
            ProjectDepartment.project_id == project.id,
            ProjectDepartment.is_milestone.is_(False),  # type: ignore
        )
    ).all()
    depts = {
        d.id: d
        for d in session.exec(
            select(Department).where(Department.org_id == project.org_id)
        ).all()
    }
    pub.departments = [
        {
            "id": str(d.id),
            "name": depts[d.department_id].name if d.department_id in depts else "",
            "color": depts[d.department_id].color if d.department_id in depts else "",
            "icon": depts[d.department_id].icon if d.department_id in depts else "",
        }
        for d in pds
        if d.department_id
    ]

    gates = session.exec(
        select(Handoff).where(
            Handoff.project_id == project.id,
            Handoff.kind == HandoffKind.approval,
            Handoff.status == HandoffStatus.pending,
        )
    ).all()
    pub.pending_gate_count = len(gates)
    if gates:
        g = gates[0]
        pub.next_gate = {
            "title": g.title,
            "dept_name": depts[g.to_department_id].name
            if g.to_department_id in depts
            else "",
        }

    bottleneck = next(
        (pd for pd in pds if pd.status in (WorkstreamStatus.blocked, WorkstreamStatus.waiting)),
        None,
    )
    if bottleneck and bottleneck.department_id in depts:
        pub.bottleneck = {"name": depts[bottleneck.department_id].name}

    return pub


def _accessible_projects(session: SessionDep, current_user, org_id: uuid.UUID) -> list[Project]:
    projects = session.exec(
        select(Project).where(Project.org_id == org_id).order_by(Project.created_at)
    ).all()
    if authz.has_org_permission(session, current_user, "projects.view_all"):
        return list(projects)
    dept_ids = authz.get_user_department_ids(session, current_user)
    if not dept_ids:
        return []
    accessible: list[Project] = []
    for project in projects:
        pds = session.exec(
            select(ProjectDepartment).where(
                ProjectDepartment.project_id == project.id,
                ProjectDepartment.department_id.in_(dept_ids),  # type: ignore
            )
        ).first()
        if pds:
            accessible.append(project)
    return accessible


@router.get("/dashboard", response_model=ProjectsDashboard)
def projects_dashboard(session: SessionDep, current_user: CurrentUser) -> Any:
    org_id = require_org(current_user)
    if not authz.has_org_permission(session, current_user, "portfolio.view"):
        authz.require_org_permission(session, current_user, "projects.view_all")
    projects = _accessible_projects(session, current_user, org_id)
    enriched = [_project_public(session, p) for p in projects]
    gate_queue = (
        get_gate_queue(session, org_id)
        if authz.has_org_permission(session, current_user, "portfolio.view")
        else []
    )
    at_risk = [p for p in enriched if p.health != ProjectHealth.on_track]
    return ProjectsDashboard(projects=enriched, gate_queue=gate_queue, at_risk=at_risk)


@router.post("/", response_model=ProjectPublic)
def create_new_project(
    session: SessionDep, current_user: CurrentUser, body: ProjectCreatePayload
) -> Any:
    authz.require_org_permission(session, current_user, "projects.create")
    try:
        project = create_project(session, current_user, body)
        session.commit()
        session.refresh(project)
        return _project_public(session, project)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e)) from e


@router.get("/by-key/{key}", response_model=ProjectDetail)
def get_project_by_key(
    session: SessionDep, current_user: CurrentUser, key: str
) -> Any:
    org_id = require_org(current_user)
    project = session.exec(
        select(Project).where(Project.org_id == org_id, Project.key == key.upper())
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if not authz.has_org_permission(session, current_user, "projects.view_all"):
        dept_ids = authz.get_user_department_ids(session, current_user)
        has_access = session.exec(
            select(ProjectDepartment).where(
                ProjectDepartment.project_id == project.id,
                ProjectDepartment.department_id.in_(dept_ids),  # type: ignore
            )
        ).first()
        if not has_access:
            raise HTTPException(status_code=403, detail="No access")

    pds = session.exec(
        select(ProjectDepartment)
        .where(ProjectDepartment.project_id == project.id)
        .order_by(ProjectDepartment.stage_index)
    ).all()
    edges = session.exec(
        select(WorkstreamEdge).where(WorkstreamEdge.project_id == project.id)
    ).all()
    depts = {
        d.id: d
        for d in session.exec(select(Department).where(Department.org_id == org_id)).all()
    }

    nodes: list[ProjectDepartmentPublic] = []
    for pd in pds:
        ws = workstream_stats(session, pd.id)
        dept = depts.get(pd.department_id) if pd.department_id else None
        nodes.append(
            ProjectDepartmentPublic(
                id=pd.id,
                project_id=pd.project_id,
                department_id=pd.department_id,
                lead_id=pd.lead_id,
                status=pd.status,
                stage_index=pd.stage_index,
                parallel_group=pd.parallel_group,
                is_milestone=pd.is_milestone,
                milestone_label=pd.milestone_label,
                milestone_date=pd.milestone_date,
                department={
                    "id": str(dept.id),
                    "name": dept.name,
                    "color": dept.color,
                    "icon": dept.icon,
                }
                if dept
                else None,
                progress=ws["progress"],
                open=ws["open"],
            )
        )

    return ProjectDetail(
        project=_project_public(session, project),
        nodes=nodes,
        edges=[WorkstreamEdgePublic.model_validate(e) for e in edges],
    )


@router.patch("/{project_id}", response_model=ProjectPublic)
def update_project(
    session: SessionDep,
    current_user: CurrentUser,
    project_id: uuid.UUID,
    body: ProjectUpdate,
) -> Any:
    authz.require_org_permission(session, current_user, "projects.manage")
    project = session.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    project.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(project)
    session.commit()
    session.refresh(project)
    return _project_public(session, project)
