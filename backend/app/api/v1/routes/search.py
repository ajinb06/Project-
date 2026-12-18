from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.telemetry import GlobalSearchResultSchema
from app.services import soc_service

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("", response_model=List[GlobalSearchResultSchema])
def search_soc_telemetry(
    q: str = Query(default="", min_length=0),
    limit: int = Query(default=8, ge=1, le=50),
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> List[GlobalSearchResultSchema]:
    return soc_service.search_telemetry(db, query=q, limit=limit)
