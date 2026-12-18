from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.common import PaginatedResponseSchema
from app.schemas.telemetry import AiAgentInfoSchema
from app.services import soc_service

router = APIRouter(prefix="/agents", tags=["Agents"])


@router.get("", response_model=PaginatedResponseSchema[AiAgentInfoSchema])
def list_agents(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> PaginatedResponseSchema[AiAgentInfoSchema]:
    return soc_service.list_agents_paginated(db)
