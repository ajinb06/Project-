from datetime import timezone
import hashlib
import json
from typing import Any, Dict

from app.ingestion.schemas import NormalizedSecurityEvent, WazuhAlertPayload


ALLOWED_PROTOCOLS = {"TCP", "UDP", "HTTPS", "DNS", "SSH", "SMB"}


def _normalize_protocol(raw_protocol: str | None, dst_port: int) -> str:
    if raw_protocol:
        upper = raw_protocol.strip().upper()
        if upper in ALLOWED_PROTOCOLS:
            return upper
    if dst_port == 443:
        return "HTTPS"
    if dst_port == 53:
        return "DNS"
    if dst_port == 22:
        return "SSH"
    if dst_port == 445:
        return "SMB"
    return "TCP"


def normalize_wazuh_alert(raw_event: Dict[str, Any]) -> NormalizedSecurityEvent:
    """
    Validates a raw Wazuh JSON alert and normalizes it into the internal
    SecurityEvent representation while preserving original IDs and timestamps.
    """
    parsed = WazuhAlertPayload.model_validate(raw_event)

    ts = parsed.timestamp
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    else:
        ts = ts.astimezone(timezone.utc)

    data = parsed.data
    src_ip = (data.srcip if data and data.srcip else None) or "0.0.0.0"
    dst_ip = (
        (data.dstip if data and data.dstip else None)
        or parsed.agent.ip
        or "0.0.0.0"
    )
    dst_port = data.dstport if data and data.dstport is not None else 0
    protocol = _normalize_protocol(data.protocol if data else None, dst_port)
    action = (data.action if data and data.action else "").lower()

    canonical_json = json.dumps(raw_event, sort_keys=True, default=str)
    event_hash = hashlib.sha256(f"wazuh:{parsed.id}:{canonical_json}".encode("utf-8")).hexdigest()

    return NormalizedSecurityEvent(
        source_system="wazuh",
        external_event_id=parsed.id,
        event_hash=event_hash,
        event_timestamp=ts,
        sensor=parsed.agent.name,
        rule_id=parsed.rule.id,
        rule_level=parsed.rule.level,
        threat_type=parsed.rule.description,
        source_ip=src_ip,
        destination_ip=dst_ip,
        destination_port=dst_port,
        protocol=protocol,
        is_suspicious=parsed.rule.level >= 5,
        is_blocked=action in {"drop", "blocked", "block", "deny", "reject"},
        raw_payload=raw_event,
    )
