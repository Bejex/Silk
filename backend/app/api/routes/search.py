from typing import Any

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, SessionDep
from app.models import SearchResult, SearchResultsPublic
from app.services.search import search_everything

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/", response_model=SearchResultsPublic)
def global_search(
    session: SessionDep,
    current_user: CurrentUser,
    q: str = Query(min_length=1),
) -> Any:
    results = search_everything(session, current_user, q)
    return SearchResultsPublic(
        data=[SearchResult.model_validate(r) for r in results]
    )
