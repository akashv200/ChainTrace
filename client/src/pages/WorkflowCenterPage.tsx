import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Briefcase,
  Factory,
  FileSearch,
  Network,
  QrCode,
  ScanSearch,
  Settings2,
  ShieldCheck,
  ShipWheel,
  ShoppingCart,
  Users2,
  Workflow,
  type LucideIcon
} from "lucide-react";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import { cn } from "../lib/utils";
import { getAccessTokenPayload } from "../lib/session";

interface WorkflowAction {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
}

interface WorkflowRoleCard {
  key: string;
  group: "governance" | "launch" | "operations" | "consumer";
  label: string;
  description: string;
  icon: LucideIcon;
  toneClass: string;
  capabilities: string[];
  actions: WorkflowAction[];
}

const roleCards: WorkflowRoleCard[] = [
  {
    key: "super_admin",
    group: "governance",
    label: "Super Admin",
    description: "Approve access, manage users, inspect analytics, and keep the ecosystem healthy.",
    icon: ShieldCheck,
    toneClass: "border-indigo-500/20 bg-indigo-50/70 dark:bg-indigo-950/20",
    capabilities: ["Approvals", "User governance", "Platform analytics", "Connector oversight"],
    actions: [
      { label: "Approvals", description: "Review onboarding requests and unlock new organizations.", to: "/admin/onboarding", icon: ShieldCheck },
      { label: "Users", description: "Maintain platform-wide access and role assignments.", to: "/admin/users", icon: Users2 },
      { label: "Analytics", description: "Inspect billing, transactions, and global activity.", to: "/admin/analytics", icon: BarChart3 },
      { label: "Workflow Center", description: "Open the full role map at any time.", to: "/workflows", icon: Workflow }
    ]
  },
  {
    key: "org_admin",
    group: "launch",
    label: "Company Rep",
    description: "Represent an approved company, choose the operating lane, and manage launch workflows.",
    icon: Users2,
    toneClass: "border-fuchsia-500/20 bg-fuchsia-50/70 dark:bg-fuchsia-950/20",
    capabilities: ["Product registration", "Partner discovery", "B2B requests", "Role selection"],
    actions: [
      { label: "Dashboard", description: "Open the company representative workspace.", to: "/dashboard", icon: Users2 },
      { label: "Register Product", description: "Create blockchain-backed product records.", to: "/register", icon: FileSearch },
      { label: "Partner Directory", description: "Browse approved companies and source options.", to: "/directory", icon: Network },
      { label: "Partnership Requests", description: "Manage B2B negotiations and requests.", to: "/b2b/requests", icon: ShoppingCart }
    ]
  },
  {
    key: "business_starter",
    group: "launch",
    label: "Business Starter",
    description: "Complete onboarding, discover trusted partners, and move from idea to active supply chain.",
    icon: Briefcase,
    toneClass: "border-violet-500/20 bg-violet-50/70 dark:bg-violet-950/20",
    capabilities: ["Approval flow", "Partner discovery", "Product launch", "B2B requests"],
    actions: [
      { label: "Dashboard", description: "Open the starter workspace.", to: "/dashboard", icon: Briefcase },
      { label: "SCM Hub", description: "Open the sourcing, ordering, and inventory tabs.", to: "/scm", icon: Workflow },
      { label: "Register Product", description: "Create your first blockchain-backed product.", to: "/register", icon: FileSearch },
      { label: "Partner Directory", description: "Browse approved companies and source options.", to: "/directory", icon: Network },
      { label: "Partnership Requests", description: "Manage B2B negotiations and requests.", to: "/b2b/requests", icon: ShoppingCart }
    ]
  },
  {
    key: "company_rep",
    group: "launch",
    label: "Company Rep",
    description: "Represent an approved company, manage launch workflows, and coordinate the first operating cycle.",
    icon: Users2,
    toneClass: "border-fuchsia-500/20 bg-fuchsia-50/70 dark:bg-fuchsia-950/20",
    capabilities: ["Approval flow", "Product registration", "Directory access", "Partnerships"],
    actions: [
      { label: "Dashboard", description: "Open the company representative workspace.", to: "/dashboard", icon: Users2 },
      { label: "SCM Hub", description: "Open the sourcing, ordering, and inventory tabs.", to: "/scm", icon: Workflow },
      { label: "Register Product", description: "Launch products and attach provenance data.", to: "/register", icon: FileSearch },
      { label: "Partnership Requests", description: "Review and negotiate B2B proposals.", to: "/b2b/requests", icon: ShoppingCart },
      { label: "Settings", description: "Update your account and organization details.", to: "/settings", icon: Settings2 }
    ]
  },
  {
    key: "producer",
    group: "operations",
    label: "Producer",
    description: "Register products, plan production, monitor materials, and keep the factory floor ready.",
    icon: Factory,
    toneClass: "border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-950/20",
    capabilities: ["Product registration", "Production planning", "Inventory", "Warehouse"],
    actions: [
      { label: "Dashboard", description: "Open the producer control center.", to: "/dashboard", icon: Factory },
      { label: "Production Hub", description: "Plan orders and stage work-in-progress events.", to: "/scm/production", icon: Factory },
      { label: "Inventory Hub", description: "Track stock levels and replenishment signals.", to: "/scm/inventory", icon: Boxes },
      { label: "Warehouse", description: "Inspect the 3D warehouse layout.", to: "/warehouse/3d", icon: Boxes }
    ]
  },
  {
    key: "distributor",
    group: "operations",
    label: "Distributor",
    description: "Coordinate shipments, manage order flow, and keep routes visible from dispatch to delivery.",
    icon: ShipWheel,
    toneClass: "border-amber-500/20 bg-amber-50/70 dark:bg-amber-950/20",
    capabilities: ["Shipments", "Order flow", "Route visibility", "Optimization"],
    actions: [
      { label: "Dashboard", description: "Open the distribution workspace.", to: "/dashboard", icon: ShipWheel },
      { label: "Shipments", description: "Create and manage dispatch records.", to: "/scm/shipments", icon: ShipWheel },
      { label: "Orders", description: "Handle purchase and sales order flow.", to: "/scm/orders", icon: ShoppingCart },
      { label: "Optimization", description: "Review logistics recommendations and savings ideas.", to: "/scm/optimization", icon: BarChart3 }
    ]
  },
  {
    key: "retailer",
    group: "operations",
    label: "Retailer",
    description: "Keep inventory healthy, receive stock, and verify goods before they reach the shelf.",
    icon: Boxes,
    toneClass: "border-cyan-500/20 bg-cyan-50/70 dark:bg-cyan-950/20",
    capabilities: ["Inventory", "Orders", "Partner network", "Verification"],
    actions: [
      { label: "Dashboard", description: "Open the retail control center.", to: "/dashboard", icon: Boxes },
      { label: "Inventory", description: "Track stock positions and replenishment signals.", to: "/scm/inventory", icon: Boxes },
      { label: "Orders", description: "Raise purchase and sales orders.", to: "/scm/orders", icon: ShoppingCart },
      { label: "Verify Goods", description: "Check incoming products and provenance.", to: "/verify", icon: ScanSearch }
    ]
  },
  {
    key: "consumer",
    group: "consumer",
    label: "Consumer",
    description: "Verify product authenticity, follow the traceability trail, and keep alerts in view.",
    icon: QrCode,
    toneClass: "border-slate-500/20 bg-slate-50/70 dark:bg-slate-950/20",
    capabilities: ["Public verification", "Traceability", "Alerts", "Account access"],
    actions: [
      { label: "Dashboard", description: "Open the consumer verification workspace.", to: "/dashboard", icon: QrCode },
      { label: "Verify Product", description: "Scan a QR code or paste a product ID.", to: "/verify", icon: ScanSearch },
      { label: "Traceability", description: "Review the product journey and checkpoint flow.", to: "/dashboard#traceability-section", icon: Workflow },
      { label: "Workflow Center", description: "See how every role fits into the ecosystem.", to: "/workflows", icon: Workflow }
    ]
  }
];

