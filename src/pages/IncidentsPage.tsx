import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { IncidentCard } from "@/components/dashboard/IncidentCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";
import type { ThreatSeverity } from "@/types";

interface IncidentsPageProps {
  socState: SocOverviewState;
}

const SEVERITY_FILTERS: Array<ThreatSeverity | "all"> = [
  "all",
  "critical",
  "high",
  "medium",
  "low",
];

export function IncidentsPage({ socState }: IncidentsPageProps) {
  const { incidents, isLoading, isRefreshing, error, refreshTelemetry } =
    socState;
  const [severityFilter, setSeverityFilter] = useState<ThreatSeverity | "all">(
    "all"
  );

  const busy = isLoading || isRefreshing;

  const filtered = useMemo(() => {
    if (severityFilter === "all") {
      return incidents;
    }
    return incidents.filter((inc) => inc.severity === severityFilter);
  }, [incidents, severityFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Incident Management"
        description="Correlated multi-alert security incidents and analyst-authorized containment cases"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {SEVERITY_FILTERS.map((sev) => (
              <Button
                key={sev}
                variant={severityFilter === sev ? "default" : "outline"}
                size="sm"
                onClick={() => setSeverityFilter(sev)}
                className="h-8 capitalize text-xs"
              >
                {sev === "all" ? "All Severities" : sev}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshTelemetry();
              }}
              disabled={busy}
              className="h-8 gap-1.5 text-xs"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", busy && "animate-spin")}
              />
              Sync
            </Button>
          </div>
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

      <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#0E0E11] px-4 py-2.5 text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Incident lifecycle transitions and autonomous containment actions
            require explicit analyst authorization in the backend workflow.
          </span>
        </div>
        <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
          {filtered.length} shown
        </span>
      </div>

      {busy ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            incidents.length === 0
              ? "No correlated incidents available"
              : `No ${severityFilter} incidents found`
          }
          description={
            incidents.length === 0
              ? "No active or historical incidents were returned by the backend service."
              : "Adjust the severity filter to inspect other incident tiers."
          }
          action={
            severityFilter !== "all" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSeverityFilter("all")}
              >
                Reset severity filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((incident) => (
            <div key={incident.id} className="flex flex-col gap-2">
              <IncidentCard incident={incident} />
              <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
                <span className="font-mono">
                  {incident.correlatedAlerts} correlated alerts
                </span>
                <Link
                  to={`/investigation?incidentId=${encodeURIComponent(incident.id)}`}
                  className="inline-flex items-center gap-1 font-medium text-zinc-300 hover:text-zinc-100"
                >
                  Open in Investigation
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
