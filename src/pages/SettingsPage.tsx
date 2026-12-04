import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Console Settings"
        description="RESILINET-SOC Phase 1 UI configuration and telemetry integration parameters"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Telemetry Data Source</CardTitle>
            <CardDescription>
              Current frontend build operates on isolated mock telemetry modules
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-[#08080A] px-3 py-2.5">
              <span className="text-zinc-300">Data Provider Mode</span>
              <Badge>Mock Data (Phase 1)</Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-[#08080A] px-3 py-2.5">
              <span className="text-zinc-300">Autonomous Containment</span>
              <Badge variant="secondary">Disabled in UI Phase 1</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Display &amp; Alert Preferences</CardTitle>
            <CardDescription>
              Enterprise SOC theme and timezone formatting standards
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-[#08080A] px-3 py-2.5">
              <span className="text-zinc-300">Clock Standard</span>
              <span className="font-mono text-zinc-200">UTC (ISO-8601)</span>
            </div>
            <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-[#08080A] px-3 py-2.5">
              <span className="text-zinc-300">Theme Profile</span>
              <span className="font-mono text-zinc-200">
                Neutral Black / Charcoal
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
