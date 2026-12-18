from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class WazuhRulePayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str = Field(..., min_length=1)
    level: int = Field(..., ge=0, le=16)
    description: str = Field(..., min_length=1)
    mitre: Optional[Dict[str, Any]] = None


class WazuhAgentPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: Optional[str] = None
    name: str = Field(..., min_length=1)
    ip: Optional[str] = None


class WazuhDataPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    srcip: Optional[str] = None
    dstip: Optional[str] = None
    dstport: Optional[int] = Field(default=None, ge=0, le=65535)
    protocol: Optional[str] = None
    action: Optional[str] = None

    @field_validator("dstport", mode="before")
    @classmethod
    def coerce_empty_port(cls, value: object) -> object:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        return value


class WazuhAlertPayload(BaseModel):
    """Schema matching Wazuh Manager / Filebeat alert JSON structure."""

    model_config = ConfigDict(extra="allow")

    id: str = Field(..., min_length=1)
    timestamp: datetime
    rule: WazuhRulePayload
    agent: WazuhAgentPayload
    data: Optional[WazuhDataPayload] = None


class WazuhBatchIngestionRequest(BaseModel):
    events: List[Dict[str, Any]] = Field(..., min_length=1, max_length=500)


class NormalizedSecurityEvent(BaseModel):
    source_system: str = "wazuh"
    external_event_id: str
    event_hash: str
    event_timestamp: datetime
    sensor: str
    rule_id: str
    rule_level: int
    threat_type: str
    source_ip: str
    destination_ip: str
    destination_port: int
    protocol: str
    is_suspicious: bool
    is_blocked: bool
    raw_payload: Dict[str, Any]


class IngestionResultSummary(BaseModel):
    source_system: str
    received: int
    ingested: int
    duplicates: int
    failed: int
    alerts_created: int
    incidents_created: int


class WazuhStatusSummary(BaseModel):
    configured: bool
    api_url: Optional[str] = None
    reachable: bool
    message: str
