import { RefreshCw } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { AlertsDataTable } from "@/components/dashboard/AlertsDataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";

interface AlertsPageProps {
  socState: SocOverviewState;
}

export function AlertsPage({ socState }: AlertsPageProps) {
  const {
    alerts,
    isLoading,
    isRefreshing,
    error,
    isDemoMode,
    refreshTelemetry,
  } = socState;

  const busy = isLoading || isRefreshing;
  const criticalCount = alerts.filter((a) => a.severity === "critical").length;
  const openCount = alerts.filter((a) => a.status === "open").length;
  const containedCount = alerts.filter((a) => a.status === "contained").length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Security Alerts Queue"
        description="Full prioritized alert stream with sensor correlation, sorting, and multi-field filtering"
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
            Refresh Alerts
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Critical Alerts
            </p>
            {busy ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1 font-mono text-2xl font-semibold text-red-400 tabular-nums">
                {criticalCount}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Awaiting Triage (Open)
            </p>
            {busy ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1 font-mono text-2xl font-semibold text-orange-400 tabular-nums">
                {openCount}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Contained by Agents
            </p>
            {busy ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                {containedCount}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertsDataTable
        alerts={alerts}
        isLoading={busy}
        pageSize={10}
        title="All Security Alerts"
        description={
          isDemoMode
            ? "Demo alert telemetry dataset (Phase 1 mock feed)"
            : "Alert telemetry retrieved from backend correlation service"
        }
      />
    </div>
  );
}
