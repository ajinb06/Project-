import { useCallback, useEffect, useRef, useState } from "react";
import { APP_CONFIG } from "@/config/env";
import {
  connectTelemetryWebSocket,
  fetchAgents,
  fetchAlerts,
  fetchAuditLogs,
  fetchIncidents,
  fetchNetworkSummary,
  fetchNotifications,
  fetchOverviewAnalytics,
  getStoredAuthToken,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
  normalizeApiError,
} from "@/services";
import type {
  AiAgentInfo,
  ApiErrorShape,
  AuditLogEntry,
  DataSourceMode,
  Incident,
  KpiMetric,
  NetworkSecuritySummary,
  SecurityAlert,
  SecurityEventPoint,
  SeverityDistributionItem,
  SocNotification,
  TelemetryProvenance,
  TimeRangeOption,
} from "@/types";

export interface SocOverviewState {
  kpis: KpiMetric[];
  eventSeries: SecurityEventPoint[];
  severityDistribution: SeverityDistributionItem[];
  alerts: SecurityAlert[];
  incidents: Incident[];
  agents: AiAgentInfo[];
  networkSummary: NetworkSecuritySummary;
  notifications: SocNotification[];
  auditLogs: AuditLogEntry[];
  isLoading: boolean;
  isAnalyticsLoading: boolean;
  isRefreshing: boolean;
  error: ApiErrorShape | null;
  dataMode: DataSourceMode;
  isDemoMode: boolean;
  provenance: TelemetryProvenance;
  lastSyncedAt: string;
  timeRange: TimeRangeOption;
  setTimeRange: (range: TimeRangeOption) => void;
  refreshTelemetry: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const EMPTY_NETWORK_SUMMARY: NetworkSecuritySummary = {
  monitoredAssets: 0,
  assetBreakdown: {
    servers: 0,
    endpoints: 0,
    cloudWorkloads: 0,
    gateways: 0,
  },
  suspiciousConnections: 0,
  blockedConnections24h: 0,
  affectedNodeCount: 0,
  affectedNodes: [],
};

function formatUtcTimestamp(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} UTC`;
}

/**
 * Provides centralized SOC telemetry state via the service layer.
 * Supports explicit Demo Mode (isolated mock datasets) and FastAPI API Mode.
 */
export function useSocData(authRevision = 0): SocOverviewState {
  const [timeRange, setTimeRange] = useState<TimeRangeOption>("24H");
  const [kpis, setKpis] = useState<KpiMetric[]>([]);
  const [eventSeries, setEventSeries] = useState<SecurityEventPoint[]>([]);
  const [severityDistribution, setSeverityDistribution] = useState<
    SeverityDistributionItem[]
  >([]);
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [agents, setAgents] = useState<AiAgentInfo[]>([]);
  const [networkSummary, setNetworkSummary] = useState<NetworkSecuritySummary>(
    EMPTY_NETWORK_SUMMARY
  );
  const [notifications, setNotifications] = useState<SocNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [provenance, setProvenance] = useState<TelemetryProvenance>(
    APP_CONFIG.isDemoMode ? "demo_mock" : "verified_telemetry"
  );

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<ApiErrorShape | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("Pending sync");

  const hasLoadedInitiallyRef = useRef<boolean>(false);
  const activeTimeRangeRef = useRef<TimeRangeOption>(timeRange);
  activeTimeRangeRef.current = timeRange;

  const loadAllTelemetry = useCallback(
    async (
      requestedRange: TimeRangeOption,
      signal?: AbortSignal,
      isManualRefresh = false
    ) => {
      if (!APP_CONFIG.isDemoMode && !getStoredAuthToken()) {
        setKpis([]);
        setEventSeries([]);
        setSeverityDistribution([]);
        setAlerts([]);
        setIncidents([]);
        setAgents([]);
        setNetworkSummary(EMPTY_NETWORK_SUMMARY);
        setNotifications([]);
        setAuditLogs([]);
        setError({
          code: "AUTHENTICATION_REQUIRED",
          status: 401,
          message: "Sign in via the profile menu to load live FastAPI SOC telemetry.",
        });
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const [
          analyticsPayload,
          alertsRes,
          incidentsRes,
          agentsRes,
          networkRes,
          notificationsRes,
          auditRes,
        ] = await Promise.all([
          fetchOverviewAnalytics({ timeRange: requestedRange }, { signal }),
          fetchAlerts({ timeRange: requestedRange }, { signal }),
          fetchIncidents(undefined, { signal }),
          fetchAgents({ signal }),
          fetchNetworkSummary({ signal }),
          fetchNotifications({ signal }),
          fetchAuditLogs(undefined, { signal }),
        ]);

        if (signal?.aborted) {
          return;
        }

        setKpis(analyticsPayload.kpis);
        setEventSeries(analyticsPayload.eventSeries);
        setSeverityDistribution(analyticsPayload.severityDistribution);
        setProvenance(analyticsPayload.provenance);
        setAlerts(alertsRes.items);
        setIncidents(incidentsRes.items);
        setAgents(agentsRes.items);
        setNetworkSummary(networkRes);
        setNotifications(notificationsRes.items);
        setAuditLogs(auditRes.items);
        setLastSyncedAt(formatUtcTimestamp(new Date()));
        hasLoadedInitiallyRef.current = true;
      } catch (err) {
        if (signal?.aborted) {
          return;
        }
        setError(normalizeApiError(err));
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    hasLoadedInitiallyRef.current = false;
  }, [authRevision]);

  useEffect(() => {
    const controller = new AbortController();

    if (!hasLoadedInitiallyRef.current) {
      void loadAllTelemetry(timeRange, controller.signal, false);
      return () => controller.abort();
    }

    if (!APP_CONFIG.isDemoMode && !getStoredAuthToken()) {
      return;
    }

    let cancelled = false;
    setIsAnalyticsLoading(true);
    setError(null);

    void fetchOverviewAnalytics({ timeRange }, { signal: controller.signal })
      .then((analyticsPayload) => {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setKpis(analyticsPayload.kpis);
        setEventSeries(analyticsPayload.eventSeries);
        setSeverityDistribution(analyticsPayload.severityDistribution);
        setProvenance(analyticsPayload.provenance);
        setLastSyncedAt(formatUtcTimestamp(new Date()));
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setError(normalizeApiError(err));
      })
      .finally(() => {
        if (!cancelled && !controller.signal.aborted) {
          setIsAnalyticsLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [timeRange, authRevision, loadAllTelemetry]);

  const refreshTelemetry = useCallback(async () => {
    await loadAllTelemetry(activeTimeRangeRef.current, undefined, true);
  }, [loadAllTelemetry]);

  useEffect(() => {
    if (APP_CONFIG.isDemoMode) {
      return;
    }
    const token = getStoredAuthToken();
    if (!token) {
      return;
    }

    const disconnect = connectTelemetryWebSocket(token, (message) => {
      if (
        message.type === "telemetry.ingested" ||
        message.type === "incident.updated"
      ) {
        void loadAllTelemetry(activeTimeRangeRef.current, undefined, true);
      }
    });

    return () => disconnect();
  }, [authRevision, loadAllTelemetry]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
    void markNotificationReadRequest(id).catch(() => {
      // Non-blocking in Phase 1; backend sync error handling can be surfaced in Phase 2.
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    void markAllNotificationsReadRequest().catch(() => {
      // Non-blocking in Phase 1; backend sync error handling can be surfaced in Phase 2.
    });
  }, []);

  return {
    kpis,
    eventSeries,
    severityDistribution,
    alerts,
    incidents,
    agents,
    networkSummary,
    notifications,
    auditLogs,
    isLoading,
    isAnalyticsLoading,
    isRefreshing,
    error,
    dataMode: APP_CONFIG.dataMode,
    isDemoMode: APP_CONFIG.isDemoMode,
    provenance,
    lastSyncedAt,
    timeRange,
    setTimeRange,
    refreshTelemetry,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
