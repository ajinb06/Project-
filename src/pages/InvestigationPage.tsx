import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, Bot, FileSearch, ShieldAlert, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { SeverityBadge } from "@/components/common/SeverityBadge";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { fetchIncidentInvestigation, normalizeApiError } from "@/services";
import type {
  ApiErrorShape,
  IncidentInvestigationRecord,
  InvestigationStep,
  TelemetryProvenance,
} from "@/types";

interface InvestigationPageProps {
  socState: SocOverviewState;
}

const PROVENANCE_LABEL: Record<
  TelemetryProvenance,
  { label: string; className: string }
> = {
  verified_telemetry: {
    label: "Verified Telemetry",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  ai_hypothesis: {
    label: "AI-Generated Finding",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  },
  demo_mock: {
    label: "Demo Case Data",
    className: "border-zinc-700 bg-zinc-900 text-zinc-300",
  },
};

function StepIcon({ stage }: { stage: InvestigationStep["stage"] }) {
  switch (stage) {
    case "detection":
      return <ShieldAlert className="h-4 w-4 text-red-400" />;
    case "correlation":
      return <Activity className="h-4 w-4 text-orange-400" />;
    case "containment":
      return <Bot className="h-4 w-4 text-zinc-200" />;
  }
}

export function InvestigationPage({ socState }: InvestigationPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { incidents, isLoading, error: socError, refreshTelemetry } = socState;

  const requestedId = searchParams.get("incidentId");
  const selectedIncident =
    incidents.find((inc) => inc.id === requestedId) ?? incidents[0] ?? null;

  const [investigation, setInvestigation] =
    useState<IncidentInvestigationRecord | null>(null);
  const [isInvestigationLoading, setIsInvestigationLoading] = useState(false);
  const [investigationError, setInvestigationError] =
    useState<ApiErrorShape | null>(null);

  useEffect(() => {
    if (!selectedIncident) {
      setInvestigation(null);
      setInvestigationError(null);
      return;
    }

    const controller = new AbortController();
    setIsInvestigationLoading(true);
    setInvestigationError(null);

    void fetchIncidentInvestigation(selectedIncident.id, {
      signal: controller.signal,
    })
      .then((record) => {
        if (!controller.signal.aborted) {
          setInvestigation(record);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setInvestigation(null);
          setInvestigationError(normalizeApiError(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsInvestigationLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedIncident]);

  const handleSelectIncident = (incidentId: string) => {
    setSearchParams({ incidentId });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Threat Investigation Workbench"
        description="Multi-agent kill-chain reconstruction, provenance inspection, and analyst-gated containment review"
        actions={
          incidents.length > 0 ? (
            <Select
              value={selectedIncident?.id ?? ""}
              onValueChange={handleSelectIncident}
            >
              <SelectTrigger
                className="h-8 w-[240px] font-mono text-xs"
                aria-label="Select incident to investigate"
              >
                <SelectValue placeholder="Select incident" />
              </SelectTrigger>
              <SelectContent>
                {incidents.map((inc) => (
                  <SelectItem key={inc.id} value={inc.id}>
                    {inc.id} · {inc.affectedAsset}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />

      {socError && (
        <ErrorState
          message={socError.message}
          details={socError.details}
          onRetry={() => {
            void refreshTelemetry();
          }}
        />
      )}

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : !selectedIncident ? (
        <EmptyState
          title="No incidents available for investigation"
          description="Select or ingest a correlated security incident before launching forensic kill-chain reconstruction."
        />
      ) : (
        <>
          <Card>
            <CardHeader className="border-b border-zinc-800/70">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {selectedIncident.id}
                    </span>
                    <SeverityBadge severity={selectedIncident.severity} />
                    <StatusBadge
                      kind="incident"
                      status={selectedIncident.status}
                    />
                    {investigation && (
                      <Badge
                        variant="outline"
                        className={
                          PROVENANCE_LABEL[investigation.provenance].className
                        }
                      >
                        {PROVENANCE_LABEL[investigation.provenance].label}
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="mt-2 text-base">
                    {selectedIncident.title}
                  </CardTitle>
                  <CardDescription className="mt-1 font-mono">
                    Target: {selectedIncident.affectedAsset} (
                    {selectedIncident.assetIp}) ·{" "}
                    {selectedIncident.mitreTactic}
                  </CardDescription>
                </div>

                {investigation?.analystApprovalRequired && (
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Analyst Sign-Off Required for Containment
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              {investigationError ? (
                <ErrorState
                  title="Investigation Details Unavailable"
                  message={investigationError.message}
                  details={investigationError.details}
                />
              ) : isInvestigationLoading ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-32 w-full rounded-lg" />
                  ))}
                </div>
              ) : !investigation || investigation.steps.length === 0 ? (
                <EmptyState
                  title="No forensic investigation trace recorded yet"
                  description={`No investigation timeline has been generated for ${selectedIncident.id}.`}
                />
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {investigation.steps.map((step) => {
                      const provMeta = PROVENANCE_LABEL[step.provenance];
                      return (
                        <div
                          key={step.id}
                          className="flex flex-col justify-between rounded-lg border border-zinc-800/80 bg-[#08080A] p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                                <StepIcon stage={step.stage} />
                                <span>{step.title}</span>
                              </div>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                              {step.summary}
                            </p>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/60 pt-2.5">
                            <Badge
                              variant="outline"
                              className={provMeta.className}
                            >
                              {provMeta.label}
                            </Badge>
                            <span className="font-mono text-[10px] text-zinc-500">
                              {step.agentName}
                              {typeof step.confidence === "number"
                                ? ` · ${step.confidence}%`
                                : ""}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {investigation.evidenceRefs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-3 text-[11px] text-zinc-400">
                      <span className="font-semibold uppercase tracking-wider text-zinc-500">
                        Evidence References:
                      </span>
                      {investigation.evidenceRefs.map((refId) => (
                        <span
                          key={refId}
                          className="rounded border border-zinc-800 bg-[#08080A] px-2 py-0.5 font-mono text-zinc-300"
                        >
                          {refId}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileSearch className="h-4 w-4 text-zinc-200" />
                <CardTitle>Phase 2 Backend Integration Scope</CardTitle>
              </div>
              <CardDescription>
                Interactive process-tree inspection, packet capture preview,
                verified telemetry correlation, and analyst-approved containment
                playbooks will connect via FastAPI endpoints in Phase 2.
              </CardDescription>
            </CardHeader>
          </Card>
        </>
      )}
    </div>
  );
}
