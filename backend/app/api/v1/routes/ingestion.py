from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission, verify_ingestion_access
from app.core.config import get_settings
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.ingestion import (
    IngestionResultSummary,
    IngestionService,
    WazuhApiClient,
    WazuhBatchIngestionRequest,
    WazuhStatusSummary,
)
from app.websocket import ws_manager

router = APIRouter(prefix="/ingestion", tags=["Telemetry Ingestion"])


@router.get("/wazuh/status", response_model=WazuhStatusSummary)
def get_wazuh_status(
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> WazuhStatusSummary:
    client = WazuhApiClient(get_settings())
    return client.check_status()


@router.post("/wazuh/events", response_model=IngestionResultSummary)
async def ingest_wazuh_events(
    payload: WazuhBatchIngestionRequest,
    db: Session = Depends(get_db),
    _: str = Depends(verify_ingestion_access),
) -> IngestionResultSummary:
    service = IngestionService()
    result = service.ingest_wazuh_batch(db, payload.events)
    if result.alerts_created > 0 or result.incidents_created > 0:
        await ws_manager.broadcast(
            "telemetry.ingested",
            {
                "ingested": result.ingested,
                "alertsCreated": result.alerts_created,
                "incidentsCreated": result.incidents_created,
            },
        )
    return result