const sections = [
  { id: "governance", title: "Governance", description: "Platform approval, oversight, and read-only compliance control." },
  { id: "launch", title: "Business Launch", description: "Startup onboarding, product registration, and partner activation." },
  { id: "operations", title: "Operations", description: "Production, distribution, retail, and supply-chain execution." },
  { id: "consumer", title: "Consumer", description: "Public verification and product journey visibility." }
] as const;

function RoleCard({ card, isActive }: { card: WorkflowRoleCard; isActive: boolean }) {
  return (
    <Card className={cn("overflow-hidden border", card.toneClass, isActive && "ring-2 ring-brand-blue/30")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white">
            <card.icon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{card.label}</h3>
              {isActive ? <Badge variant="success">Your role</Badge> : null}
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{card.description}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {card.capabilities.map((capability) => (
          <span
            key={capability}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          >
            {capability}
          </span>
        ))}
      </div>

      <div className="mt-5 grid gap-2 md:grid-cols-2">
        {card.actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              to={action.to}
              className="group rounded-2xl border border-slate-200 bg-white p-3 transition hover:-translate-y-0.5 hover:border-brand-blue hover:shadow-lg dark:border-slate-700 dark:bg-slate-950"
            >
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-brand-blue group-hover:text-white dark:bg-slate-800 dark:text-slate-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{action.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{action.description}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-blue" />
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

export default function WorkflowCenterPage() {
  const session = useMemo(() => getAccessTokenPayload(), []);
  const currentRole = session?.role ?? "guest";

  const groupedCards = useMemo(() => {
    return sections.map((section) => ({
      ...section,
      cards: roleCards.filter((card) => card.group === section.id)
    }));
  }, []);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-brand-blue/90 to-cyan-900 p-6 text-white shadow-2xl dark:border-slate-800">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              <Workflow className="h-4 w-4" />
              Workflow Center
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Every role, every workflow, one place to start.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
              Jump into the exact set of operations available to each role, from onboarding and partner discovery through inspection, verification, and audit review.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/dashboard"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-white/20"
              >
                Open Dashboard
              </Link>
              <Link
                to="/verify"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-white/20"
              >
                Verify Product
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="border-white/10 bg-white/10 text-white shadow-none backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/60">Current role</p>
              <p className="mt-2 text-2xl font-semibold capitalize">{currentRole.replace(/_/g, " ")}</p>
              <p className="mt-2 text-xs leading-relaxed text-white/70">The cards below show the role-level workflows mapped into the current application UI.</p>
            </Card>
            <Card className="border-white/10 bg-white/10 text-white shadow-none backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/60">Access model</p>
              <p className="mt-2 text-2xl font-semibold">Role-based</p>
              <p className="mt-2 text-xs leading-relaxed text-white/70">Approved business roles get SCM access, while consumers focus on verification and traceability.</p>
            </Card>
            <Card className="border-white/10 bg-white/10 text-white shadow-none backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/60">Audit-ready</p>
              <p className="mt-2 text-2xl font-semibold">Read-only logs</p>
              <p className="mt-2 text-xs leading-relaxed text-white/70">Business roles can review compliance evidence and product history without leaving the workflow map.</p>
            </Card>
            <Card className="border-white/10 bg-white/10 text-white shadow-none backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/60">Workflow scope</p>
              <p className="mt-2 text-2xl font-semibold">All roles</p>
              <p className="mt-2 text-xs leading-relaxed text-white/70">Super admin, launch, operations, and consumer paths are surfaced together.</p>
            </Card>
          </div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {section.title}
          </a>
        ))}
      </div>

      <div className="mt-8 space-y-10">
        {groupedCards.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{section.title}</p>
              <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{section.title} Workflows</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{section.description}</p>
            </div>
            <div className="mt-5 grid gap-4 xl:grid-cols-2">
              {section.cards.map((card) => (
                <RoleCard key={card.key} card={card} isActive={card.key === currentRole} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
