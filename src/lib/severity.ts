import type {
  AgentOperationalStatus,
  AlertStatus,
  IncidentStatus,
  NetworkNodeState,
  ThreatSeverity,
} from "@/types";

export const SEVERITY_ORDER: Record<ThreatSeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export interface SeverityStyleMeta {
  label: string;
  badgeClass: string;
  dotClass: string;
  chartColor: string;
}

export const SEVERITY_META: Record<ThreatSeverity, SeverityStyleMeta> = {
  critical: {
    label: "Critical",
    badgeClass:
      "border-red-500/35 bg-red-500/12 text-red-400 hover:bg-red-500/20",
    dotClass: "bg-red-500",
    chartColor: "#EF4444",
  },
  high: {
    label: "High",
    badgeClass:
      "border-orange-500/35 bg-orange-500/12 text-orange-400 hover:bg-orange-500/20",
    dotClass: "bg-orange-500",
    chartColor: "#F97316",
  },
  medium: {
    label: "Medium",
    badgeClass:
      "border-yellow-500/35 bg-yellow-500/12 text-yellow-400 hover:bg-yellow-500/20",
    dotClass: "bg-yellow-500",
    chartColor: "#EAB308",
  },
  low: {
    label: "Low",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/12 text-emerald-400 hover:bg-emerald-500/20",
    dotClass: "bg-emerald-500",
    chartColor: "#22C55E",
  },
};

export const ALERT_STATUS_META: Record<
  AlertStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  open: {
    label: "Open",
    badgeClass: "border-red-500/30 bg-red-500/10 text-red-300",
    dotClass: "bg-red-400",
  },
  triaging: {
    label: "Triaging",
    badgeClass: "border-zinc-600/60 bg-zinc-800/80 text-zinc-200",
    dotClass: "bg-zinc-300",
  },
  contained: {
    label: "Contained",
    badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    dotClass: "bg-amber-400",
  },
  resolved: {
    label: "Resolved",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
};

export const INCIDENT_STATUS_META: Record<
  IncidentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  containment_active: {
    label: "Containment Active",
    badgeClass: "border-zinc-500/50 bg-zinc-800 text-zinc-100",
    dotClass: "bg-zinc-200",
  },
  investigating: {
    label: "Investigating",
    badgeClass: "border-orange-500/35 bg-orange-500/15 text-orange-300",
    dotClass: "bg-orange-400",
  },
  escalated: {
    label: "Escalated",
    badgeClass: "border-red-500/35 bg-red-500/15 text-red-300",
    dotClass: "bg-red-400",
  },
  mitigated: {
    label: "Mitigated",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
};

export const AGENT_STATUS_META: Record<
  AgentOperationalStatus,
  { label: string; badgeClass: string; dotClass: string; pulse: boolean }
> = {
  active: {
    label: "Active",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-500",
    pulse: true,
  },
  analyzing: {
    label: "Analyzing",
    badgeClass: "border-zinc-600/60 bg-zinc-800 text-zinc-200",
    dotClass: "bg-zinc-200",
    pulse: true,
  },
  idle: {
    label: "Standby",
    badgeClass: "border-zinc-800 bg-zinc-900 text-zinc-400",
    dotClass: "bg-zinc-500",
    pulse: false,
  },
  degraded: {
    label: "Degraded",
    badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    dotClass: "bg-amber-500",
    pulse: true,
  },
  disconnected: {
    label: "Disconnected",
    badgeClass: "border-red-500/30 bg-red-500/10 text-red-400",
    dotClass: "bg-red-500",
    pulse: false,
  },
  unavailable: {
    label: "Unavailable",
    badgeClass: "border-zinc-700 bg-zinc-900/90 text-zinc-400",
    dotClass: "bg-zinc-600",
    pulse: false,
  },
};

export const NODE_STATE_META: Record<
  NetworkNodeState,
  { label: string; badgeClass: string; dotClass: string }
> = {
  healthy: {
    label: "Healthy",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-500",
  },
  at_risk: {
    label: "At Risk",
    badgeClass: "border-orange-500/35 bg-orange-500/12 text-orange-400",
    dotClass: "bg-orange-500",
  },
  isolated: {
    label: "Isolated",
    badgeClass: "border-red-500/35 bg-red-500/12 text-red-400",
    dotClass: "bg-red-500",
  },
};
