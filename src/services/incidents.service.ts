import { APP_CONFIG } from "@/config/env";
import { MOCK_INCIDENTS, MOCK_INVESTIGATIONS_BY_INCIDENT } from "@/mock-data";
import type {
  Incident,
  IncidentInvestigationRecord,
  IncidentStatus,
  IncidentsQueryParams,
  PaginatedResponse,
} from "@/types";
import {
  ApiClientError,
  apiClient,
  type ApiRequestOptions,
} from "./api-client";

export async function fetchIncidents(
  params?: IncidentsQueryParams,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<PaginatedResponse<Incident>> {
  if (APP_CONFIG.isDemoMode) {
    const items = MOCK_INCIDENTS.filter((incident) => {
      const matchesSeverity =
        !params?.severity ||
        params.severity === "all" ||
        incident.severity === params.severity;
      const matchesStatus =
        !params?.status ||
        params.status === "all" ||
        incident.status === params.status;
      return matchesSeverity && matchesStatus;
    });
    return {
      items,
      total: items.length,
    };
  }

  return apiClient.get<PaginatedResponse<Incident>>("/incidents", {
    signal: options?.signal,
    params: {
      severity: params?.severity === "all" ? undefined : params?.severity,
      status: params?.status === "all" ? undefined : params?.status,
    },
  });
}

export async function fetchIncidentInvestigation(
  incidentId: string,
  options?: Pick<ApiRequestOptions, "signal">
): Promise<IncidentInvestigationRecord | null> {
  if (APP_CONFIG.isDemoMode) {
    return MOCK_INVESTIGATIONS_BY_INCIDENT[incidentId] ?? null;
  }

  return apiClient.get<IncidentInvestigationRecord | null>(
    `/incidents/${encodeURIComponent(incidentId)}/investigation`,
    { signal: options?.signal }
  );
}

export interface IncidentStatusUpdatePayload {
  status: IncidentStatus;
  analystAuthorized: boolean;
  reason?: string;
}

/**
 * Future backend lifecycle operation for incident state transitions.
 * Containment actions require explicit analyst authorization.
 */
export async function updateIncidentStatus(
  incidentId: string,
  payload: IncidentStatusUpdatePayload
): Promise<Incident> {
  if (!payload.analystAuthorized) {
    throw new ApiClientError({
      code: "ANALYST_AUTHORIZATION_REQUIRED",
      message:
        "Incident containment and status changes require explicit analyst authorization.",
    });
  }

  if (APP_CONFIG.isDemoMode) {
    throw new ApiClientError({
      code: "DEMO_MODE_READ_ONLY",
      message:
        "Incident lifecycle mutations are disabled in Phase 1 Demo Mode. Connect a FastAPI backend to execute authorized actions.",
    });
  }

  return apiClient.patch<Incident, IncidentStatusUpdatePayload>(
    `/incidents/${encodeURIComponent(incidentId)}/status`,
    payload
  );
}
