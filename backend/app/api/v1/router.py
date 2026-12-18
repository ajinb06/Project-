from fastapi import APIRouter

from app.api.v1.routes import (
    agents,
    alerts,
    analytics,
    audit,
    auth,
    incidents,
    ingestion,
    network,
    notifications,
    reports,
    search,
    ws,
)

api_v1_router = APIRouter()
api_v1_router.include_router(auth.router)
api_v1_router.include_router(analytics.router)
api_v1_router.include_router(alerts.router)
api_v1_router.include_router(incidents.router)
api_v1_router.include_router(agents.router)
api_v1_router.include_router(network.router)
api_v1_router.include_router(audit.router)
api_v1_router.include_router(reports.router)
api_v1_router.include_router(notifications.router)
api_v1_router.include_router(search.router)
api_v1_router.include_router(ingestion.router)
api_v1_router.include_router(ws.router)
