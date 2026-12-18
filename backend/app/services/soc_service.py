from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.rbac import AuthenticatedPrincipal
from app.models.telemetry import AuditLog, NetworkNode, ReportJob
from app.repositories import soc_repo
from app.schemas.common import PaginatedResponseSchema, TimeRangeOption
from app.schemas.telemetry import (
    AiAgentInfoSchema,
    AssetBreakdownSchema,
    AuditLogEntrySchema,
    GlobalSearchResultSchema,
    IncidentInvestigationRecordSchema,
    IncidentSchema,
    IncidentStatusUpdateRequestSchema,
    InvestigationStepSchema,
    KpiMetricSchema,
    NetworkNodeRiskSchema,
    NetworkSecuritySummarySchema,
    OverviewAnalyticsPayloadSchema,
    ReportGenerateResponseSchema,
    ReportJobSchema,
    ReportTemplateSchema,
    SecurityAlertSchema,
    SecurityEventPointSchema,
    SeverityDistributionItemSchema,
    SocNotificationSchema,
    TopologyEdgeSchema,
    TopologyGraphDataSchema,
    TopologySegmentSummarySchema,
)

SEVERITY_COLORS: Dict[str, tuple[str, str]] = {
    "critical": ("Critical", "#EF4444"),
    "high": ("High", "#F97316"),
    "medium": ("Medium", "#EAB308"),
    "low": ("Low", "#22C55E"),
}

REPORT_TEMPLATES: List[ReportTemplateSchema] = [
    ReportTemplateSchema(
        id="rpt-exec-daily",
        title="24h Executive Threat Summary",
        description="High-level KPI posture, incident containment status, and telemetry summary",
        format="PDF",
        scope="executive",
        operational=True,
    ),
    ReportTemplateSchema(
        id="rpt-audit-export",
        title="Analyst & Agent Audit Export",
        description="Structured export of recorded audit trail entries for compliance verification",
        format="CSV",
        scope="audit",
        operational=True,
    ),
    ReportTemplateSchema(
        id="rpt-incident-dossier",
        title="Correlated Incident Forensic Dossier",
        description="JSON bundle of correlated alert metadata, MITRE ATT&CK mappings, and analyst sign-offs",
        format="JSON",
        scope="incidents",
        operational=True,
    ),
]


def _iso(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)
    return dt.isoformat().replace("+00:00", "Z")


def _relative_or_iso(dt: datetime) -> str:
    return _iso(dt)


