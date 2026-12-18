from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.common import PaginatedResponseSchema
from app.schemas.telemetry import SecurityAlertSchema
from app.services import soc_service

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=PaginatedResponseSchema[SecurityAlertSchema])
def list_alerts(
    search: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    time_range: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> PaginatedResponseSchema[SecurityAlertSchema]:
    return soc_service.list_alerts_paginated(
        db,
        search=search,
        severity=severity,
        status=status,
        time_range=time_range,
        page=page,
        page_size=page_size,
    )
