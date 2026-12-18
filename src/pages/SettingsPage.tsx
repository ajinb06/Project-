import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { APP_CONFIG } from "@/config/env";
import type { SettingDescriptor } from "@/types";

const RUNTIME_SETTINGS: SettingDescriptor[] = [
  {
    id: "data-provider-mode",
    label: "Data Provider Mode (VITE_DATA_MODE)",
    value: APP_CONFIG.isDemoMode ? "Demo Mock Mode" : "FastAPI Backend Mode",
    description:
      "Controls whether services query isolated Phase 1 demo datasets or the FastAPI REST API.",
    operational: true,
    category: "runtime",
  },
  {
    id: "api-base-url",
    label: "Backend Base URL (VITE_API_BASE_URL)",
    value: APP_CONFIG.apiBaseUrl,
    description:
      "Target base URL used by apiClient when VITE_DATA_MODE=api.",
    operational: true,
    category: "runtime",
  },
  {
    id: "api-timeout",
    label: "API Request Timeout (VITE_API_TIMEOUT_MS)",
    value: `${APP_CONFIG.apiTimeoutMs} ms`,
    description:
      "AbortController timeout applied to outgoing REST requests.",
    operational: true,
    category: "runtime",
  },
];

const PLANNED_SETTINGS: SettingDescriptor[] = [
  {
    id: "autonomous-containment",
    label: "Autonomous Containment Execution",
    value: "Disabled · Analyst Approval Required",
    description:
      "Containment playbooks cannot execute autonomously without explicit analyst authorization in backend workflows.",
    operational: false,
    category: "security_policy",
  },
  {
    id: "rbac-auth",
    label: "Analyst Authentication & RBAC",
    value: APP_CONFIG.isDemoMode
      ? "Standby (Demo Mode)"
      : "JWT Bearer + RBAC Active",
    description:
      "Token-based FastAPI authentication and role-based permissions via apiClient.setAuthTokenProvider.",
    operational: !APP_CONFIG.isDemoMode,
    category: "security_policy",
  },
  {
    id: "display-timezone",
    label: "Clock & Theme Standard",
    value: "UTC (ISO-8601) · Charcoal",
    description:
      "Fixed console formatting and SOC visual profile (read-only in Phase 1).",
    operational: false,
    category: "display",
  },
];

function SettingRow({ item }: { item: SettingDescriptor }) {
  return (
    <div className="space-y-1 rounded-md border border-zinc-800 bg-[#08080A] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-200">{item.label}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-zinc-300">
            {item.value}
          </span>
          <Badge variant={item.operational ? "default" : "secondary"}>
            {item.operational ? "Env Configured" : "Visual / Phase 2"}
          </Badge>
        </div>
      </div>
      <p className="text-[11px] text-zinc-500">{item.description}</p>
    </div>
  );
}

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Console Settings"
        description="Runtime environment configuration and Phase 2 backend policy placeholders (read-only in Phase 1)"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Telemetry &amp; API Runtime Config</CardTitle>
            <CardDescription>
              Active frontend configuration resolved from Vite environment
              variables (.env)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {RUNTIME_SETTINGS.map((item) => (
              <SettingRow key={item.id} item={item} />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security Policy &amp; Console Preferences</CardTitle>
            <CardDescription>
              Static indicators in Phase 1; runtime editing will connect to
              FastAPI configuration endpoints later
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {PLANNED_SETTINGS.map((item) => (
              <SettingRow key={item.id} item={item} />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