def get_overview_analytics(
    db: Session,
    time_range: TimeRangeOption,
) -> OverviewAnalyticsPayloadSchema:
    now = datetime.now(timezone.utc)
    delta = soc_repo.time_range_to_delta(time_range) or timedelta(hours=24)
    since = now - delta

    events = soc_repo.list_events_since(db, since)
    alerts = soc_repo.list_alerts_since(db, since)
    incidents = soc_repo.list_all_incidents(db)

    active_threats = sum(1 for a in alerts if a.status in ("open", "triaging"))
    critical_incidents = sum(
        1 for inc in incidents if inc.severity == "critical" and inc.status != "mitigated"
    )
    resolved_incidents = sum(1 for inc in incidents if inc.status == "mitigated")

    total_events_count = len(events)
    kpis = [
        KpiMetricSchema(
            id="total-events",
            label="Total Security Events",
            value=total_events_count,
            formatted_value=f"{total_events_count:,}",
            trend_direction="neutral",
            trend_delta=time_range,
            trend_context=f"ingested in {time_range} window",
            trend_tone="info",
            icon="activity",
        ),
        KpiMetricSchema(
            id="active-threats",
            label="Active Threats",
            value=active_threats,
            formatted_value=f"{active_threats:,}",
            trend_direction="neutral",
            trend_delta=f"{len(alerts)} total",
            trend_context="open or triaging alerts",
            trend_tone="warn" if active_threats > 0 else "good",
            icon="radar",
        ),
        KpiMetricSchema(
            id="critical-incidents",
            label="Critical Incidents",
            value=critical_incidents,
            formatted_value=f"{critical_incidents:,}",
            trend_direction="up" if critical_incidents > 0 else "neutral",
            trend_delta="active" if critical_incidents > 0 else "0 active",
            trend_context="requires analyst oversight",
            trend_tone="bad" if critical_incidents > 0 else "good",
            icon="shield-alert",
        ),
        KpiMetricSchema(
            id="resolved-incidents",
            label="Resolved Incidents",
            value=resolved_incidents,
            formatted_value=f"{resolved_incidents:,}",
            trend_direction="neutral",
            trend_delta=f"{len(incidents)} total",
            trend_context="mitigated cases",
            trend_tone="good",
            icon="shield-check",
        ),
    ]

    # Bucket events into time-series slots only from actual persisted events
    buckets: Dict[str, Dict[str, int]] = defaultdict(
        lambda: {"total": 0, "suspicious": 0, "blocked": 0}
    )
    for ev in events:
        ts = ev.event_timestamp
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        else:
            ts = ts.astimezone(timezone.utc)
        label = ts.strftime("%a") if time_range == "7D" else ts.strftime("%H:00")
        buckets[label]["total"] += 1
        if ev.is_suspicious:
            buckets[label]["suspicious"] += 1
        if ev.is_blocked:
            buckets[label]["blocked"] += 1

    event_series = [
        SecurityEventPointSchema(
            time_label=label,
            total_events=counts["total"],
            suspicious_events=counts["suspicious"],
            blocked_events=counts["blocked"],
        )
        for label, counts in buckets.items()
    ]

    sev_counts: Dict[str, int] = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    for alert in alerts:
        if alert.severity in sev_counts:
            sev_counts[alert.severity] += 1

    total_alerts = len(alerts)
    severity_distribution = [
        SeverityDistributionItemSchema(
            severity=sev,  # type: ignore[arg-type]
            label=label,
            count=sev_counts[sev],
            percentage=round((sev_counts[sev] / total_alerts) * 100, 1)
            if total_alerts > 0
            else 0.0,
            color=color,
        )
        for sev, (label, color) in SEVERITY_COLORS.items()
    ]

    return OverviewAnalyticsPayloadSchema(
        kpis=kpis,
        event_series=event_series,
        severity_distribution=severity_distribution,
        provenance="verified_telemetry",
    )


