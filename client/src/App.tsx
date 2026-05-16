import React, { useEffect, useMemo } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { BarChart3, Boxes, Briefcase, Home, LayoutDashboard, LogOut, Network, Package, QrCode, ShieldCheck, UserCircle, Wallet, Workflow } from "lucide-react";
import LandingPage from "./pages/LandingPage";
import DashboardPage from "./pages/DashboardPage";
import RegisterProductPage from "./pages/RegisterProductPage";
import VerifyProductPage from "./pages/VerifyProductPage";
import SettingsPage from "./pages/SettingsPage";
import DomainLearnMorePage from "./pages/DomainLearnMorePage";
import { cn } from "./lib/utils";
import { useThemeStore } from "./store/useThemeStore";
import { useWalletStore } from "./store/useWalletStore";
import { useChainTraceStore } from "./store/useChainTraceStore";
import Button from "./components/common/Button";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ScmWorkspacePage from "./pages/ScmWorkspacePage";
import AdminOnboardingPage from "./pages/AdminOnboardingPage";
import AdminUserManagementPage from "./pages/AdminUserManagementPage";
import AdminAnalyticsPage from "./pages/AdminAnalyticsPage";
import CompanyDirectoryPage from "./pages/CompanyDirectoryPage";
import CompanyDetailsPage from "./pages/CompanyDetailsPage";
import B2BRequestsPage from "./pages/B2BRequestsPage";
import SetupPasswordPage from "./pages/SetupPasswordPage";
import Warehouse3DPage from "./pages/Warehouse3DPage";
import ApprovalStatusPage from "./pages/ApprovalStatusPage";
import WorkflowCenterPage from "./pages/WorkflowCenterPage";
import AuditTrailPage from "./pages/AuditTrailPage";
import { getAccessTokenPayload } from "./lib/session";
import FloatingBackground from "./components/common/FloatingBackground";
import UserMenu from "./components/layout/UserMenu";
import { useRealtimeFeed } from "./hooks/useRealtimeFeed";

const baseNavItems = [
  { to: "/", label: "Home", icon: Home },
  { to: "/dashboard", label: "Operations", icon: LayoutDashboard },
  { to: "/workflows", label: "Workflows", icon: Workflow },
  { to: "/directory", label: "Ecosystem", icon: Network },
  { to: "/b2b/requests", label: "Partnerships", icon: Briefcase },
  { to: "/register", label: "Products", icon: Boxes },
  { to: "/warehouse/3d", label: "Warehouse", icon: Package },
  { to: "/verify", label: "Verify", icon: QrCode }
];

const productCreationRoles = new Set(["org_admin", "business_starter", "company_rep", "producer"]);

function AppNav() {
  const location = useLocation();
  const session = getAccessTokenPayload();
  const isMetaMaskInstalled = useWalletStore((state) => state.initialize); // Note: using initialize to check state is a bit odd, but keeping existing pattern
  const address = useWalletStore((state) => state.address);
  const chainId = useWalletStore((state) => state.chainId);
  const isConnecting = useWalletStore((state) => state.isConnecting);
  const connectWallet = useWalletStore((state) => state.connect);
  
  const navItems = useMemo(() => {
    if (!session) {
      return baseNavItems.filter((item) => ["Home", "Verify"].includes(item.label));
    }

    const { role } = session;

    // Start with items common to all logged-in users
    let items = [...baseNavItems];

    // Role-specific exclusions
    if (role === "super_admin") {
      // super_admin manages users and requests, but doesn't register products directly
      items = [
        baseNavItems[0], // Home
        baseNavItems[1], // Operations
        baseNavItems[2], // Workflows
        { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
        { to: "/admin/onboarding", label: "Requests", icon: ShieldCheck },
        { to: "/admin/users", label: "Users", icon: UserCircle },
        baseNavItems[7]  // Verify
      ];
     } else if (role === "consumer") {
      // Consumers only track and verify.
      items = items.filter((item) => !["Operations", "Ecosystem", "Products", "Warehouse"].includes(item.label));
    }

    if (!productCreationRoles.has(role)) {
      items = items.filter((item) => item.label !== "Products");
    }

    return items;
  }, [session]);

  const chainLabel = (() => {
    if (!chainId) return "Chain ?";
    const numericChain = Number.parseInt(chainId, 16);
    if (Number.isNaN(numericChain)) return chainId;
    return `Chain ${numericChain}`;
  })();

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    window.location.href = "/";
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/90">
      <div className="flex h-16 w-full items-center justify-between px-3 sm:px-4 lg:px-6">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-gradient text-xs font-bold text-white shadow-glow">CH</div>
          <div>
            <p className="font-heading text-lg font-semibold text-slate-900 dark:text-slate-100">ContractChain Hub</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Pre-vetted supply chain launch ecosystem</p>
          </div>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <nav className="flex items-center gap-1.5">
            {navItems.map(({ to, label, icon: Icon }) => {
              const active = to === "/"
                ? location.pathname === to
                : location.pathname === to || location.pathname.startsWith(`${to}/`);
              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    "relative inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition",
                    active ? "text-white" : "text-slate-600 hover:text-brand-blue dark:text-slate-300 dark:hover:text-slate-100"
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-nav-pill"
                      className="absolute inset-0 rounded-xl bg-brand-gradient"
                      transition={{ type: "spring", stiffness: 350, damping: 28 }}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{label}</span>
                </Link>
              );
            })}
          </nav>
          {address ? (
            <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-300">
              <Wallet className="h-4 w-4" />
              {`${address.slice(0, 6)}...${address.slice(-4)}`}
              <span className="text-emerald-600/80 dark:text-emerald-300/80">({chainLabel})</span>
            </div>
          ) : (
          <div className="flex items-center gap-2">
            {session ? (
              <UserMenu onLogout={handleLogout} />
            ) : (
              <>
                  <Link to="/login">
                    <Button variant="secondary" size="sm" className="h-9 px-3">
                      Log In
                    </Button>
                  </Link>
                  <Link to="/signup">
                    <Button size="sm" className="h-9 px-3">
                      Sign Up
                    </Button>
                  </Link>
                </>
              )}
              <Button type="button" size="sm" className="h-9 px-3 bg-slate-100 text-slate-700 hover:bg-slate-200 border-none shadow-none" onClick={() => void connectWallet()} disabled={isConnecting}>
                <Wallet className="mr-2 h-4 w-4" />
                {isConnecting ? "Connecting..." : "Connect Wallet"}
              </Button>
            </div>
          )}
        </div>
      </div>

    </header>
  );
}

