import { useMemo, useState } from "react";
import { SectionHeader } from "@/components/common/SectionHeader";
import { IncidentCard } from "@/components/dashboard/IncidentCard";
import { Button } from "@/components/ui/button";
import type { SocOverviewState } from "@/hooks/use-soc-data";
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
  const [severityFilter, setSeverityFilter] = useState<ThreatSeverity | "all">(
    "all"
  );

  const filtered = useMemo(() => {
    if (severityFilter === "all") {
      return socState.incidents;
    }
    return socState.incidents.filter((inc) => inc.severity === severityFilter);
  }, [socState.incidents, severityFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Incident Management"
        description="Correlated multi-alert security incidents and active containment cases"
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
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((incident) => (
          <IncidentCard key={incident.id} incident={incident} />
        ))}
      </div>
    </div>
  );
}
