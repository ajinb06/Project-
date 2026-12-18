from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.errors import AppError
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.repositories import soc_repo
from app.schemas.common import PaginatedResponseSchema
from app.schemas.telemetry import SocNotificationSchema
from app.services import soc_service

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=PaginatedResponseSchema[SocNotificationSchema])
def list_notifications(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> PaginatedResponseSchema[SocNotificationSchema]:
    return soc_service.list_notifications_paginated(db)


@router.patch("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(
    notification_id: str,
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> Response:
    found = soc_repo.mark_notification_read(db, notification_id)
    if not found:
        raise AppError(
            code="NOTIFICATION_NOT_FOUND",
            message=f"Notification {notification_id} was not found.",
            status_code=404,
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> Response:
    soc_repo.mark_all_notifications_read(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
