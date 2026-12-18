import { APP_CONFIG } from "@/config/env";
import { MOCK_AI_AGENTS } from "@/mock-data";
import type { AiAgentInfo, PaginatedResponse } from "@/types";
import { apiClient, type ApiRequestOptions } from "./api-client";

export async function fetchAgents(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<PaginatedResponse<AiAgentInfo>> {
  if (APP_CONFIG.isDemoMode) {
    return {
      items: MOCK_AI_AGENTS,
      total: MOCK_AI_AGENTS.length,
    };
  }

  return apiClient.get<PaginatedResponse<AiAgentInfo>>("/agents", {
    signal: options?.signal,
  });
}

export function isAgentAvailable(agent: AiAgentInfo): boolean {
  return (
    agent.status !== "disconnected" && agent.status !== "unavailable"
  );
}
