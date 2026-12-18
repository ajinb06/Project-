from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.models.telemetry import (
    AgentRecord,
    AuditLog,
    Incident,
    InvestigationRecord,
    NetworkEdge,
    NetworkNode,
    ReportJob,
    SecurityAlert,
    SecurityEvent,
    SocNotification,
)


def time_range_to_delta(time_range: Optional[str]) -> Optional[timedelta]:
    mapping = {
        "1H": timedelta(hours=1),
        "6H": timedelta(hours=6),
        "24H": timedelta(hours=24),
        "7D": timedelta(days=7),
    }
    if not time_range:
        return None
    return mapping.get(time_range.upper())


def list_alerts(
    db: Session,
    search: Optional[str] = None,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    time_range: Optional[str] = None,
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[SecurityAlert], int]:
    stmt = select(SecurityAlert)

    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                SecurityAlert.id.ilike(pattern),
                SecurityAlert.source_ip.ilike(pattern),
                SecurityAlert.destination_ip.ilike(pattern),
                SecurityAlert.threat_type.ilike(pattern),
                SecurityAlert.sensor.ilike(pattern),
            )
        )

    if severity and severity != "all":
        stmt = stmt.where(SecurityAlert.severity == severity)
    if status and status != "all":
        stmt = stmt.where(SecurityAlert.status == status)

    delta = time_range_to_delta(time_range)
    if delta is not None:
        cutoff = datetime.now(timezone.utc) - delta
        stmt = stmt.where(SecurityAlert.timestamp >= cutoff)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    offset = max(page - 1, 0) * page_size
    items = list(
        db.scalars(
            stmt.order_by(SecurityAlert.timestamp.desc()).offset(offset).limit(page_size)
        )
    )
    return items, int(total)


def list_incidents(
    db: Session,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[Incident], int]:
    stmt = select(Incident)
    if severity and severity != "all":
        stmt = stmt.where(Incident.severity == severity)
    if status and status != "all":
        stmt = stmt.where(Incident.status == status)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    offset = max(page - 1, 0) * page_size
    items = list(
        db.scalars(
            stmt.order_by(Incident.updated_at.desc()).offset(offset).limit(page_size)
        )
    )
    return items, int(total)


def get_incident(db: Session, incident_id: str) -> Optional[Incident]:
    return db.scalar(select(Incident).where(Incident.id == incident_id))


def get_investigation(db: Session, incident_id: str) -> Optional[InvestigationRecord]:
    return db.scalar(
        select(InvestigationRecord).where(InvestigationRecord.incident_id == incident_id)
    )


def list_agents(db: Session) -> List[AgentRecord]:
    return list(db.scalars(select(AgentRecord).order_by(AgentRecord.name.asc())))


def list_network_nodes(db: Session) -> List[NetworkNode]:
    return list(db.scalars(select(NetworkNode).order_by(NetworkNode.suspicious_flows.desc())))


def list_network_edges(db: Session) -> List[NetworkEdge]:
    return list(db.scalars(select(NetworkEdge)))


def list_notifications(db: Session) -> List[SocNotification]:
    return list(
        db.scalars(select(SocNotification).order_by(SocNotification.timestamp.desc()).limit(50))
    )


def mark_notification_read(db: Session, notification_id: str) -> bool:
    notif = db.scalar(select(SocNotification).where(SocNotification.id == notification_id))
    if notif is None:
        return False
    notif.read = True
    db.commit()
    return True


def mark_all_notifications_read(db: Session) -> int:
    result = db.execute(
        update(SocNotification).where(SocNotification.read.is_(False)).values(read=True)
    )
    db.commit()
    return int(result.rowcount or 0)


def list_audit_logs(
    db: Session,
    actor_type: Optional[str] = None,
    outcome: Optional[str] = None,
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[AuditLog], int]:
    stmt = select(AuditLog)
    if actor_type and actor_type != "all":
        stmt = stmt.where(AuditLog.actor_type == actor_type)
    if outcome and outcome != "all":
        stmt = stmt.where(AuditLog.outcome == outcome)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    offset = max(page - 1, 0) * page_size
    items = list(
        db.scalars(stmt.order_by(AuditLog.timestamp.desc()).offset(offset).limit(page_size))
    )
    return items, int(total)


def create_audit_log(db: Session, entry: AuditLog) -> AuditLog:
    db.add(entry)
    db.flush()
    return entry


def list_report_jobs(db: Session) -> List[ReportJob]:
    return list(db.scalars(select(ReportJob).order_by(ReportJob.created_at.desc())))


def list_events_since(db: Session, since: datetime) -> List[SecurityEvent]:
    return list(
        db.scalars(
            select(SecurityEvent)
            .where(SecurityEvent.event_timestamp >= since)
            .order_by(SecurityEvent.event_timestamp.asc())
        )
    )


def list_alerts_since(db: Session, since: datetime) -> List[SecurityAlert]:
    return list(
        db.scalars(
            select(SecurityAlert)
            .where(SecurityAlert.timestamp >= since)
            .order_by(SecurityAlert.timestamp.asc())
        )
    )


def list_all_incidents(db: Session) -> List[Incident]:
    return list(db.scalars(select(Incident)))