def list_alerts_paginated(
    db: Session,
    search: Optional[str],
    severity: Optional[str],
    status: Optional[str],
    time_range: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponseSchema[SecurityAlertSchema]:
    rows, total = soc_repo.list_alerts(
        db,
        search=search,
        severity=severity,
        status=status,
        time_range=time_range,
        page=page,
        page_size=page_size,
    )
    items = [
        SecurityAlertSchema(
            id=row.id,
            timestamp=_iso(row.timestamp),
            source_ip=row.source_ip,
            destination_ip=row.destination_ip,
            destination_port=row.destination_port,
            protocol=row.protocol,  # type: ignore[arg-type]
            threat_type=row.threat_type,
            severity=row.severity,  # type: ignore[arg-type]
            status=row.status,  # type: ignore[arg-type]
            sensor=row.sensor,
            confidence=row.confidence,
            assigned_agent=row.assigned_agent,
        )
        for row in rows
    ]
    return PaginatedResponseSchema(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


def list_incidents_paginated(
    db: Session,
    severity: Optional[str],
    status: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponseSchema[IncidentSchema]:
    rows, total = soc_repo.list_incidents(
        db,
        severity=severity,
        status=status,
        page=page,
        page_size=page_size,
    )
    items = [
        IncidentSchema(
            id=row.id,
            title=row.title,
            severity=row.severity,  # type: ignore[arg-type]
            affected_asset=row.affected_asset,
            asset_ip=row.asset_ip,
            status=row.status,  # type: ignore[arg-type]
            assigned_agent=row.assigned_agent,
            updated_at=_iso(row.updated_at),
            mitre_tactic=row.mitre_tactic,
            correlated_alerts=row.correlated_alerts,
        )
        for row in rows
    ]
    return PaginatedResponseSchema(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


def get_incident_investigation(
    db: Session,
    incident_id: str,
) -> Optional[IncidentInvestigationRecordSchema]:
    incident = soc_repo.get_incident(db, incident_id)
    if incident is None:
        raise AppError(
            code="INCIDENT_NOT_FOUND",
            message=f"Incident {incident_id} was not found.",
            status_code=404,
        )

    record = soc_repo.get_investigation(db, incident_id)
    if record is None:
        return None

    return IncidentInvestigationRecordSchema(
        incident_id=record.incident_id,
        provenance=record.provenance,  # type: ignore[arg-type]
        summary=record.summary,
        analyst_approval_required=record.analyst_approval_required,
        containment_status=record.containment_status,  # type: ignore[arg-type]
        steps=[
            InvestigationStepSchema(
                id=step.id,
                order=step.step_order,
                title=step.title,
                stage=step.stage,  # type: ignore[arg-type]
                summary=step.summary,
                agent_name=step.agent_name,
                confidence=step.confidence,
                provenance=step.provenance,  # type: ignore[arg-type]
                requires_analyst_approval=step.requires_analyst_approval,
            )
            for step in record.steps
        ],
        evidence_refs=list(record.evidence_refs or []),
    )


def transition_incident_status(
    db: Session,
    incident_id: str,
    payload: IncidentStatusUpdateRequestSchema,
    principal: AuthenticatedPrincipal,
) -> IncidentSchema:
    if not payload.analyst_authorized:
        raise AppError(
            code="ANALYST_AUTHORIZATION_REQUIRED",
            message="Explicit analyst authorization is required for incident status or containment updates.",
            status_code=403,
        )

    incident = soc_repo.get_incident(db, incident_id)
    if incident is None:
        raise AppError(
            code="INCIDENT_NOT_FOUND",
            message=f"Incident {incident_id} was not found.",
            status_code=404,
        )

    previous_status = incident.status
    incident.status = payload.status
    incident.updated_at = datetime.now(timezone.utc)

    if incident.investigation is not None and payload.status == "containment_active":
        incident.investigation.containment_status = "approved"

    audit = AuditLog(
        id=f"AUD-{uuid.uuid4().hex[:6].upper()}",
        timestamp=datetime.now(timezone.utc),
        actor=f"{principal.full_name} ({principal.username})",
        actor_type="analyst",
        action=f"Authorized incident status change: {previous_status} -> {payload.status}",
        target=incident.id,
        outcome="success",
        details=payload.reason,
    )
    soc_repo.create_audit_log(db, audit)
    db.commit()
    db.refresh(incident)

    return IncidentSchema(
        id=incident.id,
        title=incident.title,
        severity=incident.severity,  # type: ignore[arg-type]
        affected_asset=incident.affected_asset,
        asset_ip=incident.asset_ip,
        status=incident.status,  # type: ignore[arg-type]
        assigned_agent=incident.assigned_agent,
        updated_at=_iso(incident.updated_at),
        mitre_tactic=incident.mitre_tactic,
        correlated_alerts=incident.correlated_alerts,
    )


def list_agents_paginated(db: Session) -> PaginatedResponseSchema[AiAgentInfoSchema]:
    rows = soc_repo.list_agents(db)
    items = [
        AiAgentInfoSchema(
            id=row.id,
            name=row.name,
            code_name=row.code_name,
            role=row.role,
            status=row.status,  # type: ignore[arg-type]
            current_task=row.current_task,
            throughput_per_min=row.throughput_per_min,
            avg_latency_ms=row.avg_latency_ms,
            confidence_score=row.confidence_score,
            last_heartbeat=_relative_or_iso(row.last_heartbeat),
        )
        for row in rows
    ]
    return PaginatedResponseSchema(items=items, total=len(items))


def _node_to_schema(node: NetworkNode) -> NetworkNodeRiskSchema:
    return NetworkNodeRiskSchema(
        id=node.id,
        hostname=node.hostname,
        ip=node.ip,
        segment=node.segment,
        role=node.role,
        state=node.state,  # type: ignore[arg-type]
        active_connections=node.active_connections,
        suspicious_flows=node.suspicious_flows,
    )


def get_network_summary(db: Session) -> NetworkSecuritySummarySchema:
    nodes = soc_repo.list_network_nodes(db)
    breakdown = AssetBreakdownSchema(
        servers=sum(1 for n in nodes if n.asset_type == "server"),
        endpoints=sum(1 for n in nodes if n.asset_type == "endpoint"),
        cloud_workloads=sum(1 for n in nodes if n.asset_type == "cloud_workload"),
        gateways=sum(1 for n in nodes if n.asset_type == "gateway"),
    )
    flagged_nodes = [n for n in nodes if n.state in ("at_risk", "isolated") or n.suspicious_flows > 0]
    suspicious_connections = sum(n.suspicious_flows for n in nodes)

    now = datetime.now(timezone.utc)
    recent_events = soc_repo.list_events_since(db, now - timedelta(hours=24))
    blocked_24h = sum(1 for e in recent_events if e.is_blocked)

    return NetworkSecuritySummarySchema(
        monitored_assets=len(nodes),
        asset_breakdown=breakdown,
        suspicious_connections=suspicious_connections,
        blocked_connections_24h=blocked_24h,
        affected_node_count=len(flagged_nodes),
        affected_nodes=[_node_to_schema(n) for n in flagged_nodes],
    )


def get_network_topology(db: Session) -> TopologyGraphDataSchema:
    nodes = soc_repo.list_network_nodes(db)
    edges = soc_repo.list_network_edges(db)

    segments_map: Dict[str, TopologySegmentSummarySchema] = {}
    for node in nodes:
        seg = segments_map.get(node.segment)
        if seg is None:
            seg = TopologySegmentSummarySchema(
                id=node.segment.lower().replace(" ", "-"),
                name=node.segment,
                node_count=0,
                at_risk_count=0,
                isolated_count=0,
            )
            segments_map[node.segment] = seg
        seg.node_count += 1
        if node.state == "at_risk":
            seg.at_risk_count += 1
        elif node.state == "isolated":
            seg.isolated_count += 1

    return TopologyGraphDataSchema(
        nodes=[_node_to_schema(n) for n in nodes],
        edges=[
            TopologyEdgeSchema(
                id=edge.id,
                source_node_id=edge.source_node_id,
                target_node_id=edge.target_node_id,
                protocol=edge.protocol,
                suspicious=edge.suspicious,
            )
            for edge in edges
        ],
        segments=list(segments_map.values()),
        provenance="verified_telemetry",
        is_interactive_ready=len(edges) > 0,
    )


def list_notifications_paginated(
    db: Session,
) -> PaginatedResponseSchema[SocNotificationSchema]:
    rows = soc_repo.list_notifications(db)
    items = [
        SocNotificationSchema(
            id=row.id,
            title=row.title,
            description=row.description,
            severity=row.severity,  # type: ignore[arg-type]
            timestamp=_iso(row.timestamp),
            read=row.read,
            route=row.route,
        )
        for row in rows
    ]
    return PaginatedResponseSchema(items=items, total=len(items))


def list_audit_logs_paginated(
    db: Session,
    actor_type: Optional[str],
    outcome: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponseSchema[AuditLogEntrySchema]:
    rows, total = soc_repo.list_audit_logs(
        db,
        actor_type=actor_type,
        outcome=outcome,
        page=page,
        page_size=page_size,
    )
    items = [
        AuditLogEntrySchema(
            id=row.id,
            timestamp=_iso(row.timestamp),
            actor=row.actor,
            actor_type=row.actor_type,  # type: ignore[arg-type]
            action=row.action,
            target=row.target,
            outcome=row.outcome,  # type: ignore[arg-type]
        )
        for row in rows
    ]
    return PaginatedResponseSchema(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


def get_report_templates() -> List[ReportTemplateSchema]:
    return REPORT_TEMPLATES


def list_reports(db: Session) -> List[ReportJobSchema]:
    rows = soc_repo.list_report_jobs(db)
    return [
        ReportJobSchema(
            id=row.id,
            template_id=row.template_id,
            title=row.title,
            format=row.format,
            scope=row.scope,
            status=row.status,
            requested_by=row.requested_by,
            created_at=_iso(row.created_at),
            payload_summary=dict(row.payload_summary or {}),
        )
        for row in rows
    ]


def generate_report(
    db: Session,
    template_id: str,
    principal: AuthenticatedPrincipal,
) -> ReportGenerateResponseSchema:
    template = next((t for t in REPORT_TEMPLATES if t.id == template_id), None)
    if template is None:
        raise AppError(
            code="REPORT_TEMPLATE_NOT_FOUND",
            message=f"Unknown report template '{template_id}'.",
            status_code=404,
        )

    alerts, total_alerts = soc_repo.list_alerts(db, page=1, page_size=1)
    _ = alerts
    incidents, total_incidents = soc_repo.list_incidents(db, page=1, page_size=1)
    _ = incidents
    logs, total_logs = soc_repo.list_audit_logs(db, page=1, page_size=1)
    _ = logs

    job_id = f"RPT-{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now(timezone.utc)
    job = ReportJob(
        id=job_id,
        template_id=template.id,
        title=template.title,
        format=template.format,
        scope=template.scope,
        status="completed",
        requested_by=principal.username,
        created_at=now,
        payload_summary={
            "alertsTotal": total_alerts,
            "incidentsTotal": total_incidents,
            "auditLogsTotal": total_logs,
        },
    )
    db.add(job)
    soc_repo.create_audit_log(
        db,
        AuditLog(
            id=f"AUD-{uuid.uuid4().hex[:6].upper()}",
            timestamp=now,
            actor=f"{principal.full_name} ({principal.username})",
            actor_type="analyst",
            action=f"Generated {template.format} report ({template.title})",
            target=job_id,
            outcome="success",
        ),
    )
    db.commit()

    return ReportGenerateResponseSchema(job_id=job_id, status="completed")


def search_telemetry(
    db: Session,
    query: str,
    limit: int = 8,
) -> List[GlobalSearchResultSchema]:
    normalized = query.strip().lower()
    if not normalized:
        return []

    results: List[GlobalSearchResultSchema] = []

    alerts, _ = soc_repo.list_alerts(db, search=normalized, page=1, page_size=limit)
    for alert in alerts:
        results.append(
            GlobalSearchResultSchema(
                id=alert.id,
                category="alert",
                title=f"{alert.id} · {alert.threat_type}",
                subtitle=f"{alert.source_ip} → {alert.destination_ip}:{alert.destination_port} ({alert.sensor})",
                severity=alert.severity,  # type: ignore[arg-type]
                route="/alerts",
            )
        )

    incidents, _ = soc_repo.list_incidents(db, page=1, page_size=50)
    for inc in incidents:
        if (
            normalized in inc.id.lower()
            or normalized in inc.title.lower()
            or normalized in inc.affected_asset.lower()
            or normalized in inc.asset_ip.lower()
        ):
            results.append(
                GlobalSearchResultSchema(
                    id=inc.id,
                    category="incident",
                    title=f"{inc.id} · {inc.title}",
                    subtitle=f"Asset: {inc.affected_asset} ({inc.asset_ip})",
                    severity=inc.severity,  # type: ignore[arg-type]
                    route=f"/investigation?incidentId={inc.id}",
                )
            )

    for agent in soc_repo.list_agents(db):
        if (
            normalized in agent.name.lower()
            or normalized in agent.code_name.lower()
            or normalized in agent.role.lower()
        ):
            results.append(
                GlobalSearchResultSchema(
                    id=agent.id,
                    category="agent",
                    title=f"{agent.name} ({agent.code_name})",
                    subtitle=agent.current_task,
                    route="/agents",
                )
            )

    for node in soc_repo.list_network_nodes(db):
        if (
            normalized in node.hostname.lower()
            or normalized in node.ip.lower()
            or normalized in node.segment.lower()
        ):
            results.append(
                GlobalSearchResultSchema(
                    id=node.id,
                    category="node",
                    title=f"{node.hostname} ({node.ip})",
                    subtitle=f"{node.segment} · {node.role}",
                    route="/topology",
                )
            )

    return results[:limit]
