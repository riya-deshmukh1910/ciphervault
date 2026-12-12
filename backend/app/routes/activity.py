from typing import Annotated, Literal

from fastapi import APIRouter, Query

from app.dependencies import CurrentUser, DbSession
from app.schemas.activity import ActivityItem, DashboardStats
from app.services import activity_service

history_router = APIRouter(prefix="/api/history", tags=["History"])
dashboard_router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@history_router.get("", response_model=list[ActivityItem])
def get_history(
    current_user: CurrentUser,
    db: DbSession,
    q: Annotated[str | None, Query(max_length=100, description="Search file name or details")] = None,
    category: Annotated[Literal["text", "image", "sharing", "analysis"] | None, Query()] = None,
    status: Annotated[Literal["success", "failed"] | None, Query()] = None,
):
    """The signed-in user's activity, newest first (max 200 items)."""
    return activity_service.list_history(db, current_user.id, q=q, category=category, status=status)


@dashboard_router.get("/stats", response_model=DashboardStats)
def get_stats(current_user: CurrentUser, db: DbSession):
    """Dashboard numbers, computed from the signed-in user's real database records."""
    return activity_service.dashboard_stats(db, current_user.id)
