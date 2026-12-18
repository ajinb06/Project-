from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SecurityEvent(Base):
    __tablename__ = "security_events"
    __table_args__ = (
        UniqueConstraint("source_system", "external_event_id", name="uq_event_source_external_id"),
        UniqueConstraint("event_hash", name="uq_event_hash"),
        Index("ix_security_events_timestamp", "event_timestamp"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    source_system: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    external_event_id: Mapped[str] = mapped_column(String(128), nullable=False)
    event_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    event_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ingested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    sensor: Mapped[str] = mapped_column(String(128), nullable=False)
    rule_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    rule_level: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    threat_type: Mapped[str] = mapped_column(String(255), nullable=False)
    source_ip: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    destination_ip: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    destination_port: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    protocol: Mapped[str] = mapped_column(String(16), nullable=False, default="TCP")
    is_suspicious: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_blocked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False, default="verified_telemetry")
    raw_payload: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)


class IngestionFailureLog(Base):
    __tablename__ = "ingestion_failure_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_system: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    error_code: Mapped[str] = mapped_column(String(64), nullable=False)
    error_message: Mapped[str] = mapped_column(Text, nullable=False)
    raw_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    affected_asset: Mapped[str] = mapped_column(String(150), nullable=False)
    asset_ip: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    assigned_agent: Mapped[str] = mapped_column(String(120), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    mitre_tactic: Mapped[str] = mapped_column(String(120), nullable=False)
    correlated_alerts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correlation_key: Mapped[Optional[str]] = mapped_column(String(180), nullable=True, index=True)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False, default="verified_telemetry")

    alerts: Mapped[List["SecurityAlert"]] = relationship(back_populates="incident")
    investigation: Mapped[Optional["InvestigationRecord"]] = relationship(
        back_populates="incident",
        uselist=False,
        cascade="all, delete-orphan",
    )


class SecurityAlert(Base):
    __tablename__ = "security_alerts"
    __table_args__ = (
        Index("ix_security_alerts_timestamp", "timestamp"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    source_ip: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    destination_ip: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    destination_port: Mapped[int] = mapped_column(Integer, nullable=False)
    protocol: Mapped[str] = mapped_column(String(16), nullable=False)
    threat_type: Mapped[str] = mapped_column(String(255), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    sensor: Mapped[str] = mapped_column(String(120), nullable=False)
    confidence: Mapped[int] = mapped_column(Integer, nullable=False)
    assigned_agent: Mapped[str] = mapped_column(String(120), nullable=False)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False, default="verified_telemetry")

    source_event_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("security_events.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,
    )
    incident_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("incidents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    incident: Mapped[Optional[Incident]] = relationship(back_populates="alerts")


class InvestigationRecord(Base):
    __tablename__ = "investigation_records"

    incident_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("incidents.id", ondelete="CASCADE"),
        primary_key=True,
    )
    provenance: Mapped[str] = mapped_column(String(32), nullable=False, default="verified_telemetry")
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    analyst_approval_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    containment_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="pending_analyst_approval",
    )
    evidence_refs: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)

    incident: Mapped[Incident] = relationship(back_populates="investigation")
    steps: Mapped[List["InvestigationStep"]] = relationship(
        back_populates="investigation",
        order_by="InvestigationStep.step_order",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class InvestigationStep(Base):
    __tablename__ = "investigation_steps"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    incident_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("investigation_records.incident_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    stage: Mapped[str] = mapped_column(String(32), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    agent_name: Mapped[str] = mapped_column(String(120), nullable=False)
    confidence: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False, default="verified_telemetry")
    requires_analyst_approval: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    investigation: Mapped[InvestigationRecord] = relationship(back_populates="steps")


class AgentRecord(Base):
    __tablename__ = "agents"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    code_name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    role: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="unavailable")
    current_task: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    throughput_per_min: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    avg_latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    last_heartbeat: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class NetworkNode(Base):
    __tablename__ = "network_nodes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    hostname: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    ip: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    segment: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(100), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(32), nullable=False, default="server")
    state: Mapped[str] = mapped_column(String(24), nullable=False, default="healthy")
    active_connections: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    suspicious_flows: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class NetworkEdge(Base):
    __tablename__ = "network_edges"
    __table_args__ = (
        UniqueConstraint("source_node_id", "target_node_id", "protocol", name="uq_network_edge"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    source_node_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("network_nodes.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_node_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("network_nodes.id", ondelete="CASCADE"),
        nullable=False,
    )
    protocol: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    suspicious: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class SocNotification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    route: Mapped[str] = mapped_column(String(120), nullable=False, default="/alerts")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_timestamp", "timestamp"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    actor: Mapped[str] = mapped_column(String(150), nullable=False)
    actor_type: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    action: Mapped[str] = mapped_column(String(255), nullable=False)
    target: Mapped[str] = mapped_column(String(200), nullable=False)
    outcome: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class ReportJob(Base):
    __tablename__ = "report_jobs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    template_id: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    format: Mapped[str] = mapped_column(String(16), nullable=False)
    scope: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    requested_by: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    payload_summary: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
