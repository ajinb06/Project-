from typing import Generic, List, Literal, Optional, TypeVar

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

T = TypeVar("T")

ThreatSeverity = Literal["critical", "high", "medium", "low"]
AlertStatus = Literal["open", "triaging", "contained", "resolved"]
IncidentStatus = Literal[
    "containment_active",
    "investigating",
    "escalated",
    "mitigated",
]
AgentOperationalStatus = Literal[
    "active",
    "analyzing",
    "idle",
    "degraded",
    "disconnected",
    "unavailable",
]
NetworkNodeState = Literal["healthy", "at_risk", "isolated"]
TimeRangeOption = Literal["1H", "6H", "24H", "7D"]
TelemetryProvenance = Literal["verified_telemetry", "ai_hypothesis", "demo_mock"]
AlertProtocol = Literal["TCP", "UDP", "HTTPS", "DNS", "SSH", "SMB"]


class CamelModel(BaseModel):
    """Base schema with automatic snake_case -> camelCase JSON aliasing."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class PaginatedResponseSchema(CamelModel, Generic[T]):
    items: List[T]
    total: int
    page: Optional[int] = None
    page_size: Optional[int] = None
