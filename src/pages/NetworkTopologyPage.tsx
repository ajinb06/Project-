import { useCallback, useEffect, useState } from "react";
import { Network, RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { NetworkSummaryCard } from "@/components/dashboard/NetworkSummaryCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";
import { fetchNetworkTopology, normalizeApiError } from "@/services";
import type { ApiErrorShape, TopologyGraphData } from "@/types";

interface NetworkTopologyPageProps {
  socState: SocOverviewState;
}

export function NetworkTopologyPage({ socState }: NetworkTopologyPageProps) {
  const {
    networkSummary,
    isLoading,
    isRefreshing,
    error,
    isDemoMode,
    refreshTelemetry,
  } = socState;

  const [topology, setTopology] = useState<TopologyGraphData | null>(null);
  const [topologyLoading, setTopologyLoading] = useState<boolean>(true);
  const [topologyError, setTopologyError] = useState<ApiErrorShape | null>(
    null
  );

  const loadTopology = useCallback(async (signal?: AbortSignal) => {
    setTopologyLoading(true);
    setTopologyError(null);
    try {
      const data = await fetchNetworkTopology({ signal });
      if (!signal?.aborted) {
        setTopology(data);
      }
    } catch (err) {
      if (!signal?.aborted) {
        setTopologyError(normalizeApiError(err));
      }
    } finally {
      if (!signal?.aborted) {
        setTopologyLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadTopology(controller.signal);
    return () => controller.abort();
  }, [loadTopology]);

  const busy = isLoading || isRefreshing;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Network Topology & Asset Posture"
        description="Monitored segments, suspicious lateral flows, and micro-segmented host states"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refreshTelemetry();
              void loadTopology();
            }}
            disabled={busy || topologyLoading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                (busy || topologyLoading) && "animate-spin"
              )}
            />
            Sync Topology
          </Button>
        }
      />

      {error && (
        <ErrorState
          message={error.message}
          details={error.details}
          onRetry={() => {
            void refreshTelemetry();
          }}
        />
      )}

      <NetworkSummaryCard summary={networkSummary} isLoading={busy} />

      <Card>
        <CardHeader className="flex flex-col gap-2 border-b border-zinc-800/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-zinc-200" />
              <CardTitle>Interactive Topology Graph Readiness</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Segment inventory and edge contract prepared for live flow telemetry
              (no synthetic connections invented in Phase 1)
            </CardDescription>
          </div>
          <Badge variant="outline" className="w-fit font-mono text-[10px]">
            {isDemoMode
              ? "DEMO NODES · 0 SYNTHETIC EDGES"
              : topology?.isInteractiveReady
              ? "GRAPH READY"
              : "AWAITING FLOW EDGES"}
          </Badge>
        </CardHeader>

        <CardContent className="pt-5">
          {topologyError ? (
            <ErrorState
              title="Topology Graph Fetch Failed"
              message={topologyError.message}
              details={topologyError.details}
              onRetry={() => {
                void loadTopology();
              }}
            />
          ) : topologyLoading ? (
            <Skeleton className="h-36 w-full rounded-lg" />
          ) : !topology || topology.segments.length === 0 ? (
            <EmptyState
              title="No topology segments discovered"
              description="Network segments and verified host-to-host flow edges will render here once backend NDR/flow telemetry is connected."
            />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {topology.segments.map((segment) => (
                  <div
                    key={segment.id}
                    className="rounded-lg border border-zinc-800/80 bg-[#08080A] p-3.5"
                  >
                    <p className="font-mono text-xs font-semibold text-zinc-100">
                      {segment.name}
                    </p>
                    <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-zinc-400">
                      <span>{segment.nodeCount} flagged node(s)</span>
                      <span>
                        {segment.isolatedCount} isolated · {segment.atRiskCount}{" "}
                        at risk
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-md border border-dashed border-zinc-800 bg-[#08080A]/60 px-4 py-3 text-xs text-zinc-400">
                <span className="font-mono text-zinc-300">
                  Graph Payload Status:
                </span>{" "}
                {topology.nodes.length} nodes indexed, {topology.edges.length}{" "}
                verified edges. Interactive node-link rendering will activate in
                Phase 2 once the FastAPI `/network/topology` endpoint streams
                observed flow edges.
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
