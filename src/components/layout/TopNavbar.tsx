import { type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  FileText,
  LogIn,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  User,
} from "lucide-react";
import { SeverityBadge } from "@/components/common/SeverityBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { SocAuthState } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { isAgentAvailable } from "@/services";
import type { AiAgentInfo, SocNotification } from "@/types";

interface TopNavbarProps {
  onOpenMobileMenu: () => void;
  notifications: SocNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  lastSyncedAt: string;
  agents: AiAgentInfo[];
  isDemoMode: boolean;
  hasError?: boolean;
  authState: SocAuthState;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "SO";
}

export function TopNavbar({
  onOpenMobileMenu,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  lastSyncedAt,
  agents,
  isDemoMode,
  hasError = false,
  authState,
}: TopNavbarProps) {
  const navigate = useNavigate();
  const {
    query,
    setQuery,
    results,
    isSearching,
    error: searchError,
  } = useGlobalSearch();
  const [searchFocused, setSearchFocused] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.read).length;
  const availableAgents = agents.filter(isAgentAvailable).length;
  const totalAgents = agents.length;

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

  const statusPillLabel = hasError
    ? "DEGRADED"
    : isDemoMode
    ? "DEMO MODE"
    : "OPERATIONAL";

  const statusPillClass = hasError
    ? "border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/15"
    : isDemoMode
    ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15"
    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15";

  const statusDotClass = hasError
    ? "bg-red-500"
    : isDemoMode
    ? "bg-amber-400"
    : "bg-emerald-500 animate-pulse";

  const displayName = isDemoMode
    ? "A. Sharma (Demo)"
    : authState.user?.fullName ?? "Sign In Required";
  const displayRole = isDemoMode
    ? "Demo Profile"
    : authState.user?.roles.join(", ") || "Unauthenticated";
  const displayInitials = isDemoMode
    ? "AS"
    : authState.user
    ? getInitials(authState.user.fullName)
    : "??";

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await authState.login(usernameInput, passwordInput);
    if (ok) {
      setPasswordInput("");
      setLoginDialogOpen(false);
    }
  };

  return (
    <>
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
              Threat Triage &amp; Analyst-Controlled Containment
            </span>
          </div>
        </div>

        {/* Center: Global Search Interface */}
        <div
          ref={searchContainerRef}
          className="relative mx-2 flex-1 max-w-md"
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
              <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <span>
                  {isDemoMode ? "Demo Index Matches" : "Telemetry Matches"} (
                  {results.length})
                </span>
                {isSearching && (
                  <span className="font-mono text-[10px] text-zinc-500">
                    Searching...
                  </span>
                )}
              </div>

              {searchError ? (
                <div className="px-4 py-5 text-center text-xs text-red-300">
                  {searchError.message}
                </div>
              ) : !isSearching && results.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-zinc-400">
                  No alerts, incidents, agents, or nodes match &ldquo;{query}
                  &rdquo;.
                </div>
              ) : (
                <div className="max-h-72 divide-y divide-zinc-800/70 overflow-y-auto">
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
                      {item.severity && (
                        <SeverityBadge severity={item.severity} />
                      )}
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
                className={cn(
                  "hidden items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors md:inline-flex",
                  statusPillClass
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", statusDotClass)} />
                <span className="font-mono text-[11px]">{statusPillLabel}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>Console Telemetry Status</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-2 px-2.5 py-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Data Source</span>
                  <span
                    className={cn(
                      "font-mono",
                      isDemoMode ? "text-amber-300" : "text-emerald-400"
                    )}
                  >
                    {isDemoMode ? "Demo Mock Feed" : "FastAPI Backend"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Multi-Agent Mesh</span>
                  <span className="font-mono text-zinc-200">
                    {availableAgents} / {totalAgents} Available
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">API Connection</span>
                  <span
                    className={cn(
                      "font-mono",
                      hasError
                        ? "text-red-400"
                        : isDemoMode
                        ? "text-zinc-400"
                        : "text-emerald-400"
                    )}
                  >
                    {hasError
                      ? "Error"
                      : isDemoMode
                      ? "Standby (Demo)"
                      : "Healthy"}
                  </span>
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
                {notifications.length === 0 ? (
                  <div className="px-3 py-6 text-center text-xs text-zinc-400">
                    No SOC notifications available.
                  </div>
                ) : (
                  notifications.map((notif) => (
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
                  ))
                )}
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
                <div className="flex h-6 w-6 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 font-mono text-[11px] font-semibold text-zinc-100">
                  {displayInitials}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-medium leading-none text-zinc-100">
                    {displayName}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-none text-zinc-400">
                    {displayRole}
                  </p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-zinc-400 sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-xs font-semibold text-zinc-100">
                    {isDemoMode
                      ? "Aarav Sharma"
                      : authState.user?.fullName ?? "Guest Session"}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-400">
                    {isDemoMode
                      ? "soc-lead@resilinet.local (Demo)"
                      : authState.user?.email ?? "Not signed in"}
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
              {isDemoMode ? (
                <DropdownMenuItem disabled>
                  <User className="h-3.5 w-3.5 text-zinc-500" />
                  Auth Active in API Mode
                </DropdownMenuItem>
              ) : authState.isAuthenticated ? (
                <DropdownMenuItem onClick={authState.logout}>
                  <LogOut className="h-3.5 w-3.5 text-zinc-400" />
                  Sign Out
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => {
                    authState.clearAuthError();
                    setLoginDialogOpen(true);
                  }}
                >
                  <LogIn className="h-3.5 w-3.5 text-zinc-400" />
                  Sign In to FastAPI
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <Dialog open={loginDialogOpen} onOpenChange={setLoginDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Sign In to ResiliNet-SOC API</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="soc-username"
                className="text-xs font-medium text-zinc-300"
              >
                Username
              </label>
              <Input
                id="soc-username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="analyst"
                autoComplete="username"
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="soc-password"
                className="text-xs font-medium text-zinc-300"
              >
                Password
              </label>
              <Input
                id="soc-password"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            {authState.authError && (
              <p className="rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300">
                {authState.authError.message}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLoginDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={authState.isAuthenticating}
              >
                {authState.isAuthenticating ? "Signing In..." : "Sign In"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
