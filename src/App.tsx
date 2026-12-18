import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth, useSocData } from "@/hooks";
import { SocLayout } from "@/layouts/SocLayout";
import { AgentsPage } from "@/pages/AgentsPage";
import { AlertsPage } from "@/pages/AlertsPage";
import { IncidentsPage } from "@/pages/IncidentsPage";
import { InvestigationPage } from "@/pages/InvestigationPage";
import { NetworkTopologyPage } from "@/pages/NetworkTopologyPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { ReportsAuditPage } from "@/pages/ReportsAuditPage";
import { SettingsPage } from "@/pages/SettingsPage";

export function App() {
  const authState = useAuth();
  const socState = useSocData(authState.authRevision);

  return (
    <TooltipProvider delayDuration={200}>
      <BrowserRouter>
        <Routes>
          <Route
            element={<SocLayout socState={socState} authState={authState} />}
          >
            <Route path="/" element={<OverviewPage socState={socState} />} />
            <Route path="/alerts" element={<AlertsPage socState={socState} />} />
            <Route
              path="/incidents"
              element={<IncidentsPage socState={socState} />}
            />
            <Route
              path="/investigation"
              element={<InvestigationPage socState={socState} />}
            />
            <Route path="/agents" element={<AgentsPage socState={socState} />} />
            <Route
              path="/topology"
              element={<NetworkTopologyPage socState={socState} />}
            />
            <Route
              path="/reports"
              element={<ReportsAuditPage socState={socState} />}
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
