from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.common import TimeRangeOption
from app.schemas.telemetry import OverviewAnalyticsPayloadSchema
from app.services import soc_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=OverviewAnalyticsPayloadSchema)
def read_overview_analytics(
    time_range: TimeRangeOption = Query(default="24H"),
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> OverviewAnalyticsPayloadSchema:
    return soc_service.get_overview_analytics(db, time_range=time_range)
