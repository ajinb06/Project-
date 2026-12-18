from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.common import PaginatedResponseSchema
from app.schemas.telemetry import AuditLogEntrySchema
from app.services import soc_service

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])


@router.get("", response_model=PaginatedResponseSchema[AuditLogEntrySchema])
def list_audit_logs(
    actor_type: Optional[str] = Query(default=None),
    outcome: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> PaginatedResponseSchema[AuditLogEntrySchema]:
    return soc_service.list_audit_logs_paginated(
        db,
        actor_type=actor_type,
        outcome=outcome,
        page=page,
        page_size=page_size,
    )
