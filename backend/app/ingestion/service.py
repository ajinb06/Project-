import json
import uuid
from typing import Any, Dict, List

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.detection import DetectionEngine
from app.ingestion.normalizer import normalize_wazuh_alert
from app.ingestion.schemas import IngestionResultSummary
from app.models.telemetry import IngestionFailureLog, SecurityEvent


class IngestionService:
    """
    Validates, deduplicates, stores, and runs rule-based detection on incoming
    security telemetry events. Logs failures without dropping batch execution.
    """

    def __init__(self, detection_engine: DetectionEngine | None = None) -> None:
        self._detection_engine = detection_engine or DetectionEngine()

    def ingest_wazuh_batch(
        self,
        db: Session,
        raw_events: List[Dict[str, Any]],
    ) -> IngestionResultSummary:
        ingested = 0
        duplicates = 0
        failed = 0
        alerts_created = 0
        incidents_created = 0

        for raw in raw_events:
            try:
                normalized = normalize_wazuh_alert(raw)
            except (ValidationError, ValueError, TypeError) as exc:
                failed += 1
                db.add(
                    IngestionFailureLog(
                        source_system="wazuh",
                        error_code="VALIDATION_ERROR",
                        error_message=str(exc),
                        raw_excerpt=json.dumps(raw, default=str)[:2000],
                    )
                )
                db.flush()
                continue

            existing = db.scalar(
                select(SecurityEvent).where(
                    (
                        (SecurityEvent.source_system == normalized.source_system)
                        & (SecurityEvent.external_event_id == normalized.external_event_id)
                    )
                    | (SecurityEvent.event_hash == normalized.event_hash)
                )
            )
            if existing is not None:
                duplicates += 1
                continue

            event_row = SecurityEvent(
                id=f"EVT-{uuid.uuid4().hex[:10].upper()}",
                source_system=normalized.source_system,
                external_event_id=normalized.external_event_id,
                event_hash=normalized.event_hash,
                event_timestamp=normalized.event_timestamp,
                sensor=normalized.sensor,
                rule_id=normalized.rule_id,
                rule_level=normalized.rule_level,
                threat_type=normalized.threat_type,
                source_ip=normalized.source_ip,
                destination_ip=normalized.destination_ip,
                destination_port=normalized.destination_port,
                protocol=normalized.protocol,
                is_suspicious=normalized.is_suspicious,
                is_blocked=normalized.is_blocked,
                provenance="verified_telemetry",
                raw_payload=normalized.raw_payload,
            )
            db.add(event_row)
            db.flush()
            ingested += 1

            outcome = self._detection_engine.process_event(db, event_row)
            if outcome.alert_created:
                alerts_created += 1
            if outcome.incident_created:
                incidents_created += 1

        db.commit()
        return IngestionResultSummary(
            source_system="wazuh",
            received=len(raw_events),
            ingested=ingested,
            duplicates=duplicates,
            failed=failed,
            alerts_created=alerts_created,
            incidents_created=incidents_created,
        )
