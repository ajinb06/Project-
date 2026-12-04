import { Badge } from "@/components/ui/badge";
import {
  AGENT_STATUS_META,
  ALERT_STATUS_META,
  INCIDENT_STATUS_META,
  NODE_STATE_META,
} from "@/lib/severity";
import { cn } from "@/lib/utils";
import type {
  AgentOperationalStatus,
  AlertStatus,
  IncidentStatus,
  NetworkNodeState,
} from "@/types";

type StatusBadgeProps =
  | { kind: "alert"; status: AlertStatus; className?: string }
  | { kind: "incident"; status: IncidentStatus; className?: string }
  | { kind: "agent"; status: AgentOperationalStatus; className?: string }
  | { kind: "node"; status: NetworkNodeState; className?: string };

export function StatusBadge(props: StatusBadgeProps) {
  let label = "";
  let badgeClass = "";
  let dotClass = "";
  let pulse = false;

  switch (props.kind) {
    case "alert": {
      const meta = ALERT_STATUS_META[props.status];
      label = meta.label;
      badgeClass = meta.badgeClass;
      dotClass = meta.dotClass;
      break;
    }
    case "incident": {
      const meta = INCIDENT_STATUS_META[props.status];
      label = meta.label;
      badgeClass = meta.badgeClass;
      dotClass = meta.dotClass;
      break;
    }
    case "agent": {
      const meta = AGENT_STATUS_META[props.status];
      label = meta.label;
      badgeClass = meta.badgeClass;
      dotClass = meta.dotClass;
      pulse = meta.pulse;
      break;
    }
    case "node": {
      const meta = NODE_STATE_META[props.status];
      label = meta.label;
      badgeClass = meta.badgeClass;
      dotClass = meta.dotClass;
      break;
    }
  }

  return (
    <Badge
      variant="outline"
      className={cn("font-medium", badgeClass, props.className)}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full shrink-0",
          dotClass,
          pulse && "animate-pulse"
        )}
        aria-hidden="true"
      />
      <span>{label}</span>
    </Badge>
  );
}
