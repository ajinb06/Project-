from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.common import PaginatedResponseSchema
from app.schemas.telemetry import (
    IncidentInvestigationRecordSchema,
    IncidentSchema,
    IncidentStatusUpdateRequestSchema,
)
from app.services import soc_service
from app.websocket import ws_manager

router = APIRouter(prefix="/incidents", tags=["Incidents"])


@router.get("", response_model=PaginatedResponseSchema[IncidentSchema])
def list_incidents(
    severity: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> PaginatedResponseSchema[IncidentSchema]:
    return soc_service.list_incidents_paginated(
        db,
        severity=severity,
        status=status,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{incident_id}/investigation",
    response_model=Optional[IncidentInvestigationRecordSchema],
)
def read_incident_investigation(
    incident_id: str,
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> Optional[IncidentInvestigationRecordSchema]:
    return soc_service.get_incident_investigation(db, incident_id=incident_id)


@router.patch("/{incident_id}/status", response_model=IncidentSchema)
async def update_incident_status(
    incident_id: str,
    payload: IncidentStatusUpdateRequestSchema,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(
        require_permission(Permissions.INCIDENTS_AUTHORIZE_CONTAINMENT)
    ),
) -> IncidentSchema:
    updated = soc_service.transition_incident_status(
        db,
        incident_id=incident_id,
        payload=payload,
        principal=principal,
    )
    await ws_manager.broadcast(
        "incident.updated",
        updated.model_dump(by_alias=True),
    )
    return updated
