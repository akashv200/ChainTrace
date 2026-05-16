import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  Briefcase,
  ClipboardCheck,
  Cpu,
  Factory,
  FileSearch,
  Layers3,
  Network,
  Package,
  QrCode,
  ListChecks,
  ScanSearch,
  ShieldCheck,
  ShoppingCart,
  ShipWheel,
  Sparkles,
  Truck,
  Users2,
  Workflow,
  Warehouse,
  Wrench,
  type LucideIcon
} from "lucide-react";
import AppShell, { type DashboardNavItem } from "../components/dashboard/AppShell";
import ActivityTimeline from "../components/dashboard/ActivityTimeline";
import AnalyticsCharts from "../components/dashboard/AnalyticsCharts";
import AIInsightsPanel from "../components/dashboard/AIInsightsPanel";
import TrackingMap from "../components/maps/TrackingMap";
import WarehouseScene from "../components/three/WarehouseScene";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import VerificationResult from "../components/verification/VerificationResult";
import LocalIoTSimulator from "../components/iot/LocalIoTSimulator";
import { api, type CurrentUser, type OnboardingRequest, type OnboardingSummary, type VerificationResponse } from "../services/api";
import { cn, formatDate } from "../lib/utils";
import { getAccessTokenPayload } from "../lib/session";
import { useChainTraceStore } from "../store/useChainTraceStore";
import { domainHighlights } from "../data/domainConfig";
import ProductWizard from "../components/forms/ProductWizard";
import SupplierWorkspace from "../components/scm/SupplierWorkspace";
import OrderWorkspace from "../components/scm/OrderWorkspace";
import InventoryWorkspace from "../components/scm/InventoryWorkspace";
import ShipmentWorkspace from "../components/scm/ShipmentWorkspace";
import ProductionWorkspace from "../components/scm/ProductionWorkspace";
import OptimizationWorkspace from "../components/scm/OptimizationWorkspace";
import ConnectorWorkspace from "../components/scm/ConnectorWorkspace";
import EcosystemWorkspace from "../components/scm/EcosystemWorkspace";
import EcosystemArchitect from "../components/scm/EcosystemArchitect";
import AuditTrailPanel from "../components/audit/AuditTrailPanel";

type RoleKey =
  | "super_admin"
  | "org_admin"
  | "business_starter"
  | "company_rep"
  | "producer"
  | "distributor"
  | "retailer"
  | "consumer"
  | "guest";

interface DashboardAction {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
}

interface DashboardSection {
  id: string;
  badge: string;
  title: string;
  description: string;
  content: ReactNode;
}

interface DashboardConfig {
  label: string;
  description: string;
  toneClass: string;
  icon: LucideIcon;
  note: string;
  actions: DashboardAction[];
  navItems: DashboardNavItem[];
  sections: DashboardSection[];
}

function extractProductId(value: string): string {
  const trimmedValue = value.trim();
  if (!trimmedValue) return "";

  try {
    const url = new URL(trimmedValue);
    return url.searchParams.get("productId")?.trim() || trimmedValue;
  } catch {
    const [, queryString] = trimmedValue.split("?");
    if (!queryString) return trimmedValue;
    const searchParams = new URLSearchParams(queryString);
    return searchParams.get("productId")?.trim() || trimmedValue;
  }
}

