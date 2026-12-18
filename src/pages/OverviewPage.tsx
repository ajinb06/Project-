import { RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { AgentStatusList } from "@/components/dashboard/AgentStatusList";
import { AlertsDataTable } from "@/components/dashboard/AlertsDataTable";
import { ActiveIncidentsPanel } from "@/components/dashboard/IncidentCard";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { NetworkSummaryCard } from "@/components/dashboard/NetworkSummaryCard";
import { SecurityEventsChart } from "@/components/dashboard/SecurityEventsChart";
import { ThreatSeverityChart } from "@/components/dashboard/ThreatSeverityChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";

interface OverviewPageProps {
  socState: SocOverviewState;
}

export function OverviewPage({ socState }: OverviewPageProps) {
  const {
    kpis,
    eventSeries,
    severityDistribution,
    alerts,
    incidents,
    agents,
    networkSummary,
    isLoading,
    isAnalyticsLoading,
    isRefreshing,
    error,
    isDemoMode,
    lastSyncedAt,
    timeRange,
    setTimeRange,
    refreshTelemetry,
  } = socState;

  const analyticsBusy = isLoading || isAnalyticsLoading || isRefreshing;
  const fullDataBusy = isLoading || isRefreshing;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50">
              Security Operations Overview
            </h1>
            {isDemoMode && (
              <Badge
                variant="outline"
                className="border-amber-500/30 bg-amber-500/10 font-mono text-[10px] text-amber-300"
              >
                DEMO DATA
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {isDemoMode
              ? "Simulated multi-agent threat triage, containment posture, and summary metrics (Phase 1 Demo Mode)"
              : "Multi-agent threat triage, incident containment posture, and telemetry summary"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] text-zinc-400">
            Synced: <span className="text-zinc-200">{lastSyncedAt}</span>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refreshTelemetry();
            }}
            disabled={fullDataBusy}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", fullDataBusy && "animate-spin")}
            />
            Sync Telemetry
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState
          message={error.message}
          details={error.details}
          onRetry={() => {
            void refreshTelemetry();
          }}
        />
      )}

      {/* KPI Cards */}
      <section aria-label="Key security metrics">
        {analyticsBusy && kpis.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-32 w-full rounded-lg" />
            ))}
          </div>
        ) : kpis.length === 0 ? (
          <EmptyState
            title="No KPI metrics available"
            description="No summary metrics were returned for the selected telemetry window."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((metric) => (
              <MetricCard
                key={metric.id}
                metric={metric}
                isLoading={analyticsBusy}
              />
            ))}
          </div>
        )}
      </section>

      {/* Security Analytics Charts */}
      <section
        aria-label="Security analytics"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-8">
          <SecurityEventsChart
            data={eventSeries}
            timeRange={timeRange}
            onTimeRangeChange={setTimeRange}
            isLoading={analyticsBusy}
          />
        </div>
        <div className="lg:col-span-4">
          <ThreatSeverityChart
            data={severityDistribution}
            isLoading={analyticsBusy}
          />
        </div>
      </section>

      {/* Recent Security Alerts Table */}
      <section aria-label="Recent security alerts">
        <AlertsDataTable
          alerts={alerts}
          isLoading={fullDataBusy}
          pageSize={6}
          description={
            isDemoMode
              ? "Prioritized detections from isolated demo telemetry dataset"
              : "Prioritized detections triaged by multi-agent sensors"
          }
        />
      </section>

      {/* Active Incidents, AI Agent Status, Network Security Summary */}
      <section
        aria-label="Operations summary"
        className="grid grid-cols-1 gap-4 xl:grid-cols-12"
      >
        <div className="xl:col-span-4">
          <ActiveIncidentsPanel
            incidents={incidents}
            isLoading={fullDataBusy}
            limit={4}
          />
        </div>
        <div className="xl:col-span-4">
          <AgentStatusList agents={agents} isLoading={fullDataBusy} />
        </div>
        <div className="xl:col-span-4">
          <NetworkSummaryCard
            summary={networkSummary}
            isLoading={fullDataBusy}
          />
        </div>
      </section>
    </div>
  );
}
