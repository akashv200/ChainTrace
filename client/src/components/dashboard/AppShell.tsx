import { type PropsWithChildren, useEffect, useState } from "react";
import { Bell, Bot, Database, Search, Server, UserCircle2, Zap } from "lucide-react";
import { domains } from "../../data/domainConfig";
import { useChainTraceStore } from "../../store/useChainTraceStore";
import { usePlatformSettingsStore } from "../../store/usePlatformSettingsStore";
import { cn } from "../../lib/utils";
import { API_BASE } from "../../services/api";

const AI_SERVICE_BASE = import.meta.env.VITE_AI_SERVICE_URL ?? "http://localhost:5005";
const AI_SERVICE_HOST = AI_SERVICE_BASE.replace(/^https?:\/\//, "");

interface ServiceStatus {
  postgresql: boolean;
  ganache: boolean;
  aiService: boolean;
}

export interface DashboardNavItem {
  label: string;
  targetId: string;
}

const defaultNavItems: DashboardNavItem[] = [
  { label: "Overview", targetId: "overview-section" },
  { label: "Products", targetId: "products-section" },
  { label: "Checkpoints", targetId: "checkpoints-section" },
  { label: "Verification", targetId: "verification-section" },
  { label: "3D Warehouse", targetId: "warehouse-section" },
  { label: "Reports", targetId: "reports-section" },
  { label: "AI Assistant", targetId: "ai-assistant-section" },
  { label: "Integrations", targetId: "integrations-section" }
];

interface AppShellProps extends PropsWithChildren {
  navItems?: DashboardNavItem[];
  dashboardLabel?: string;
  dashboardDescription?: string;
}

export default function AppShell({ children, navItems, dashboardLabel, dashboardDescription }: AppShellProps) {
  const activeDomain = useChainTraceStore((state) => state.activeDomain);
  const setDomain = useChainTraceStore((state) => state.setDomain);
  const domain = domains.find((item) => item.key === activeDomain) ?? domains[0];
  const notifications = useChainTraceStore((state) => state.notifications);
  const profile = usePlatformSettingsStore((state) => state.settings.profile);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const sidebarNavItems = navItems ?? defaultNavItems;
  const [activeTarget, setActiveTarget] = useState(sidebarNavItems[0]?.targetId ?? "overview-section");
  const [showAI, setShowAI] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>({
    postgresql: false,
    ganache: false,
    aiService: false
  });

  // Check service health on mount and periodically
  useEffect(() => {
    async function checkServiceHealth() {
      const status: ServiceStatus = { postgresql: false, ganache: false, aiService: false };

      // Check PostgreSQL via backend API
      try {
        const response = await fetch(`${API_BASE}/health`);
        if (response.ok) {
          status.postgresql = true;
        }
      } catch {
        // PostgreSQL not reachable
      }

      // Check Ganache
      try {
        const response = await fetch("http://127.0.0.1:7545", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 })
        });
        if (response.ok) {
          status.ganache = true;
        }
      } catch {
        // Ganache not reachable
      }

      // Check AI Service
      try {
        const response = await fetch(`${AI_SERVICE_BASE}/health`);
        if (response.ok) {
          status.aiService = true;
        }
      } catch {
        // AI service not reachable
      }

      setServiceStatus(status);
    }

    void checkServiceHealth();
    const interval = setInterval(checkServiceHealth, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, []);

  function navigateToSection(targetId: string) {
    const section = document.getElementById(targetId);
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveTarget(targetId);
  }

  useEffect(() => {
    const hashTarget = window.location.hash.replace(/^#/, "");
    if (!hashTarget) return;
    if (!sidebarNavItems.some((item) => item.targetId === hashTarget)) return;

    const frame = window.requestAnimationFrame(() => {
      const section = document.getElementById(hashTarget);
      if (!section) return;
      section.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveTarget(hashTarget);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [sidebarNavItems]);

  function handleBotClick() {
    const currentPath = window.location.pathname;
    if (currentPath === "/dashboard") {
      navigateToSection("ai-assistant-section");
    } else {
      window.location.href = "/dashboard";
    }
    setShowAI(!showAI);
  }

  function handleLogout() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    window.location.href = "/login";
  }

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest(".relative")) {
        setShowNotifications(false);
        setShowProfile(false);
        setShowStatus(false);
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-[1500px] gap-5 px-4 py-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:px-6">
      <aside className="self-start rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Domain</p>
          <select
            value={activeDomain}
            onChange={(event) => setDomain(event.target.value as typeof activeDomain)}
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {domains.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{domain.subtitle}</p>
        </div>

        <nav className="space-y-1">
          {sidebarNavItems.map((item) => (
            <button
              key={item.targetId}
              type="button"
              onClick={() => navigateToSection(item.targetId)}
              className={cn(
                "w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition",
                activeTarget === item.targetId
                  ? "bg-brand-gradient text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="space-y-5">
        <header className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase text-slate-500">{dashboardLabel ?? "Domain dashboard"}</p>
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{domain.name} Control Center</h1>
              {dashboardDescription ? <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{dashboardDescription}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <Search className="h-4 w-4" />
                Search products, tx hash...
              </div>
              <div className="relative">
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={cn(
                    "relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 transition dark:border-slate-700 dark:text-slate-300",
                    showNotifications && "bg-slate-100 dark:bg-slate-800"
                  )}
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900"></span>
                  )}
                </button>
                
                {showNotifications && (
                  <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                    <div className="border-b border-slate-100 p-3 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Live Notifications</p>
                    </div>
                    <div className="max-h-80 overflow-y-auto pt-2">
                      {notifications.length > 0 ? (
                        notifications.map((n) => (
                          <div key={n.id} className="mb-1 rounded-xl p-3 transition hover:bg-slate-50 dark:hover:bg-slate-800">
                            <div className="flex items-start gap-2">
                              <div className={cn(
                                "mt-1 h-2 w-2 shrink-0 rounded-full",
                                n.severity === 'critical' ? 'bg-red-500' : n.severity === 'warning' ? 'bg-amber-500' : 'bg-brand-blue'
                              )} />
                              <div>
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                                <p className="mt-0.5 text-[11px] leading-tight text-slate-500 dark:text-slate-400">{n.message}</p>
                                <p className="mt-1 text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleTimeString()}</p>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-8 text-center">
                          <p className="text-xs text-slate-400">No active alerts for your organization.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  onClick={() => setShowStatus(!showStatus)}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition",
                    serviceStatus.postgresql && serviceStatus.ganache
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300"
                      : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300"
                  )}
                  title="System Status"
                >
                  <Zap className={cn("h-3.5 w-3.5", serviceStatus.postgresql && serviceStatus.ganache ? "text-emerald-500" : "text-amber-500")} />
                  <span className="hidden sm:inline">System</span>
                </button>

                {showStatus && (
                  <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                    <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Infrastructure Status</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Auto-refreshes every 30 seconds</p>
                    </div>
                    <div className="mt-3 space-y-2">
                      {/* PostgreSQL */}
                      <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <div className="flex items-center gap-2">
                          <Database className="h-4 w-4 text-slate-500" />
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">PostgreSQL</p>
                            <p className="text-[10px] text-slate-500">localhost:5433</p>
                          </div>
                        </div>
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          serviceStatus.postgresql
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                        )}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", serviceStatus.postgresql ? "bg-emerald-500" : "bg-red-500")} />
                          {serviceStatus.postgresql ? "Connected" : "Offline"}
                        </span>
                      </div>

                      {/* Ganache */}
                      <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <div className="flex items-center gap-2">
                          <Server className="h-4 w-4 text-slate-500" />
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Ganache</p>
                            <p className="text-[10px] text-slate-500">127.0.0.1:7545</p>
                          </div>
                        </div>
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          serviceStatus.ganache
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                        )}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", serviceStatus.ganache ? "bg-emerald-500" : "bg-red-500")} />
                          {serviceStatus.ganache ? "Connected" : "Offline"}
                        </span>
                      </div>

                      {/* AI Service */}
                      <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <div className="flex items-center gap-2">
                          <Bot className="h-4 w-4 text-slate-500" />
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">AI Service</p>
                            <p className="text-[10px] text-slate-500">{AI_SERVICE_HOST}</p>
                          </div>
                        </div>
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          serviceStatus.aiService
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                        )}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", serviceStatus.aiService ? "bg-emerald-500" : "bg-slate-400")} />
                          {serviceStatus.aiService ? "Connected" : "Optional"}
                        </span>
                      </div>
                    </div>

                    {/* Overall Status */}
                    <div className={cn(
                      "mt-3 rounded-lg p-2 text-center text-xs font-medium",
                      serviceStatus.postgresql && serviceStatus.ganache
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
                    )}>
                      {serviceStatus.postgresql && serviceStatus.ganache
                        ? "✓ All core services operational"
                        : "⚠ Some services offline - check SETUP_GUIDE.md"}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  onClick={() => setShowProfile(!showProfile)}
                  className={cn(
                    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                    showProfile && "bg-slate-100 dark:bg-slate-800"
                  )}
                >
                  <UserCircle2 className="h-5 w-5" />
                </button>

                {showProfile && (
                  <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                    <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{profile.displayName}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{profile.organization}</p>
                    </div>
                    <div className="mt-3 space-y-1">
                      <a
                        href="/settings"
                        className="block rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        onClick={() => setShowProfile(false)}
                      >
                        Settings
                      </a>
                      <a
                        href="/audit-trail"
                        className="block rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        onClick={() => setShowProfile(false)}
                      >
                        Audit Trail
                      </a>
                      <a
                        href="/onboarding"
                        className="block rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        onClick={() => setShowProfile(false)}
                      >
                        Organization Setup
                      </a>
                      <button
                        onClick={handleLogout}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
