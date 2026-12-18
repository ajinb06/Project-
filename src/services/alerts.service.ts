import { APP_CONFIG } from "@/config/env";
import { MOCK_SECURITY_ALERTS } from "@/mock-data";
import type { AlertsQueryParams, PaginatedResponse, SecurityAlert } from "@/types";
import { apiClient, type ApiRequestOptions } from "./api-client";

function filterMockAlerts(
  alerts: SecurityAlert[],
  params?: AlertsQueryParams
): SecurityAlert[] {
  if (!params) {
    return alerts;
  }
  const normalizedSearch = params.search?.trim().toLowerCase() ?? "";

  return alerts.filter((alert) => {
    const matchesSeverity =
      !params.severity ||
      params.severity === "all" ||
      alert.severity === params.severity;
    const matchesStatus =
      !params.status ||
      params.status === "all" ||
      alert.status === params.status;
    const matchesSearch =
      !normalizedSearch ||
      alert.id.toLowerCase().includes(normalizedSearch) ||
      alert.sourceIp.toLowerCase().includes(normalizedSearch) ||
      alert.destinationIp.toLowerCase().includes(normalizedSearch) ||
      alert.threatType.toLowerCase().includes(normalizedSearch) ||
      alert.sensor.toLowerCase().includes(normalizedSearch);

    return matchesSeverity && matchesStatus && matchesSearch;
  });
}

export async function fetchAlerts(
  params?: AlertsQueryParams,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<PaginatedResponse<SecurityAlert>> {
  if (APP_CONFIG.isDemoMode) {
    const items = filterMockAlerts(MOCK_SECURITY_ALERTS, params);
    return {
      items,
      total: items.length,
    };
  }

  return apiClient.get<PaginatedResponse<SecurityAlert>>("/alerts", {
    signal: options?.signal,
    params: {
      search: params?.search,
      severity: params?.severity === "all" ? undefined : params?.severity,
      status: params?.status === "all" ? undefined : params?.status,
      time_range: params?.timeRange,
    },
  });
}
