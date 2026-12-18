from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.detection import DetectionEngine, classify_severity, match_iocs
from app.ingestion import IngestionService, normalize_wazuh_alert
from app.models.telemetry import (
    AuditLog,
    Incident,
    IngestionFailureLog,
    InvestigationRecord,
    SecurityAlert,
    SecurityEvent,
    SocNotification,
)
from tests.conftest import make_user_and_headers


def test_wazuh_normalization_and_ioc_detection() -> None:
    raw = {
        "id": "wz-1001",
        "timestamp": "2026-12-05T11:30:00Z",
        "rule": {"id": "90012", "level": 13, "description": "C2 Beaconing Detected"},
        "agent": {"id": "001", "name": "prod-auth-gw-01", "ip": "10.24.18.42"},
        "data": {
            "srcip": "185.220.101.47",
            "dstip": "10.24.18.42",
            "dstport": "443",
            "protocol": "https",
        },
    }

    normalized = normalize_wazuh_alert(raw)
    assert normalized.external_event_id == "wz-1001"
    assert normalized.destination_port == 443
    assert normalized.protocol == "HTTPS"
    assert normalized.is_suspicious is True

    empty_port_norm = normalize_wazuh_alert({
        "id": "wz-1002",
        "timestamp": "2026-12-05T11:31:00Z",
        "rule": {"id": "5001", "level": 6, "description": "Suspicious host event"},
        "agent": {"name": "srv-01", "ip": "10.0.0.5"},
        "data": {"dstport": ""},
    })
    assert empty_port_norm.destination_port == 0

    ioc = match_iocs(
        normalized.source_ip,
        normalized.destination_ip,
        normalized.destination_port,
        normalized.threat_type,
    )
    assert ioc.matched is True
    severity, confidence = classify_severity(normalized.rule_level, normalized.threat_type, ioc)
    assert severity == "critical"
    assert confidence >= 88


def test_ingestion_deduplication_failure_logging_and_correlation(
    db_session: Session,
) -> None:
    service = IngestionService(DetectionEngine())

    valid_event = {
        "id": "wz-dup-1",
        "timestamp": "2026-12-05T12:00:00Z",
        "rule": {"id": "10010", "level": 12, "description": "Cobalt Strike C2 Beacon"},
        "agent": {"id": "002", "name": "prod-auth-gw-01", "ip": "10.24.18.42"},
        "data": {"srcip": "185.220.101.47", "dstip": "10.24.18.42", "dstport": 443},
    }
    malformed_event = {
        "id": "wz-bad-1",
        # Missing required timestamp and rule fields
        "agent": {"name": "broken-sensor"},
    }

    first_res = service.ingest_wazuh_batch(db_session, [valid_event, malformed_event])
    assert first_res.ingested == 1
    assert first_res.failed == 1
    assert first_res.duplicates == 0
    assert first_res.alerts_created == 1
    assert first_res.incidents_created == 1

    # Re-ingest identical valid event -> must deduplicate
    second_res = service.ingest_wazuh_batch(db_session, [valid_event])
    assert second_res.ingested == 0
    assert second_res.duplicates == 1
    assert second_res.alerts_created == 0

    assert len(list(db_session.scalars(select(SecurityEvent)))) == 1
    assert len(list(db_session.scalars(select(SecurityAlert)))) == 1
    assert len(list(db_session.scalars(select(IngestionFailureLog)))) == 1

    incidents = list(db_session.scalars(select(Incident)))
    assert len(incidents) == 1
    assert incidents[0].provenance == "verified_telemetry"

    investigation = db_session.scalar(
        select(InvestigationRecord).where(InvestigationRecord.incident_id == incidents[0].id)
    )
    assert investigation is not None
    assert investigation.analyst_approval_required is True
    assert investigation.containment_status == "pending_analyst_approval"
    assert len(investigation.steps) == 3
    assert len(list(db_session.scalars(select(SocNotification)))) == 1
    assert len(list(db_session.scalars(select(AuditLog)))) == 1


def test_wazuh_api_endpoints_and_honest_unconfigured_status(
    client: TestClient,
    db_session: Session,
) -> None:
    admin_headers = make_user_and_headers(db_session, "admin_ingest", "admin")

    status_resp = client.get("/api/v1/ingestion/wazuh/status", headers=admin_headers)
    assert status_resp.status_code == 200
    status_body = status_resp.json()
    assert status_body["configured"] is False
    assert status_body["reachable"] is False

    ingest_resp = client.post(
        "/api/v1/ingestion/wazuh/events",
        headers=admin_headers,
        json={
            "events": [
                {
                    "id": "wz-api-1",
                    "timestamp": "2026-12-05T12:15:00Z",
                    "rule": {"id": "5712", "level": 10, "description": "SSH Brute Force"},
                    "agent": {"name": "dmz-bastion-01", "ip": "172.16.4.18"},
                    "data": {"srcip": "45.142.212.61", "dstip": "172.16.4.18", "dstport": 22},
                },
                {
                    "id": "wz-api-2",
                    "timestamp": "2026-12-05T12:18:00Z",
                    "rule": {"id": "5712", "level": 10, "description": "SSH Brute Force"},
                    "agent": {"name": "dmz-bastion-01", "ip": "172.16.4.18"},
                    "data": {"srcip": "45.142.212.61", "dstip": "172.16.4.18", "dstport": 22},
                },
            ]
        },
    )
    assert ingest_resp.status_code == 200
    data = ingest_resp.json()
    assert data["ingested"] == 2
    assert data["alerts_created"] == 2
    assert data["incidents_created"] == 1
