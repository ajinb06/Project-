from typing import Any, Dict, List, Literal, Optional

from pydantic import Field

from app.schemas.common import (
    AgentOperationalStatus,
    AlertProtocol,
    AlertStatus,
    CamelModel,
    IncidentStatus,
    NetworkNodeState,
    TelemetryProvenance,
    ThreatSeverity,
)


class KpiMetricSchema(CamelModel):
    id: str
    label: str
    value: int
    formatted_value: str
    trend_direction: Literal["up", "down", "neutral"]
    trend_delta: str
    trend_context: str
    trend_tone: Literal["good", "bad", "warn", "info"]
    icon: Literal["activity", "radar", "shield-alert", "shield-check"]


class SecurityEventPointSchema(CamelModel):
    time_label: str
    total_events: int
    suspicious_events: int
    blocked_events: int


class SeverityDistributionItemSchema(CamelModel):
    severity: ThreatSeverity
    label: str
    count: int
    percentage: float
    color: str


class OverviewAnalyticsPayloadSchema(CamelModel):
    kpis: List[KpiMetricSchema]
    event_series: List[SecurityEventPointSchema]
    severity_distribution: List[SeverityDistributionItemSchema]
    provenance: TelemetryProvenance


class SecurityAlertSchema(CamelModel):
    id: str
    timestamp: str
    source_ip: str
    destination_ip: str
    destination_port: int
    protocol: AlertProtocol
    threat_type: str
    severity: ThreatSeverity
    status: AlertStatus
    sensor: str
    confidence: int
    assigned_agent: str


class AlertStatusUpdateSchema(CamelModel):
    status: AlertStatus
    reason: Optional[str] = None


class IncidentSchema(CamelModel):
    id: str
    title: str
    severity: ThreatSeverity
    affected_asset: str
    asset_ip: str
    status: IncidentStatus
    assigned_agent: str
    updated_at: str
    mitre_tactic: str
    correlated_alerts: int


class IncidentStatusUpdateRequestSchema(CamelModel):
    status: IncidentStatus
    analyst_authorized: bool = False
    reason: Optional[str] = Field(default=None, max_length=500)


class InvestigationStepSchema(CamelModel):
    id: str
    order: int
    title: str
    stage: Literal["detection", "correlation", "containment"]
    summary: str
    agent_name: str
    confidence: Optional[int] = None
    provenance: TelemetryProvenance
    requires_analyst_approval: bool = False


class IncidentInvestigationRecordSchema(CamelModel):
    incident_id: str
    provenance: TelemetryProvenance
    summary: str
    analyst_approval_required: bool
    containment_status: Literal[
        "pending_analyst_approval",
        "not_requested",
        "approved",
    ]
    steps: List[InvestigationStepSchema]
    evidence_refs: List[str]


class AiAgentInfoSchema(CamelModel):
    id: str
    name: str
    code_name: str
    role: str
    status: AgentOperationalStatus
    current_task: str
    throughput_per_min: int
    avg_latency_ms: int
    confidence_score: float
    last_heartbeat: str


class NetworkNodeRiskSchema(CamelModel):
    id: str
    hostname: str
    ip: str
    segment: str
    role: str
    state: NetworkNodeState
    active_connections: int
    suspicious_flows: int


class AssetBreakdownSchema(CamelModel):
    servers: int
    endpoints: int
    cloud_workloads: int
    gateways: int


class NetworkSecuritySummarySchema(CamelModel):
    monitored_assets: int
    asset_breakdown: AssetBreakdownSchema
    suspicious_connections: int
    blocked_connections_24h: int = Field(..., alias="blockedConnections24h")
    affected_node_count: int
    affected_nodes: List[NetworkNodeRiskSchema]


class TopologySegmentSummarySchema(CamelModel):
    id: str
    name: str
    node_count: int
    at_risk_count: int
    isolated_count: int


class TopologyEdgeSchema(CamelModel):
    id: str
    source_node_id: str
    target_node_id: str
    protocol: Optional[str] = None
    suspicious: bool = False


class TopologyGraphDataSchema(CamelModel):
    nodes: List[NetworkNodeRiskSchema]
    edges: List[TopologyEdgeSchema]
    segments: List[TopologySegmentSummarySchema]
    provenance: TelemetryProvenance
    is_interactive_ready: bool


class SocNotificationSchema(CamelModel):
    id: str
    title: str
    description: str
    severity: ThreatSeverity
    timestamp: str
    read: bool
    route: str


class AuditLogEntrySchema(CamelModel):
    id: str
    timestamp: str
    actor: str
    actor_type: Literal["agent", "analyst", "system"]
    action: str
    target: str
    outcome: Literal["success", "warning", "blocked"]


class ReportTemplateSchema(CamelModel):
    id: str
    title: str
    description: str
    format: Literal["PDF", "JSON", "CSV"]
    scope: Literal["incidents", "audit", "executive"]
    operational: bool


class ReportGenerateRequestSchema(CamelModel):
    template_id: str


class ReportGenerateResponseSchema(CamelModel):
    job_id: str
    status: str


class ReportJobSchema(CamelModel):
    id: str
    template_id: str
    title: str
    format: str
    scope: str
    status: str
    requested_by: str
    created_at: str
    payload_summary: Dict[str, Any] = Field(default_factory=dict)


class GlobalSearchResultSchema(CamelModel):
    id: str
    category: Literal["alert", "incident", "agent", "node"]
    title: str
    subtitle: str
    severity: Optional[ThreatSeverity] = None
    route: str
