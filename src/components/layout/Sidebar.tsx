import { NavLink } from "react-router-dom";
import {
  Bot,
  FileText,
  LayoutDashboard,
  Network,
  SearchCode,
  Settings,
  Shield,
  ShieldAlert,
  Siren,
  X,
} from "lucide-react";
import type { SocOverviewState } from "@/hooks/use-soc-data";
import { cn } from "@/lib/utils";
import { isAgentAvailable } from "@/services";
import type { NavItemConfig } from "@/types";

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  socState: SocOverviewState;
}

const NAV_ICON_MAP: Record<NavItemConfig["icon"], typeof LayoutDashboard> = {
  "layout-dashboard": LayoutDashboard,
  "shield-alert": ShieldAlert,
  siren: Siren,
  "search-code": SearchCode,
  bot: Bot,
  network: Network,
  "file-text": FileText,
  settings: Settings,
};

const BASE_NAVIGATION: Omit<NavItemConfig, "badge">[] = [
  { id: "overview", label: "Overview", path: "/", icon: "layout-dashboard" },
  {
    id: "alerts",
    label: "Security Alerts",
    path: "/alerts",
    icon: "shield-alert",
  },
  { id: "incidents", label: "Incidents", path: "/incidents", icon: "siren" },
  {
    id: "investigation",
    label: "Threat Investigation",
    path: "/investigation",
    icon: "search-code",
  },
  { id: "agents", label: "AI Agents", path: "/agents", icon: "bot" },
  {
    id: "topology",
    label: "Network Topology",
    path: "/topology",
    icon: "network",
  },
  {
    id: "reports",
    label: "Reports & Audit Logs",
    path: "/reports",
    icon: "file-text",
  },
  { id: "settings", label: "Settings", path: "/settings", icon: "settings" },
];

function SidebarContent({
  socState,
  onNavigate,
}: {
  socState: SocOverviewState;
  onNavigate?: () => void;
}) {
  const openAlertsCount = socState.alerts.filter(
    (a) => a.status === "open" || a.status === "triaging"
  ).length;
  const activeIncidentsCount = socState.incidents.filter(
    (inc) => inc.status !== "mitigated"
  ).length;
  const availableAgentCount = socState.agents.filter(isAgentAvailable).length;
  const totalAgentCount = socState.agents.length;

  const badgeById: Record<string, number | undefined> = {
    alerts: openAlertsCount > 0 ? openAlertsCount : undefined,
    incidents: activeIncidentsCount > 0 ? activeIncidentsCount : undefined,
  };

  const allAgentsOnline =
    totalAgentCount > 0 && availableAgentCount === totalAgentCount;

  return (
    <div className="flex h-full flex-col border-r border-zinc-800/90 bg-[#08080A]">
      {/* Brand Header */}
      <div className="flex items-start gap-3 border-b border-zinc-800/90 px-4 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100">
          <Shield className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-bold tracking-wider text-zinc-50">
              RESILINET-SOC
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-zinc-400">
            Multi-Agent Threat Triage &amp; Analyst-Authorized Containment
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
          Operations Console
        </p>

        <nav className="space-y-1" aria-label="Main Navigation">
          {BASE_NAVIGATION.map((item) => {
            const Icon = NAV_ICON_MAP[item.icon];
            const badge = badgeById[item.id];
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === "/"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "group flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                    isActive
                      ? "border border-zinc-700/80 bg-zinc-800/90 text-zinc-50"
                      : "border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          isActive
                            ? "text-zinc-100"
                            : "text-zinc-500 group-hover:text-zinc-300"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {typeof badge === "number" && (
                      <span
                        className={cn(
                          "ml-2 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                          item.id === "incidents"
                            ? "border border-red-500/30 bg-red-500/15 text-red-400"
                            : "border border-zinc-800 bg-zinc-900 text-zinc-300"
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer Telemetry Pill */}
      <div className="border-t border-zinc-800/90 p-3">
        <div className="rounded-lg border border-zinc-800 bg-[#0E0E11] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-zinc-300">Agent Mesh</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-mono text-[10px]",
                socState.error
                  ? "text-red-400"
                  : allAgentsOnline
                  ? "text-emerald-400"
                  : "text-amber-400"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  socState.error
                    ? "bg-red-500"
                    : allAgentsOnline
                    ? "animate-pulse bg-emerald-500"
                    : "bg-amber-500"
                )}
              />
              {availableAgentCount}/{totalAgentCount} AVAILABLE
            </span>
          </div>
          <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
            {socState.isDemoMode
              ? "Phase 1 UI · Demo Data Mode"
              : "FastAPI Backend Mode"}
          </p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  socState,
}: SidebarProps) {
  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        <SidebarContent socState={socState} />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 z-20 rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent socState={socState} onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}
