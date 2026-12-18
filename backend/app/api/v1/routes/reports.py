from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.deps import require_permission
from app.core.rbac import AuthenticatedPrincipal, Permissions
from app.db.session import get_db
from app.schemas.telemetry import (
    ReportGenerateRequestSchema,
    ReportGenerateResponseSchema,
    ReportJobSchema,
    ReportTemplateSchema,
)
from app.services import soc_service

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("", response_model=List[ReportJobSchema])
def list_reports(
    db: Session = Depends(get_db),
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> List[ReportJobSchema]:
    return soc_service.list_reports(db)


@router.get("/templates", response_model=List[ReportTemplateSchema])
def list_report_templates(
    _: AuthenticatedPrincipal = Depends(require_permission(Permissions.TELEMETRY_READ)),
) -> List[ReportTemplateSchema]:
    return soc_service.get_report_templates()


@router.post("/generate", response_model=ReportGenerateResponseSchema)
def generate_report(
    payload: ReportGenerateRequestSchema,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(
        require_permission(Permissions.REPORTS_GENERATE)
    ),
) -> ReportGenerateResponseSchema:
    return soc_service.generate_report(
        db,
        template_id=payload.template_id,
        principal=principal,
    )
