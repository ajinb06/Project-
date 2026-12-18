export type ThreatSeverity = "critical" | "high" | "medium" | "low";

export type AlertStatus = "open" | "triaging" | "contained" | "resolved";

export type IncidentStatus =
  | "containment_active"
  | "investigating"
  | "escalated"
  | "mitigated";

export type AgentOperationalStatus =
  | "active"
  | "analyzing"
  | "idle"
  | "degraded"
  | "disconnected"
  | "unavailable";

export type NetworkNodeState = "healthy" | "at_risk" | "isolated";

export type TimeRangeOption = "1H" | "6H" | "24H" | "7D";

export type DataSourceMode = "demo" | "api";

export type TelemetryProvenance =
  | "verified_telemetry"
  | "ai_hypothesis"
  | "demo_mock";

export type KpiIconType =
  | "activity"
  | "radar"
  | "shield-alert"
  | "shield-check";

export interface KpiMetric {
  id: string;
  label: string;
  value: number;
  formattedValue: string;
  trendDirection: "up" | "down" | "neutral";
  trendDelta: string;
  trendContext: string;
  /** Semantic color for trend pill: good = green, bad = red, warn = amber */
  trendTone: "good" | "bad" | "warn" | "info";
  icon: KpiIconType;
}

export interface SecurityEventPoint {
  timeLabel: string;
  totalEvents: number;
  suspiciousEvents: number;
  blockedEvents: number;
}

export interface SeverityDistributionItem {
  severity: ThreatSeverity;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface SecurityAlert {
  id: string;
  timestamp: string;
  sourceIp: string;
  destinationIp: string;
  destinationPort: number;
  protocol: "TCP" | "UDP" | "HTTPS" | "DNS" | "SSH" | "SMB";
  threatType: string;
  severity: ThreatSeverity;
  status: AlertStatus;
  sensor: string;
  confidence: number;
  assignedAgent: string;
}

export interface Incident {
  id: string;
  title: string;
  severity: ThreatSeverity;
  affectedAsset: string;
  assetIp: string;
  status: IncidentStatus;
  assignedAgent: string;
  updatedAt: string;
  mitreTactic: string;
  correlatedAlerts: number;
}

export interface AiAgentInfo {
  id: string;
  name: string;
  codeName: string;
  role: string;
  status: AgentOperationalStatus;
  currentTask: string;
  throughputPerMin: number;
  avgLatencyMs: number;
  confidenceScore: number;
  lastHeartbeat: string;
}

export interface NetworkNodeRisk {
  id: string;
  hostname: string;
  ip: string;
  segment: string;
  role: string;
  state: NetworkNodeState;
  activeConnections: number;
  suspiciousFlows: number;
}

export interface AssetBreakdown {
  servers: number;
  endpoints: number;
  cloudWorkloads: number;
  gateways: number;
}

export interface NetworkSecuritySummary {
  monitoredAssets: number;
  assetBreakdown: AssetBreakdown;
  suspiciousConnections: number;
  blockedConnections24h: number;
  affectedNodeCount: number;
  affectedNodes: NetworkNodeRisk[];
}

export interface TopologySegmentSummary {
  id: string;
  name: string;
  nodeCount: number;
  atRiskCount: number;
  isolatedCount: number;
}

export interface TopologyEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  protocol?: string;
  suspicious?: boolean;
}

export interface TopologyGraphData {
  nodes: NetworkNodeRisk[];
  edges: TopologyEdge[];
  segments: TopologySegmentSummary[];
  provenance: TelemetryProvenance;
  isInteractiveReady: boolean;
}

export interface SocNotification {
  id: string;
  title: string;
  description: string;
  severity: ThreatSeverity;
  timestamp: string;
  read: boolean;
  route: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorType: "agent" | "analyst" | "system";
  action: string;
  target: string;
  outcome: "success" | "warning" | "blocked";
}

export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  icon:
    | "layout-dashboard"
    | "shield-alert"
    | "siren"
    | "search-code"
    | "bot"
    | "network"
    | "file-text"
    | "settings";
  badge?: number;
}

export interface GlobalSearchResult {
  id: string;
  category: "alert" | "incident" | "agent" | "node";
  title: string;
  subtitle: string;
  severity?: ThreatSeverity;
  route: string;
}

export interface InvestigationStep {
  id: string;
  order: number;
  title: string;
  stage: "detection" | "correlation" | "containment";
  summary: string;
  agentName: string;
  confidence?: number;
  provenance: TelemetryProvenance;
  requiresAnalystApproval?: boolean;
}

export interface IncidentInvestigationRecord {
  incidentId: string;
  provenance: TelemetryProvenance;
  summary: string;
  analystApprovalRequired: boolean;
  containmentStatus: "pending_analyst_approval" | "not_requested" | "approved";
  steps: InvestigationStep[];
  evidenceRefs: string[];
}

export interface ReportTemplate {
  id: string;
  title: string;
  description: string;
  format: "PDF" | "JSON" | "CSV";
  scope: "incidents" | "audit" | "executive";
  operational: boolean;
}

export interface OverviewAnalyticsPayload {
  kpis: KpiMetric[];
  eventSeries: SecurityEventPoint[];
  severityDistribution: SeverityDistributionItem[];
  provenance: TelemetryProvenance;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  status?: number;
  details?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page?: number;
  pageSize?: number;
}

export interface AlertsQueryParams {
  search?: string;
  severity?: ThreatSeverity | "all";
  status?: AlertStatus | "all";
  timeRange?: TimeRangeOption;
}

export interface IncidentsQueryParams {
  severity?: ThreatSeverity | "all";
  status?: IncidentStatus | "all";
}

export interface AnalyticsQueryParams {
  timeRange: TimeRangeOption;
}

export interface AuditQueryParams {
  actorType?: AuditLogEntry["actorType"] | "all";
  outcome?: AuditLogEntry["outcome"] | "all";
}

export interface GlobalSearchParams {
  query: string;
  limit?: number;
}

export interface SettingDescriptor {
  id: string;
  label: string;
  value: string;
  description: string;
  operational: boolean;
  category: "runtime" | "security_policy" | "display";
}

export interface AuthUserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: AuthUserProfile;
}
