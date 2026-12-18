from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.telemetry import NetworkSecuritySummarySchema, TopologyGraphDataSchema
from app.services import soc_service

router = APIRouter(prefix="/network", tags=["Network"])


@router.get("/summary", response_model=NetworkSecuritySummarySchema)
def read_network_summary(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> NetworkSecuritySummarySchema:
    return soc_service.get_network_summary(db)


@router.get("/topology", response_model=TopologyGraphDataSchema)
def read_network_topology(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> TopologyGraphDataSchema:
    return soc_service.get_network_topology(db)
