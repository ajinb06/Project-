import { APP_CONFIG } from "@/config/env";
import { MOCK_NETWORK_SUMMARY } from "@/mock-data";
import type {
  NetworkNodeRisk,
  NetworkSecuritySummary,
  TopologyGraphData,
  TopologySegmentSummary,
} from "@/types";
import { apiClient, type ApiRequestOptions } from "./api-client";

function deriveSegmentsFromNodes(
  nodes: NetworkNodeRisk[]
): TopologySegmentSummary[] {
  const segmentMap = new Map<string, TopologySegmentSummary>();

  for (const node of nodes) {
    const existing = segmentMap.get(node.segment) ?? {
      id: node.segment.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: node.segment,
      nodeCount: 0,
      atRiskCount: 0,
      isolatedCount: 0,
    };
    existing.nodeCount += 1;
    if (node.state === "at_risk") {
      existing.atRiskCount += 1;
    } else if (node.state === "isolated") {
      existing.isolatedCount += 1;
    }
    segmentMap.set(node.segment, existing);
  }

  return Array.from(segmentMap.values());
}

export async function fetchNetworkSummary(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<NetworkSecuritySummary> {
  if (APP_CONFIG.isDemoMode) {
    return MOCK_NETWORK_SUMMARY;
  }

  return apiClient.get<NetworkSecuritySummary>("/network/summary", {
    signal: options?.signal,
  });
}

/**
 * Returns topology graph data for future interactive visualization.
 * In Demo Mode, only observed flagged nodes and their segments are exposed
 * without inventing synthetic edges/connections.
 */
export async function fetchNetworkTopology(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<TopologyGraphData> {
  if (APP_CONFIG.isDemoMode) {
    return {
      nodes: MOCK_NETWORK_SUMMARY.affectedNodes,
      edges: [],
      segments: deriveSegmentsFromNodes(MOCK_NETWORK_SUMMARY.affectedNodes),
      provenance: "demo_mock",
      isInteractiveReady: false,
    };
  }

  return apiClient.get<TopologyGraphData>("/network/topology", {
    signal: options?.signal,
  });
}
