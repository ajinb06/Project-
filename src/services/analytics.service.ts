import { APP_CONFIG } from "@/config/env";
import {
  MOCK_AI_AGENTS,
  MOCK_AUDIT_LOGS,
  MOCK_INCIDENTS,
  MOCK_KPI_METRICS,
  MOCK_NETWORK_SUMMARY,
  MOCK_NOTIFICATIONS,
  MOCK_REPORT_TEMPLATES,
  MOCK_SECURITY_ALERTS,
  MOCK_SECURITY_EVENTS_BY_RANGE,
  MOCK_SEVERITY_DISTRIBUTION,
} from "@/mock-data";
import type {
  AnalyticsQueryParams,
  AuditLogEntry,
  AuditQueryParams,
  GlobalSearchParams,
  GlobalSearchResult,
  OverviewAnalyticsPayload,
  PaginatedResponse,
  ReportTemplate,
  SocNotification,
} from "@/types";
import { ApiClientError, apiClient, type ApiRequestOptions } from "./api-client";

export async function fetchOverviewAnalytics(
  params: AnalyticsQueryParams,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<OverviewAnalyticsPayload> {
  if (APP_CONFIG.isDemoMode) {
    return {
      kpis: MOCK_KPI_METRICS,
      eventSeries: MOCK_SECURITY_EVENTS_BY_RANGE[params.timeRange] ?? [],
      severityDistribution: MOCK_SEVERITY_DISTRIBUTION,
      provenance: "demo_mock",
    };
  }

  return apiClient.get<OverviewAnalyticsPayload>("/analytics/overview", {
    signal: options?.signal,
    params: {
      time_range: params.timeRange,
    },
  });
}

export async function fetchNotifications(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<PaginatedResponse<SocNotification>> {
  if (APP_CONFIG.isDemoMode) {
    return {
      items: MOCK_NOTIFICATIONS,
      total: MOCK_NOTIFICATIONS.length,
    };
  }

  return apiClient.get<PaginatedResponse<SocNotification>>("/notifications", {
    signal: options?.signal,
  });
}

export async function markNotificationReadRequest(
  notificationId: string
): Promise<void> {
  if (APP_CONFIG.isDemoMode) {
    return;
  }

  await apiClient.patch<void>(
    `/notifications/${encodeURIComponent(notificationId)}/read`
  );
}

export async function markAllNotificationsReadRequest(): Promise<void> {
  if (APP_CONFIG.isDemoMode) {
    return;
  }

  await apiClient.post<void>("/notifications/read-all");
}

export async function fetchAuditLogs(
  params?: AuditQueryParams,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<PaginatedResponse<AuditLogEntry>> {
  if (APP_CONFIG.isDemoMode) {
    const items = MOCK_AUDIT_LOGS.filter((entry) => {
      const matchesActor =
        !params?.actorType ||
        params.actorType === "all" ||
        entry.actorType === params.actorType;
      const matchesOutcome =
        !params?.outcome ||
        params.outcome === "all" ||
        entry.outcome === params.outcome;
      return matchesActor && matchesOutcome;
    });
    return {
      items,
      total: items.length,
    };
  }

  return apiClient.get<PaginatedResponse<AuditLogEntry>>("/audit-logs", {
    signal: options?.signal,
    params: {
      actor_type: params?.actorType === "all" ? undefined : params?.actorType,
      outcome: params?.outcome === "all" ? undefined : params?.outcome,
    },
  });
}

export async function fetchReportTemplates(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<ReportTemplate[]> {
  if (APP_CONFIG.isDemoMode) {
    return MOCK_REPORT_TEMPLATES;
  }

  return apiClient.get<ReportTemplate[]>("/reports/templates", {
    signal: options?.signal,
  });
}

export async function requestReportGeneration(
  templateId: string
): Promise<{ jobId: string; status: string }> {
  if (APP_CONFIG.isDemoMode) {
    throw new ApiClientError({
      code: "DEMO_MODE_READ_ONLY",
      message:
        "Report generation requires the FastAPI Reporting service (available in Phase 2).",
    });
  }

  return apiClient.post<{ jobId: string; status: string }>(
    "/reports/generate",
    { templateId }
  );
}

export async function searchSocTelemetry(
  params: GlobalSearchParams,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<GlobalSearchResult[]> {
  const normalized = params.query.trim().toLowerCase();
  const limit = params.limit ?? 8;

  if (!normalized) {
    return [];
  }

  if (APP_CONFIG.isDemoMode) {
    const matches: GlobalSearchResult[] = [];

    for (const alert of MOCK_SECURITY_ALERTS) {
      if (
        alert.id.toLowerCase().includes(normalized) ||
        alert.sourceIp.toLowerCase().includes(normalized) ||
        alert.destinationIp.toLowerCase().includes(normalized) ||
        alert.threatType.toLowerCase().includes(normalized)
      ) {
        matches.push({
          id: alert.id,
          category: "alert",
          title: `${alert.id} · ${alert.threatType}`,
          subtitle: `${alert.sourceIp} → ${alert.destinationIp}:${alert.destinationPort} (${alert.sensor})`,
          severity: alert.severity,
          route: "/alerts",
        });
      }
    }

    for (const incident of MOCK_INCIDENTS) {
      if (
        incident.id.toLowerCase().includes(normalized) ||
        incident.title.toLowerCase().includes(normalized) ||
        incident.affectedAsset.toLowerCase().includes(normalized) ||
        incident.assetIp.toLowerCase().includes(normalized)
      ) {
        matches.push({
          id: incident.id,
          category: "incident",
          title: `${incident.id} · ${incident.title}`,
          subtitle: `Asset: ${incident.affectedAsset} (${incident.assetIp})`,
          severity: incident.severity,
          route: `/investigation?incidentId=${encodeURIComponent(incident.id)}`,
        });
      }
    }

    for (const agent of MOCK_AI_AGENTS) {
      if (
        agent.name.toLowerCase().includes(normalized) ||
        agent.codeName.toLowerCase().includes(normalized) ||
        agent.role.toLowerCase().includes(normalized)
      ) {
        matches.push({
          id: agent.id,
          category: "agent",
          title: `${agent.name} (${agent.codeName})`,
          subtitle: agent.currentTask,
          route: "/agents",
        });
      }
    }

    for (const node of MOCK_NETWORK_SUMMARY.affectedNodes) {
      if (
        node.hostname.toLowerCase().includes(normalized) ||
        node.ip.toLowerCase().includes(normalized) ||
        node.segment.toLowerCase().includes(normalized)
      ) {
        matches.push({
          id: node.id,
          category: "node",
          title: `${node.hostname} (${node.ip})`,
          subtitle: `${node.segment} · ${node.role}`,
          route: "/topology",
        });
      }
    }

    return matches.slice(0, limit);
  }

  return apiClient.get<GlobalSearchResult[]>("/search", {
    signal: options?.signal,
    params: {
      q: params.query.trim(),
      limit,
    },
  });
}
