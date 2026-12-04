import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  FileText,
  Menu,
  Search,
  Settings,
  Shield,
  User,
} from "lucide-react";
import { SeverityBadge } from "@/components/common/SeverityBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useGlobalSearch } from "@/hooks";
import { cn } from "@/lib/utils";
import type { SocNotification } from "@/types";

interface TopNavbarProps {
  onOpenMobileMenu: () => void;
  notifications: SocNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  lastSyncedAt: string;
}

export function TopNavbar({
  onOpenMobileMenu,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  lastSyncedAt,
}: TopNavbarProps) {
  const navigate = useNavigate();
  const { query, setQuery, results } = useGlobalSearch();
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showResultsDropdown = searchFocused && query.trim().length > 0;

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-zinc-800/90 bg-[#08080A]/95 px-4 backdrop-blur-md lg:px-6">
      {/* Left: Mobile Trigger + Compact Brand Title */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
          aria-label="Open navigation sidebar"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="flex items-center gap-2 lg:hidden">
          <Shield className="h-4 w-4 text-zinc-100" />
          <span className="text-sm font-bold tracking-wider text-zinc-100">
            RESILINET-SOC
          </span>
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
            SOC-CORE v1.0
          </span>
          <span className="text-xs text-zinc-400">
            Autonomous Threat Triage &amp; Containment
          </span>
        </div>
      </div>

      {/* Center: Global Search Interface */}
      <div
        ref={searchContainerRef}
        className="relative flex-1 max-w-md mx-2"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            ref={searchInputRef}
            value={query}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search alerts, IPs, incidents, agents, or nodes..."
            className="h-9 bg-[#0E0E11] pl-9 pr-14 text-xs"
            aria-label="Global SOC search"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-2 hidden rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
            Ctrl+K
          </kbd>
        </div>

        {showResultsDropdown && (
          <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-zinc-800 bg-[#0E0E11] shadow-2xl">
            <div className="border-b border-zinc-800 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Global Telemetry Matches ({results.length})
            </div>

            {results.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-zinc-400">
                No alerts, incidents, agents, or nodes match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/70">
                {results.map((item) => (
                  <button
                    key={`${item.category}-${item.id}`}
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      setQuery("");
                      navigate(item.route);
                    }}
                    className="flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-800/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-200">
                          {item.category}
                        </span>
                        <span className="truncate text-xs font-medium text-zinc-100">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-zinc-400">
                        {item.subtitle}
                      </p>
                    </div>
                    {item.severity && <SeverityBadge severity={item.severity} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: System Status, Notifications, User Profile */}
      <div className="flex items-center gap-2.5">
        {/* System Status Indicator */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="hidden items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/15 md:inline-flex"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-mono text-[11px]">OPERATIONAL</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>System Health Telemetry</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="space-y-2 px-2.5 py-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Multi-Agent Mesh</span>
                <span className="font-mono text-emerald-400">5 / 5 Active</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Ingestion Pipeline</span>
                <span className="font-mono text-emerald-400">Healthy</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Last Sync</span>
                <span className="font-mono text-zinc-200">{lastSyncedAt}</span>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="relative h-9 w-9 border-zinc-800 bg-[#0E0E11]"
              aria-label="Open notifications"
            >
              <Bell className="h-4 w-4 text-zinc-300" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-xs font-semibold text-zinc-200">
                SOC Notifications
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
            </div>
            <DropdownMenuSeparator />
            <div className="max-h-72 overflow-y-auto">
              {notifications.map((notif) => (
                <DropdownMenuItem
                  key={notif.id}
                  onClick={() => {
                    onMarkNotificationRead(notif.id);
                    navigate(notif.route);
                  }}
                  className={cn(
                    "flex flex-col items-start gap-1 py-2.5",
                    !notif.read && "bg-zinc-800/40"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-100">
                      {notif.title}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      {notif.timestamp}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    {notif.description}
                  </p>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-md border border-zinc-800 bg-[#0E0E11] px-2 py-1.5 text-left transition-colors hover:border-zinc-700"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-800 font-mono text-[11px] font-semibold text-zinc-100 border border-zinc-700">
                AS
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-medium leading-none text-zinc-100">
                  A. Sharma
                </p>
                <p className="mt-0.5 text-[10px] leading-none text-zinc-400">
                  Tier-3 SOC Lead
                </p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-zinc-400 sm:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-xs font-semibold text-zinc-100">
                  Aarav Sharma
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  soc-lead@resilinet.local
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/reports")}>
              <FileText className="h-3.5 w-3.5 text-zinc-400" />
              Reports &amp; Audit Logs
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
              Console Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              <User className="h-3.5 w-3.5 text-zinc-500" />
              Auth Enabled in Phase 2
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
