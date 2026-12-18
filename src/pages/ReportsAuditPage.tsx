import { useCallback, useEffect, useState } from "react";
import { FileDown, RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn, formatSocTime } from "@/lib/utils";
import {
  fetchAuditLogs,
  fetchReportTemplates,
  normalizeApiError,
  requestReportGeneration,
} from "@/services";
import type {
  ApiErrorShape,
  AuditLogEntry,
  AuditQueryParams,
  ReportTemplate,
} from "@/types";

interface ReportsAuditPageProps {
  socState: SocOverviewState;
}

export function ReportsAuditPage({ socState }: ReportsAuditPageProps) {
  const { isDemoMode } = socState;

  const [actorFilter, setActorFilter] =
    useState<NonNullable<AuditQueryParams["actorType"]>>("all");
  const [outcomeFilter, setOutcomeFilter] =
    useState<NonNullable<AuditQueryParams["outcome"]>>("all");

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<ApiErrorShape | null>(null);
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  const loadReportsData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const [auditRes, templateRes] = await Promise.all([
          fetchAuditLogs(
            { actorType: actorFilter, outcome: outcomeFilter },
            { signal }
          ),
          fetchReportTemplates({ signal }),
        ]);

        if (!signal?.aborted) {
          setAuditLogs(auditRes.items);
          setTemplates(templateRes);
        }
      } catch (err) {
        if (!signal?.aborted) {
          setError(normalizeApiError(err));
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [actorFilter, outcomeFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadReportsData(controller.signal);
    return () => controller.abort();
  }, [loadReportsData]);

  const handleGenerateReport = async (template: ReportTemplate) => {
    setReportNotice(null);
    try {
      const result = await requestReportGeneration(template.id);
      setReportNotice(
        `Queued report "${template.title}" (Job ${result.jobId}: ${result.status}).`
      );
    } catch (err) {
      const normalized = normalizeApiError(err);
      setReportNotice(normalized.message);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reports & Audit Logs"
        description="Immutable ledger of autonomous agent proposals, analyst approvals, and report export templates"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void loadReportsData();
            }}
            disabled={isLoading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
            />
            Refresh Ledger
          </Button>
        }
      />

      {error && (
        <ErrorState
          message={error.message}
          details={error.details}
          onRetry={() => {
            void loadReportsData();
          }}
        />
      )}

      {/* Report Generation Templates */}
      <Card>
        <CardHeader className="border-b border-zinc-800/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Report Generation Templates</CardTitle>
              <CardDescription className="mt-1">
                Prepared service contracts for compliance and executive SOC
                reporting
              </CardDescription>
            </div>
            {isDemoMode && (
              <Badge variant="secondary" className="font-mono text-[10px]">
                Backend Export Pending Phase 2
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {reportNotice && (
            <div className="mb-4 rounded-md border border-zinc-800 bg-[#08080A] px-3 py-2 text-xs text-zinc-300">
              {reportNotice}
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-28 w-full rounded-lg" />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <EmptyState
              title="No report templates available"
              description="Report generation templates will appear once configured in the backend reporting service."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-lg border border-zinc-800/80 bg-[#08080A] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">
                        {tpl.title}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {tpl.format}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-400">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-800/60 pt-2.5">
                    <span className="font-mono text-[10px] uppercase text-zinc-500">
                      {tpl.operational ? "Ready" : "Phase 2 Service"}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!tpl.operational}
                      onClick={() => {
                        void handleGenerateReport(tpl);
                      }}
                      className="h-7 gap-1.5 text-[11px]"
                    >
                      <FileDown className="h-3 w-3" />
                      Generate
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Trail */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-zinc-800/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Recent Audit Trail</CardTitle>
            <CardDescription>
              Recorded containment proposals, escalations, and rule updates
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={actorFilter}
              onValueChange={(value) =>
                setActorFilter(
                  value as NonNullable<AuditQueryParams["actorType"]>
                )
              }
            >
              <SelectTrigger
                className="h-8 w-[140px]"
                aria-label="Filter audit logs by actor type"
              >
                <SelectValue placeholder="Actor Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actors</SelectItem>
                <SelectItem value="agent">Agents</SelectItem>
                <SelectItem value="analyst">Analysts</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={outcomeFilter}
              onValueChange={(value) =>
                setOutcomeFilter(
                  value as NonNullable<AuditQueryParams["outcome"]>
                )
              }
            >
              <SelectTrigger
                className="h-8 w-[135px]"
                aria-label="Filter audit logs by outcome"
              >
                <SelectValue placeholder="Outcome" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Outcomes</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2.5 p-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No matching audit records"
                description="No audit trail entries match the active actor or outcome filters."
                action={
                  actorFilter !== "all" || outcomeFilter !== "all" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setActorFilter("all");
                        setOutcomeFilter("all");
                      }}
                    >
                      Reset Filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Event ID</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Outcome</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs font-semibold text-zinc-100">
                      {entry.id}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-zinc-400 tabular-nums">
                      {formatSocTime(entry.timestamp)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-zinc-200">
                      {entry.actor}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-300">
                      {entry.action}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-zinc-400">
                      {entry.target}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          entry.outcome === "blocked"
                            ? "destructive"
                            : entry.outcome === "warning"
                            ? "secondary"
                            : "default"
                        }
                        className="capitalize"
                      >
                        {entry.outcome}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
