import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNavbar } from "@/components/layout/TopNavbar";
import type { SocOverviewState } from "@/hooks/use-soc-data";

interface SocLayoutProps {
  socState: SocOverviewState;
}

export function SocLayout({ socState }: SocLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopNavbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={socState.notifications}
          onMarkNotificationRead={socState.markNotificationRead}
          onMarkAllRead={socState.markAllNotificationsRead}
          lastSyncedAt={socState.lastSyncedAt}
        />

        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
          <div className="mx-auto max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
