from fastapi import APIRouter

from app.api.routes import (
    departments,
    handoffs,
    login,
    me,
    notifications,
    organization,
    private,
    projects,
    roles,
    search,
    setup,
    tasks,
    users,
    utils,
)
from app.core.config import settings

api_router = APIRouter()
api_router.include_router(login.router)
api_router.include_router(users.router)
api_router.include_router(me.router)
api_router.include_router(organization.router)
api_router.include_router(roles.router)
api_router.include_router(departments.router)
api_router.include_router(projects.router)
api_router.include_router(tasks.router)
api_router.include_router(handoffs.router)
api_router.include_router(notifications.router)
api_router.include_router(search.router)
api_router.include_router(setup.router)
api_router.include_router(utils.router)

if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