function RoleHero({
  label,
  description,
  note,
  icon: Icon,
  toneClass,
  actions,
  displayName,
  organizationName
}: {
  label: string;
  description: string;
  note: string;
  icon: LucideIcon;
  toneClass: string;
  actions: DashboardAction[];
  displayName: string;
  organizationName: string | null;
}) {
  return (
    <Card className={cn("overflow-hidden border-none p-0 shadow-2xl", toneClass)}>
      <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:p-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
            <Icon className="h-4 w-4" />
            {label}
          </div>
          <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">Welcome back, {displayName}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">{description}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/70">
            {organizationName ? <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{organizationName}</span> : null}
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{note}</span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {actions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              onClick={(event) => {
                const [pathname, hash] = action.to.split("#");
                if (!hash || window.location.pathname !== pathname) return;

                const target = document.getElementById(hash);
                if (!target) return;

                event.preventDefault();
                target.scrollIntoView({ behavior: "smooth", block: "start" });
                window.history.replaceState(null, "", action.to);
              }}
              className="group rounded-2xl border border-white/10 bg-white/10 p-4 transition hover:-translate-y-0.5 hover:bg-white/15"
            >
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-white">
                  <action.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">{action.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">{action.description}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/60 transition group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}

function RoleSection({
  section
}: {
  section: DashboardSection;
}) {
  return (
    <section id={section.id} className="scroll-mt-24 space-y-4">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{section.badge}</p>
        <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{section.title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{section.description}</p>
      </div>
      <div>{section.content}</div>
    </section>
  );
}

function AdminQueuePanel() {
  const [summary, setSummary] = useState<OnboardingSummary>({ pending: 0, approved: 0, rejected: 0 });
  const [requests, setRequests] = useState<OnboardingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        const [summaryData, requestRows] = await Promise.all([
          api.getOnboardingSummary(),
          api.listOnboardingRequests("pending")
        ]);

        if (cancelled) return;

        setSummary(summaryData);
        setRequests(requestRows);
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || "Failed to load onboarding queue.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Governance queue</p>
            <h3 className="mt-1 text-xl font-semibold">Business access approvals</h3>
          </div>
          <Badge variant="info">{summary.pending} pending</Badge>
        </div>
      </div>

      <div className="grid gap-4 p-6 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Pending</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{summary.pending}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Approved</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{summary.approved}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Rejected</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{summary.rejected}</p>
        </Card>
      </div>

      <div className="px-6 pb-6">
        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading approval queue...</p>
        ) : error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
            <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">No pending onboarding requests right now.</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">New applications will appear here as soon as they are submitted.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.slice(0, 4).map((request) => (
              <div key={request.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{request.company_name}</p>
                      <Badge variant="warning">{request.status}</Badge>
                      <Badge variant="default">{request.domain}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {request.contact_name} - {request.contact_email}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(request.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
        <Link
          to="/admin/onboarding"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          Open full approval dashboard
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </Card>
  );
}

function VerificationConsole({
  title,
  description,
  defaultValue = "",
  placeholder = "Enter product ID or paste verify URL"
}: {
  title: string;
  description: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  const products = useChainTraceStore((state) => state.products);
  const checkpoints = useChainTraceStore((state) => state.checkpoints);
  const [query, setQuery] = useState(defaultValue);
  const [loading, setLoading] = useState(false);
  const [remoteData, setRemoteData] = useState<VerificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appliedDefault, setAppliedDefault] = useState(false);

  const normalizedProductId = useMemo(() => extractProductId(query), [query]);
  const localProduct = useMemo(
    () => products.find((item) => item.id.toLowerCase() === normalizedProductId.toLowerCase()),
    [normalizedProductId, products]
  );
  const localCheckpoints = useMemo(() => {
    if (!localProduct) return [];
    return checkpoints.filter((checkpoint) => checkpoint.productId === localProduct.id);
  }, [checkpoints, localProduct]);

  useEffect(() => {
    if (!appliedDefault && defaultValue) {
      setQuery(defaultValue);
      setAppliedDefault(true);
    }
  }, [appliedDefault, defaultValue]);

  useEffect(() => {
    setRemoteData(null);
    setError(null);
  }, [query]);

  async function verifyInput() {
    const productId = extractProductId(query);
    if (!productId) {
      setError("Enter a product ID or verification URL.");
      return;
    }

    if (localProduct) {
      setRemoteData(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await api.verifyProduct(productId);
      setRemoteData(data);
    } catch (err: any) {
      setRemoteData(null);
      setError(err.message || "Unable to verify the product right now.");
    } finally {
      setLoading(false);
    }
  }

  const result = localProduct ? (
    <VerificationResult product={localProduct} checkpoints={localCheckpoints} />
  ) : remoteData ? (
    <VerificationResult product={remoteData.product} checkpoints={remoteData.checkpoints} />
  ) : null;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Product verification</p>
        <h3 className="mt-1 text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-white/75">{description}</p>
      </div>

      <div className="space-y-4 p-6">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            placeholder={placeholder}
          />
          <Button className="h-12" onClick={() => void verifyInput()} disabled={loading}>
            <ScanSearch className="mr-2 h-4 w-4" />
            {loading ? "Checking..." : "Verify"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Badge variant="info">QR URL</Badge>
          <Badge variant="info">Product ID</Badge>
          <Badge variant="info">Blockchain-backed</Badge>
        </div>

        {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

        {result ?? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Search a product to see blockchain provenance and checkpoint history.
          </div>
        )}
      </div>
    </Card>
  );
}

function NotificationsPanel({
  title,
  description,
  limit = 6
}: {
  title: string;
  description: string;
  limit?: number;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadNotifications() {
      setLoading(true);
      setError(null);

      try {
        const rows = await api.listNotifications(limit);
        if (cancelled) return;
        setItems(rows);
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || "Failed to load notifications.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadNotifications();

    return () => {
      cancelled = true;
    };
  }, [limit]);

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Notifications</p>
        <h3 className="mt-1 text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-white/75">{description}</p>
      </div>

      <div className="space-y-3 p-6">
        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading notifications...</p>
        ) : error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No notifications yet.
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.message}</p>
                </div>
                <Badge variant={item.severity === "critical" ? "danger" : item.severity === "warning" ? "warning" : "info"}>
                  {item.severity ?? "info"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{formatDate(item.createdAt ?? item.created_at)}</p>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

const sharedJourneySection: DashboardSection = {
  id: "tracking-section",
  badge: "Tracking",
  title: "Product journey",
  description: "Follow the full checkpoint trail from origin to delivery.",
  content: <TrackingMap />
};

const sharedJourneyNavItem: DashboardNavItem = {
  label: "Journey",
  targetId: "tracking-section"
};

const distributorPlanningAction: DashboardAction = {
  label: "Assign Distributor",
  description: "Open route planning and destination assignment.",
  to: "/scm/orders",
  icon: Truck
};

function buildDashboardConfig({
  role,
  displayName,
  organizationName,
  domainFocus,
  activeDomain,
  defaultVerificationId
}: {
  role: RoleKey;
  displayName: string;
  organizationName: string | null;
  domainFocus: string;
  activeDomain: string;
  defaultVerificationId: string;
}): DashboardConfig {
  const note = organizationName ? `${organizationName} - ${domainFocus}` : domainFocus;
  const domainItems = domainHighlights[activeDomain as keyof typeof domainHighlights] ?? [];

  switch (role) {
    case "super_admin":
      return {
        label: "Super Admin Workspace",
        description: "Approve business access, govern the ecosystem, and keep integrations healthy.",
        toneClass: "border border-indigo-500/20 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white",
        icon: ShieldCheck,
        note,
        actions: [
          { label: "Review Approvals", description: "Clear the onboarding queue and unlock new organizations.", to: "/admin/onboarding", icon: ClipboardCheck },
          { label: "Assign Distributor", description: "Plan destinations and handoffs for approved routes.", to: "/scm/orders", icon: Truck },
          { label: "IoT Simulator", description: "Trigger synthetic sensor data and AI diagnostics.", to: "/dashboard#iot-section", icon: Cpu },
          { label: "Ecosystem Forge", description: "Inspect approved partner chains and network structure.", to: "/dashboard#ecosystem-section", icon: Network },
          { label: "Connectors", description: "Manage ERP, logistics, and custom integration hooks.", to: "/dashboard#connectors-section", icon: Wrench }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Approvals", targetId: "approvals-section" },
          sharedJourneyNavItem,
          { label: "IoT Simulation", targetId: "iot-section" },
          { label: "Ecosystem", targetId: "ecosystem-section" },
          { label: "Connectors", targetId: "connectors-section" }
        ],
        sections: [
          {
            id: "approvals-section",
            badge: "Governance",
            title: "Business access approvals",
            description: "Review requests, approve new organizations, and keep the network clean before access is granted.",
            content: <AdminQueuePanel />
          },
          {
            id: "iot-section",
            badge: "Simulated Hardware",
            title: "Local IoT & AI Diagnostics",
            description: "Manually trigger sensor data cycles to verify AI integrity scoring and semantic route logic.",
            content: <LocalIoTSimulator />
          },
          {
            id: "ecosystem-section",
            badge: "Network",
            title: "Ecosystem architecture",
            description: "Shape partner chains, inspect governance paths, and keep the ecosystem graph in sync.",
            content: <EcosystemArchitect />
          },
          sharedJourneySection,
          {
            id: "connectors-section",
            badge: "Integrations",
            title: "Platform connectors",
            description: "Maintain enterprise integrations and verify data exchange across the stack.",
            content: <ConnectorWorkspace />
          }
        ]
      };
    case "org_admin":
      return {
        label: "Company Rep Workspace",
        description: "Represent the company, choose the operating lane, and manage launch workflows.",
        toneClass: "border border-fuchsia-500/20 bg-gradient-to-br from-slate-950 via-fuchsia-950 to-slate-900 text-white",
        icon: Users2,
        note,
        actions: [
          { label: "Register Product", description: "Create blockchain-backed product records.", to: "/register", icon: FileSearch },
          { label: "Assign Distributor", description: "Open route planning and destination assignment.", to: "/scm/orders", icon: Truck },
          { label: "Partner Directory", description: "Browse approved companies and source options.", to: "/directory", icon: Network },
          { label: "Partnership Requests", description: "Manage B2B negotiations and requests.", to: "/b2b/requests", icon: ShoppingCart },
          { label: "Settings", description: "Update account and organization details.", to: "/settings", icon: Wrench }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Register", targetId: "register-section" },
          sharedJourneyNavItem,
          { label: "Ecosystem", targetId: "ecosystem-section" },
          { label: "Requests", targetId: "requests-section" },
          { label: "Notifications", targetId: "notifications-section" }
        ],
        sections: [
          {
            id: "register-section",
            badge: "Launch",
            title: "Product onboarding",
            description: "Create blockchain-backed products with certificates, QR codes, and traceability data.",
            content: <ProductWizard />
          },
          {
            id: "ecosystem-section",
            badge: "Ecosystem",
            title: "Partner discovery",
            description: "Browse approved businesses and map the network you'll launch with.",
            content: <EcosystemWorkspace />
          },
          sharedJourneySection,
          {
            id: "requests-section",
            badge: "Partnerships",
            title: "Negotiation and requests",
            description: "Jump into the B2B request center to manage commercial relationships.",
            content: (
              <Card className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Partnerships</p>
                    <h3 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">Request and negotiate supply relationships</h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      Manage proposals, update pricing, and review the active request list when you are ready to work with approved partners.
                    </p>
                  </div>
                  <Link
                    to="/b2b/requests"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Open Request Center
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </Card>
            )
          },
          {
            id: "notifications-section",
            badge: "Signals",
            title: "Access and launch updates",
            description: "Keep an eye on onboarding, approval, and partner notifications as your workflow comes online.",
            content: <NotificationsPanel title="Launch notifications" description="Track access updates and relationship alerts in one place." />
          }
        ]
      };
    case "business_starter":
    case "company_rep":
      return {
        label: "Launch Workspace",
        description: "Complete onboarding, discover trusted partners, and activate the first product and partnership flows.",
        toneClass: "border border-violet-500/20 bg-gradient-to-br from-slate-950 via-violet-950 to-slate-900 text-white",
        icon: Briefcase,
        note,
        actions: [
          { label: "Register Product", description: "Create your first blockchain-backed product.", to: "/register", icon: FileSearch },
          { label: "Assign Distributor", description: "Open route planning and destination assignment.", to: "/scm/orders", icon: Truck },
          { label: "Partner Directory", description: "Browse approved companies and source options.", to: "/directory", icon: Network },
          { label: "Partnership Requests", description: "Manage B2B negotiations and requests.", to: "/b2b/requests", icon: ShoppingCart },
          { label: "Workflow Center", description: "Review every role and workflow available in the platform.", to: "/workflows", icon: Workflow }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Register", targetId: "register-section" },
          sharedJourneyNavItem,
          { label: "Ecosystem", targetId: "ecosystem-section" },
          { label: "Requests", targetId: "requests-section" },
          { label: "Notifications", targetId: "notifications-section" }
        ],
        sections: [
          {
            id: "register-section",
            badge: "Launch",
            title: "Product onboarding",
            description: "Create your first blockchain-backed product and attach traceability data.",
            content: <ProductWizard />
          },
          {
            id: "ecosystem-section",
            badge: "Ecosystem",
            title: "Partner discovery",
            description: "Browse approved businesses and map the network you'll launch with.",
            content: <EcosystemWorkspace />
          },
          sharedJourneySection,
          {
            id: "requests-section",
            badge: "Partnerships",
            title: "Negotiation and requests",
            description: "Jump into the B2B request center to manage commercial relationships.",
            content: (
              <Card className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Partnerships</p>
                    <h3 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">Request and negotiate supply relationships</h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      Manage proposals, update pricing, and review the active request list when you are ready to work with approved partners.
                    </p>
                  </div>
                  <Link
                    to="/b2b/requests"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Open Request Center
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </Card>
            )
          },
          {
            id: "notifications-section",
            badge: "Signals",
            title: "Access and launch updates",
            description: "Keep an eye on onboarding, approval, and partner notifications as your workflow comes online.",
            content: <NotificationsPanel title="Launch notifications" description="Track access updates and relationship alerts in one place." />
          }
        ]
      };
    case "producer":
      return {
        label: "Producer Workspace",
        description: "Register products, plan production, monitor materials, and keep the factory floor ready.",
        toneClass: "border border-emerald-500/20 bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 text-white",
        icon: Factory,
        note,
        actions: [
          { label: "Register Product", description: "Start a new product onboarding flow with blockchain metadata.", to: "/dashboard#register-section", icon: FileSearch },
          { label: "Production Board", description: "Create production orders and add WIP events.", to: "/dashboard#production-section", icon: Factory },
          { label: "Assign Distributor", description: "Open route planning and destination assignment.", to: "/scm/orders", icon: Truck },
          { label: "Inventory", description: "Monitor stock, reorder points, and material availability.", to: "/dashboard#inventory-section", icon: Boxes },
          { label: "Warehouse", description: "Open the visual warehouse scene for a quick spatial check.", to: "/dashboard#warehouse-section", icon: Warehouse }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Register", targetId: "register-section" },
          { label: "Production", targetId: "production-section" },
          { label: "Suppliers", targetId: "suppliers-section" },
          { label: "Inventory", targetId: "inventory-section" },
          sharedJourneyNavItem,
          { label: "Warehouse", targetId: "warehouse-section" }
        ],
        sections: [
          {
            id: "register-section",
            badge: "Product launch",
            title: "Product onboarding",
            description: "Create blockchain-backed products with certificates, QR codes, and traceability data.",
            content: <ProductWizard />
          },
          {
            id: "production-section",
            badge: "Production",
            title: "Production planning",
            description: "Track manufacturing orders, WIP stages, and supervisor updates.",
            content: <ProductionWorkspace />
          },
          {
            id: "suppliers-section",
            badge: "Sourcing",
            title: "Material sourcing",
            description: "Keep raw material suppliers and partner catalog data close to the production line.",
            content: <SupplierWorkspace />
          },
          {
            id: "inventory-section",
            badge: "Inventory",
            title: "Inventory control",
            description: "Watch stock levels and replenish before production slows down.",
            content: <InventoryWorkspace />
          },
          sharedJourneySection,
          {
            id: "warehouse-section",
            badge: "Warehouse",
            title: "3D warehouse view",
            description: "Use the visual floor plan to inspect product positioning and stock posture.",
            content: <WarehouseScene />
          }
        ]
      };
    case "distributor":
      return {
        label: "Distribution Control",
        description: "Coordinate shipments, manage order flow, and keep routes visible from dispatch to delivery.",
        toneClass: "border border-amber-500/20 bg-gradient-to-br from-slate-950 via-amber-950 to-slate-900 text-white",
        icon: ShipWheel,
        note,
        actions: [
          { label: "Shipments", description: "Create and manage outbound shipments.", to: "/dashboard#shipments-section", icon: ShipWheel },
          { label: "Orders", description: "Handle purchase and sales order flow.", to: "/dashboard#orders-section", icon: ShoppingCart },
          { label: "Route Visibility", description: "Open live map and journey tracking panels.", to: "/dashboard#tracking-section", icon: Truck },
          { label: "Optimization", description: "Review logistics recommendations and savings ideas.", to: "/dashboard#optimization-section", icon: Sparkles }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Shipments", targetId: "shipments-section" },
          { label: "Orders", targetId: "orders-section" },
          { label: "Tracking", targetId: "tracking-section" },
          { label: "Optimization", targetId: "optimization-section" }
        ],
        sections: [
          {
            id: "shipments-section",
            badge: "Logistics",
            title: "Shipment workspace",
            description: "Create shipments, capture route details, and monitor fulfillment status.",
            content: <ShipmentWorkspace />
          },
          {
            id: "orders-section",
            badge: "Orders",
            title: "Order management",
            description: "Keep procurement and customer orders aligned with live dispatch activity.",
            content: <OrderWorkspace />
          },
          {
            id: "tracking-section",
            badge: "Tracking",
            title: "Route visibility",
            description: "Watch live traceability trails and shipment movement on the map.",
            content: <TrackingMap />
          },
          {
            id: "optimization-section",
            badge: "Optimization",
            title: "Logistics optimization",
            description: "Review routing and operating recommendations without leaving the dashboard.",
            content: <OptimizationWorkspace />
          }
        ]
      };
    case "retailer":
      return {
        label: "Retail Operations",
        description: "Keep inventory healthy, receive stock, and verify goods before they reach the shelf.",
        toneClass: "border border-cyan-500/20 bg-gradient-to-br from-slate-950 via-cyan-950 to-slate-900 text-white",
        icon: Boxes,
        note,
        actions: [
          { label: "Inventory", description: "Track stock positions and replenishment signals.", to: "/dashboard#inventory-section", icon: Boxes },
          { label: "Orders", description: "Raise purchase and sales orders from the same panel.", to: "/dashboard#orders-section", icon: ShoppingCart },
          { label: "Partner Network", description: "Browse approved ecosystem partners and source options.", to: "/dashboard#ecosystem-section", icon: Network },
          { label: "Verify Goods", description: "Check incoming products and traceability status.", to: "/dashboard#verification-section", icon: ScanSearch },
          { label: "Journey", description: "View the full product path from origin to delivery.", to: "/dashboard#tracking-section", icon: Truck }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Inventory", targetId: "inventory-section" },
          { label: "Orders", targetId: "orders-section" },
          { label: "Ecosystem", targetId: "ecosystem-section" },
          sharedJourneyNavItem,
          { label: "Verification", targetId: "verification-section" }
        ],
        sections: [
          {
            id: "inventory-section",
            badge: "Inventory",
            title: "Retail inventory control",
            description: "Keep store-ready stock aligned with replenishment and expiry risk.",
            content: <InventoryWorkspace />
          },
          {
            id: "orders-section",
            badge: "Orders",
            title: "Order processing",
            description: "Create purchase and sales orders from the retailer point of view.",
            content: <OrderWorkspace />
          },
          {
            id: "ecosystem-section",
            badge: "Ecosystem",
            title: "Partner network",
            description: "Discover approved partners, distributors, and source options in one place.",
            content: <EcosystemWorkspace />
          },
          sharedJourneySection,
          {
            id: "verification-section",
            badge: "Verification",
            title: "Incoming goods verification",
            description: "Verify product provenance before a product reaches the shelf.",
            content: <VerificationConsole title="Retail verification" description="Scan inbound goods to confirm product provenance and checkpoint history." defaultValue={defaultVerificationId} placeholder="Enter product ID or verify URL" />
          }
        ]
      };
    case "consumer":
      return {
        label: "Consumer Verification",
        description: "Verify product authenticity, follow the traceability trail, and keep alerts in view.",
        toneClass: "border border-slate-500/20 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white",
        icon: QrCode,
        note,
        actions: [
          { label: "Verify Product", description: "Scan a QR code or paste a product ID.", to: "/dashboard#verification-section", icon: ScanSearch },
          { label: "Traceability", description: "Review the product journey from origin to delivery.", to: "/dashboard#traceability-section", icon: Package },
          { label: "Alerts", description: "Read the latest account and product notifications.", to: "/dashboard#alerts-section", icon: Sparkles },
          { label: "Workflow Center", description: "See how every role fits into the ecosystem.", to: "/workflows", icon: Workflow }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Verification", targetId: "verification-section" },
          { label: "Traceability", targetId: "traceability-section" },
          { label: "Alerts", targetId: "alerts-section" }
        ],
        sections: [
          {
            id: "verification-section",
            badge: "Verification",
            title: "Consumer product check",
            description: "Verify a product before you consume or purchase it.",
            content: <VerificationConsole title="Consumer verification" description="Scan a QR code or enter a product ID to inspect provenance instantly." defaultValue={defaultVerificationId} placeholder="Enter product ID or verify URL" />
          },
          {
            id: "traceability-section",
            badge: "Traceability",
            title: "Traceability trail",
            description: "See the movement trail and checkpoint flow behind a product.",
            content: <TrackingMap />
          },
          {
            id: "alerts-section",
            badge: "Alerts",
            title: "Recent notifications",
            description: "Read the latest updates that matter to a consumer account.",
            content: <NotificationsPanel title="Consumer notifications" description="Keep product alerts and account updates in view." />
          }
        ]
      };
    default:
      return {
        label: "Public Preview",
        description: "Try the product verification flow before signing in.",
        toneClass: "border border-slate-500/20 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white",
        icon: ScanSearch,
        note: domainFocus,
        actions: [
          { label: "Verify Product", description: "Check a product ID or paste a verify URL.", to: "/dashboard#verification-section", icon: ScanSearch },
          { label: "Log In", description: "Access your approved workspace.", to: "/login", icon: Building2 },
          { label: "Sign Up", description: "Request access for a new organization.", to: "/signup", icon: Users2 },
          { label: "Explore Domains", description: "Learn how the platform adapts by industry.", to: "/", icon: Layers3 }
        ],
        navItems: [
          { label: "Overview", targetId: "overview-section" },
          { label: "Verification", targetId: "verification-section" },
          sharedJourneyNavItem,
          { label: "Signals", targetId: "signals-section" }
        ],
        sections: [
          {
            id: "verification-section",
            badge: "Verification",
            title: "Public product check",
            description: "Verify a product ID before creating an account.",
            content: <VerificationConsole title="Public verification" description="Try the verification flow without logging in." defaultValue={defaultVerificationId} placeholder="Enter product ID or verify URL" />
          },
          sharedJourneySection,
          {
            id: "signals-section",
            badge: "Domain signals",
            title: "What the platform tracks",
            description: "A quick look at the kind of traceability data the dashboard surfaces.",
            content: (
              <Card className="p-5">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {domainItems.slice(0, 6).map((item: string) => (
                    <div key={item} className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {item}
                    </div>
                  ))}
                </div>
              </Card>
            )
          }
        ]
      };
  }
}

export default function DashboardPage() {
  const session = useMemo(() => getAccessTokenPayload(), []);
  const activeDomain = useChainTraceStore((state) => state.activeDomain);
  const products = useChainTraceStore((state) => state.products);
  const checkpoints = useChainTraceStore((state) => state.checkpoints);
  const insights = useChainTraceStore((state) => state.insights);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [organization, setOrganization] = useState<any>(null);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    async function loadProfile() {
      try {
        const [user, org] = await Promise.all([
          api.getMe().catch(() => null),
          api.getOrganization().catch(() => null)
        ]);

        if (cancelled) return;

        setCurrentUser(user);
        setOrganization(org);
      } catch {
        if (!cancelled) {
          setCurrentUser(null);
          setOrganization(null);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const displayName = currentUser?.name ?? session?.email ?? "there";
  const organizationName =
    organization?.companyName ?? organization?.company_name ?? currentUser?.organizationName ?? null;
  const defaultVerificationId = useMemo(() => products[0]?.id ?? "", [products]);
  const domainFocus = useMemo(() => {
    const highlights = domainHighlights[activeDomain] ?? [];
    return highlights[0] ?? "Role-specific workflows are ready.";
  }, [activeDomain]);

  const dashboard = useMemo(() => {
    const role = (session?.role as RoleKey | undefined) ?? "guest";
    return buildDashboardConfig({
      role,
      displayName,
      organizationName,
      domainFocus,
      activeDomain,
      defaultVerificationId
    });
  }, [activeDomain, defaultVerificationId, displayName, domainFocus, organizationName, session?.role]);

  return (
    <AppShell
      navItems={dashboard.navItems}
      dashboardLabel={dashboard.label}
      dashboardDescription={dashboard.description}
    >
      <div className="space-y-6">
        <section id="overview-section" className="scroll-mt-24">
          <RoleHero
            label={dashboard.label}
            description={dashboard.description}
            note={dashboard.note}
            icon={dashboard.icon}
            toneClass={dashboard.toneClass}
            actions={dashboard.actions}
            displayName={displayName}
            organizationName={organizationName}
          />
        </section>

        {dashboard.sections.map((section) => (
          <RoleSection key={section.id} section={section} />
        ))}

        {["producer", "distributor", "retailer", "org_admin", "business_starter", "company_rep"].includes(session?.role ?? "") ? (
          <section className="scroll-mt-24">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Live signals</p>
              <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">Operational snapshot</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Current products, checkpoints, and AI signals stay in sync with the role-specific workspaces above.
              </p>
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-3">
              <Card>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Products</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{products.length}</p>
              </Card>
              <Card>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Checkpoints</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{checkpoints.length}</p>
              </Card>
              <Card>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">AI Insights</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{insights.length}</p>
              </Card>
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
