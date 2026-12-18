import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  message: string;
  details?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Telemetry Request Failed",
  message,
  details,
  onRetry,
  retryLabel = "Retry Sync",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3.5 sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-400">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-xs font-semibold text-red-200">{title}</h3>
          <p className="mt-0.5 text-xs text-zinc-300">{message}</p>
          {details && (
            <p className="mt-1 font-mono text-[11px] text-zinc-400">
              {details}
            </p>
          )}
        </div>
      </div>

      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="h-8 shrink-0 gap-1.5 border-red-500/30 bg-[#0E0E11] text-xs text-zinc-100 hover:bg-red-500/15"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