function ProtectedRoute({ children, requireActive = true }: { children: React.ReactNode; requireActive?: boolean }) {
  const session = getAccessTokenPayload();
  if (!session) return <Navigate to="/login" replace />;
  if (requireActive && session.status !== "active" && session.role !== "super_admin") {
    return <Navigate to="/access-status" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const initializeTheme = useThemeStore((state) => state.initializeTheme);
  const initializeWallet = useWalletStore((state) => state.initialize);
  const initializeStore = useChainTraceStore((state) => state.initialize);

  useRealtimeFeed();

  useEffect(() => {
    initializeTheme();
    void initializeWallet();
    void initializeStore();
  }, [initializeTheme, initializeWallet, initializeStore]);

  return (
    <div className="min-h-screen bg-slate-50 bg-mesh-gradient dark:bg-none dark:bg-slate-950 relative isolate overflow-hidden">
      <FloatingBackground />
      <AppNav />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<RegisterPage />} />
        <Route path="/verify" element={<VerifyProductPage />} />
        <Route path="/domains/:domainKey" element={<DomainLearnMorePage />} />
        <Route path="/registration" element={<Navigate to="/signup" replace />} />
        <Route path="/access-status" element={<ProtectedRoute requireActive={false}><ApprovalStatusPage /></ProtectedRoute>} />
        
        {/* Protected Routes */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/workflows" element={<ProtectedRoute><WorkflowCenterPage /></ProtectedRoute>} />
        <Route path="/audit-trail" element={<ProtectedRoute><AuditTrailPage /></ProtectedRoute>} />
        <Route path="/scm" element={<Navigate to="/scm/ecosystem" replace />} />
        <Route path="/scm/ecosystem" element={<ProtectedRoute><ScmWorkspacePage sectionKey="ecosystem" /></ProtectedRoute>} />
        <Route path="/scm/suppliers" element={<ProtectedRoute><ScmWorkspacePage sectionKey="suppliers" /></ProtectedRoute>} />
        <Route path="/scm/orders" element={<ProtectedRoute><ScmWorkspacePage sectionKey="orders" /></ProtectedRoute>} />
        <Route path="/scm/inventory" element={<ProtectedRoute><ScmWorkspacePage sectionKey="inventory" /></ProtectedRoute>} />
        <Route path="/scm/shipments" element={<ProtectedRoute><ScmWorkspacePage sectionKey="shipments" /></ProtectedRoute>} />
        <Route path="/scm/production" element={<ProtectedRoute><ScmWorkspacePage sectionKey="production" /></ProtectedRoute>} />
        <Route path="/scm/optimization" element={<ProtectedRoute><ScmWorkspacePage sectionKey="optimization" /></ProtectedRoute>} />
        <Route path="/scm/connectors" element={<ProtectedRoute><ScmWorkspacePage sectionKey="connectors" /></ProtectedRoute>} />
        <Route path="/admin/onboarding" element={<ProtectedRoute><AdminOnboardingPage /></ProtectedRoute>} />
        <Route path="/admin/users" element={<ProtectedRoute><AdminUserManagementPage /></ProtectedRoute>} />
        <Route path="/admin/analytics" element={<ProtectedRoute><AdminAnalyticsPage /></ProtectedRoute>} />
        <Route path="/directory" element={<ProtectedRoute><CompanyDirectoryPage /></ProtectedRoute>} />
        <Route path="/directory/:id" element={<ProtectedRoute><CompanyDetailsPage /></ProtectedRoute>} />
        <Route path="/b2b/requests" element={<ProtectedRoute><B2BRequestsPage /></ProtectedRoute>} />
        <Route path="/register" element={
          <ProtectedRoute>
            {productCreationRoles.has(getAccessTokenPayload()?.role ?? "") ? <RegisterProductPage /> : <Navigate to="/dashboard" replace />}
          </ProtectedRoute>
        } />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/password/complete" element={<ProtectedRoute><SetupPasswordPage /></ProtectedRoute>} />
        <Route path="/warehouse/3d" element={<ProtectedRoute><Warehouse3DPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

