import { AlertCircle, RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { AgentStatusItem } from "@/components/dashboard/AgentStatusList";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";
import { isAgentAvailable } from "@/services";

interface AgentsPageProps {
  socState: SocOverviewState;
}

export function AgentsPage({ socState }: AgentsPageProps) {
  const { agents, isLoading, isRefreshing, error, refreshTelemetry } = socState;
  const busy = isLoading || isRefreshing;

  const unavailableAgents = agents.filter((agent) => !isAgentAvailable(agent));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Autonomous AI Agents"
        description={`Operational telemetry, latency, and active workload across ${agents.length} registered RESILINET workers`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refreshTelemetry();
            }}
            disabled={busy}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", busy && "animate-spin")} />
            Poll Agents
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

      {!busy && unavailableAgents.length > 0 && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            {unavailableAgents.length} agent
            {unavailableAgents.length === 1 ? "" : "s"} currently disconnected or
            unavailable:{" "}
            <span className="font-mono">
              {unavailableAgents.map((a) => a.codeName).join(", ")}
            </span>
          </span>
        </div>
      )}

      {busy ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full rounded-lg" />
          ))}
        </div>
      ) : agents.length === 0 ? (
        <EmptyState
          title="No AI agents available"
          description="No agent telemetry workers are currently connected or registered with the orchestrator."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshTelemetry();
              }}
            >
              Retry Agent Discovery
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => (
            <AgentStatusItem key={agent.id} agent={agent} />
          ))}
        </div>
      )}
    </div>
  );
}
