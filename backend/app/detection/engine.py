from dataclasses import dataclass
from datetime import timedelta
from typing import Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.detection.rules import (
    build_correlation_key,
    classify_severity,
    map_mitre_tactic,
    match_iocs,
    should_create_alert,
)
from app.models.telemetry import (
    AuditLog,
    Incident,
    InvestigationRecord,
    InvestigationStep,
    SecurityAlert,
    SecurityEvent,
    SocNotification,
)


SEVERITY_RANK = {"low": 1, "medium": 2, "high": 3, "critical": 4}


@dataclass(frozen=True)
class DetectionOutcome:
    alert_created: bool
    alert: Optional[SecurityAlert]
    incident_created: bool
    incident: Optional[Incident]


class DetectionEngine:
    """
    Deterministic, rule-based detection & alert correlation engine.
    Separated cleanly from HTTP routes; never executes autonomous containment.
    """

    def process_event(self, db: Session, event: SecurityEvent) -> DetectionOutcome:
        existing_alert = db.scalar(
            select(SecurityAlert).where(SecurityAlert.source_event_id == event.id)
        )
        if existing_alert is not None:
            return DetectionOutcome(
                alert_created=False,
                alert=existing_alert,
                incident_created=False,
                incident=None,
            )

        ioc_match = match_iocs(
            source_ip=event.source_ip,
            destination_ip=event.destination_ip,
            destination_port=event.destination_port,
            threat_type=event.threat_type,
        )

        if not should_create_alert(event.rule_level, event.is_suspicious, ioc_match):
            return DetectionOutcome(
                alert_created=False,
                alert=None,
                incident_created=False,
                incident=None,
            )

        severity, confidence = classify_severity(
            rule_level=event.rule_level,
            threat_type=event.threat_type,
            ioc_match=ioc_match,
        )

        alert_id = f"ALT-{uuid.uuid4().hex[:8].upper()}"
        alert = SecurityAlert(
            id=alert_id,
            timestamp=event.event_timestamp,
            source_ip=event.source_ip,
            destination_ip=event.destination_ip,
            destination_port=event.destination_port,
            protocol=event.protocol,
            threat_type=event.threat_type,
            severity=severity,
            status="contained" if event.is_blocked else "open",
            sensor=event.sensor,
            confidence=confidence,
            assigned_agent="Detection Engine (Rule-Based)",
            provenance="verified_telemetry",
            source_event_id=event.id,
        )
        db.add(alert)
        db.flush()

        incident_created, incident = self._correlate_alert(db, alert, ioc_match.reason)
        return DetectionOutcome(
            alert_created=True,
            alert=alert,
            incident_created=incident_created,
            incident=incident,
        )

    def _correlate_alert(
        self,
        db: Session,
        alert: SecurityAlert,
        ioc_reason: Optional[str],
    ) -> tuple[bool, Optional[Incident]]:
        settings = get_settings()
        tactic = map_mitre_tactic(alert.threat_type, alert.destination_port)
        correlation_key = build_correlation_key(alert.destination_ip, tactic)
        window_start = alert.timestamp - timedelta(
            minutes=settings.detection_correlation_window_minutes
        )

        # Look for an open/non-mitigated incident sharing the correlation key
        existing_incident = db.scalar(
            select(Incident)
            .where(
                Incident.correlation_key == correlation_key,
                Incident.status != "mitigated",
                Incident.updated_at >= window_start,
            )
            .order_by(Incident.updated_at.desc())
        )

        if existing_incident is not None:
            alert.incident_id = existing_incident.id
            existing_incident.correlated_alerts += 1
            existing_incident.updated_at = max(existing_incident.updated_at, alert.timestamp)
            if SEVERITY_RANK.get(alert.severity, 1) > SEVERITY_RANK.get(
                existing_incident.severity, 1
            ):
                existing_incident.severity = alert.severity
            if existing_incident.investigation is not None:
                refs = list(existing_incident.investigation.evidence_refs or [])
                if alert.id not in refs:
                    refs.append(alert.id)
                    existing_incident.investigation.evidence_refs = refs
            db.flush()
            return False, existing_incident

        # Find prior uncorrelated alerts in the correlation window
        candidate_alerts = list(
            db.scalars(
                select(SecurityAlert).where(
                    SecurityAlert.destination_ip == alert.destination_ip,
                    SecurityAlert.incident_id.is_(None),
                    SecurityAlert.timestamp >= window_start,
                )
            )
        )
        matching_alerts = [
            cand
            for cand in candidate_alerts
            if build_correlation_key(cand.destination_ip, map_mitre_tactic(cand.threat_type, cand.destination_port))
            == correlation_key
        ]

        should_open_incident = (
            alert.severity == "critical"
            or len(matching_alerts) >= settings.detection_incident_alert_threshold
        )
        if not should_open_incident:
            return False, None

        incident_id = f"INC-{alert.timestamp.strftime('%Y')}-{uuid.uuid4().hex[:6].upper()}"
        max_sev = max(
            (a.severity for a in matching_alerts),
            key=lambda s: SEVERITY_RANK.get(s, 1),
            default=alert.severity,
        )

        incident = Incident(
            id=incident_id,
            title=f"{alert.threat_type} targeting {alert.destination_ip}",
            severity=max_sev,
            affected_asset=alert.sensor,
            asset_ip=alert.destination_ip,
            status="investigating",
            assigned_agent="Correlation Engine (Rule-Based)",
            updated_at=alert.timestamp,
            mitre_tactic=tactic,
            correlated_alerts=len(matching_alerts),
            correlation_key=correlation_key,
            provenance="verified_telemetry",
        )
        db.add(incident)
        db.flush()

        for corr_alert in matching_alerts:
            corr_alert.incident_id = incident.id

        evidence_ids = [a.id for a in matching_alerts]
        investigation = InvestigationRecord(
            incident_id=incident.id,
            provenance="verified_telemetry",
            summary=(
                f"Rule-based correlation grouped {len(matching_alerts)} verified alert(s) "
                f"targeting {alert.destination_ip} under {tactic}."
            ),
            analyst_approval_required=True,
            containment_status="pending_analyst_approval",
            evidence_refs=evidence_ids,
        )
        db.add(investigation)
        db.flush()

        step1 = InvestigationStep(
            id=f"step-{uuid.uuid4().hex[:8]}",
            incident_id=incident.id,
            step_order=1,
            title="1. Rule-Based Event Detection",
            stage="detection",
            summary=(
                f"Sensor {alert.sensor} reported {alert.threat_type} from "
                f"{alert.source_ip} to {alert.destination_ip}:{alert.destination_port}."
            ),
            agent_name="Detection Engine (Rule-Based)",
            confidence=alert.confidence,
            provenance="verified_telemetry",
            requires_analyst_approval=False,
        )
        step2 = InvestigationStep(
            id=f"step-{uuid.uuid4().hex[:8]}",
            incident_id=incident.id,
            step_order=2,
            title="2. Deterministic Alert Correlation",
            stage="correlation",
            summary=(
                ioc_reason
                or f"Correlated {len(matching_alerts)} alert(s) within {settings.detection_correlation_window_minutes}m window."
            ),
            agent_name="Correlation Engine (Rule-Based)",
            confidence=alert.confidence,
            provenance="verified_telemetry",
            requires_analyst_approval=False,
        )
        step3 = InvestigationStep(
            id=f"step-{uuid.uuid4().hex[:8]}",
            incident_id=incident.id,
            step_order=3,
            title="3. Containment Authorization Gate",
            stage="containment",
            summary=(
                "No autonomous containment executed. Explicit analyst authorization is required "
                "before transitioning containment status."
            ),
            agent_name="Analyst Policy Gate",
            confidence=None,
            provenance="verified_telemetry",
            requires_analyst_approval=True,
        )
        db.add_all([step1, step2, step3])

        notification = SocNotification(
            id=f"notif-{uuid.uuid4().hex[:8]}",
            title=f"New {max_sev.capitalize()} Incident: {incident.id}",
            description=f"{incident.title} ({len(matching_alerts)} correlated alert(s)).",
            severity=max_sev,
            timestamp=alert.timestamp,
            read=False,
            route=f"/investigation?incidentId={incident.id}",
        )
        audit = AuditLog(
            id=f"AUD-{uuid.uuid4().hex[:6].upper()}",
            timestamp=alert.timestamp,
            actor="Detection & Correlation Engine",
            actor_type="system",
            action=f"Created incident from {len(matching_alerts)} correlated alert(s)",
            target=incident.id,
            outcome="warning" if max_sev in ("critical", "high") else "success",
            details=f"Correlation key: {correlation_key}",
        )
        db.add_all([notification, audit])
        db.flush()
        return True, incident
