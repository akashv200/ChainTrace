import React, { useEffect, useState, useMemo } from "react";
import { BarChart3, Activity, Receipt, Shield, Search, TrendingUp, DollarSign, ExternalLink, Box, MapPin, Lock, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../components/common/Toast";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import { cn, formatDate, truncateHash } from "../lib/utils";
import { getAccessTokenPayload } from "../lib/session";

interface Transaction {
  type: string;
  entityId: string;
  description: string;
  txHash: string;
  organization: string;
  timestamp: string;
}

interface BillingRecord {
  id: string;
  organizationName: string;
  domain: string;
  totalTransactions: number;
  isStarterTier: boolean;
  estimatedCharge: number;
  currency: string;
}

interface OrganizationRecord {
  id: string;
  companyCode: string;
  companyName: string;
  domain: string;
  status: string;
  country: string | null;
  city: string | null;
  website: string | null;
  createdAt: string;
  userCount: string | number;
}

export default function AdminAnalyticsPage() {
  const { toast } = useToast();
  const session = useMemo(() => getAccessTokenPayload(), []);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [billing, setBilling] = useState<BillingRecord[]>([]);
  const [accessRequests, setAccessRequests] = useState<any[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"transactions" | "billing" | "access" | "organizations">("transactions");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [txData, billingData, requestsData] = await Promise.all([
        api.adminListTransactions(),
        api.adminGetBillingAnalytics(),
        api.adminListAccessRequests()
      ]);
      const orgData = await api.adminListOrganizations();
      setTransactions(txData || []);
      setBilling(billingData || []);
      setAccessRequests(requestsData || []);
      setOrganizations(orgData || []);
    } catch (error: any) {
      toast(error.message || "Failed to fetch analytics data", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleProcessRequest = async (id: string, status: "approved" | "rejected") => {
    try {
      await api.adminApproveAccessRequest(id, status, "Approved by administrator");
      toast(`Request ${status} successfully`, "success");
      fetchData();
    } catch (error: any) {
      toast(error.message || "Action failed", "error");
    }
  };

  const handleDeliverBill = async (companyId: string, amount: number, details: any) => {
    try {
      await api.adminDeliverBilling(companyId, amount, details);
      toast("Billing delivered successfully", "success");
    } catch (error: any) {
      toast(error.message || "Failed to deliver billing", "error");
    }
  };

  const handleOrgStatus = async (companyId: string, status: "active" | "suspended") => {
    try {
      await api.adminUpdateOrganizationStatus(companyId, status, status === "active" ? "Reinstated by super admin" : "Suspended by super admin");
      toast(`Organization ${status} successfully`, "success");
      fetchData();
    } catch (error: any) {
      toast(error.message || "Failed to update organization status", "error");
    }
  };

  useEffect(() => {
    if (session?.role === "super_admin") {
      fetchData();
    }
  }, [session?.role]);

  const totalRevenue = useMemo(() => {
    return billing.reduce((sum, item) => sum + item.estimatedCharge, 0);
  }, [billing]);

  if (session?.role !== "super_admin") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <Shield className="mx-auto h-12 w-12 text-red-500 mb-4" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Access Restricted</h2>
          <p className="mt-2 text-slate-500">Only super-administrators can access platform analytics.</p>
        </Card>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-brand-blue/5 px-3 py-1 text-xs font-semibold text-brand-blue uppercase tracking-wider mb-3">
            <Activity className="h-4 w-4" />
            Platform Intelligence
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Admin Analytics</h1>
          <p className="mt-1 text-slate-500">Monitor blockchain transactions and usage-based billing metrics.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={fetchData} disabled={loading} className="rounded-2xl">
            Refresh Data
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="p-6 border-slate-200 dark:border-slate-800 bg-brand-gradient text-white relative overflow-hidden">
          <TrendingUp className="absolute -right-4 -bottom-4 h-32 w-32 opacity-10" />
          <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">Total Platform Revenue</p>
          <h3 className="text-4xl font-black">${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
          <p className="text-xs mt-2 opacity-80">Accumulated from {billing.length} active organizations</p>
        </Card>
        
        <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Total On-Chain Events</p>
          <h3 className="text-4xl font-black text-slate-900 dark:text-white">{transactions.length}</h3>
          <p className="text-xs mt-2 text-slate-500">Live transactions recorded in past 30 days</p>
        </Card>

        <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Pending Requests</p>
          <h3 className="text-4xl font-black text-slate-900 dark:text-white">{accessRequests.length}</h3>
          <p className="text-xs mt-2 text-slate-500">Awaiting module access review</p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 mb-6">
        <button
          onClick={() => setActiveTab("transactions")}
          className={cn(
            "px-6 py-4 text-sm font-bold uppercase tracking-widest transition-all border-b-2",
            activeTab === "transactions" 
              ? "border-brand-blue text-brand-blue" 
              : "border-transparent text-slate-400 hover:text-slate-600"
          )}
        >
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Transaction Ledger
          </div>
        </button>
        <button
          onClick={() => setActiveTab("billing")}
          className={cn(
            "px-6 py-4 text-sm font-bold uppercase tracking-widest transition-all border-b-2",
            activeTab === "billing" 
              ? "border-brand-blue text-brand-blue" 
              : "border-transparent text-slate-400 hover:text-slate-600"
          )}
        >
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            Usage Billing
          </div>
        </button>
        <button
          onClick={() => setActiveTab("access")}
          className={cn(
            "px-6 py-4 text-sm font-bold uppercase tracking-widest transition-all border-b-2",
            activeTab === "access" 
              ? "border-brand-blue text-brand-blue" 
              : "border-transparent text-slate-400 hover:text-slate-600"
          )}
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            Access Requests
            {accessRequests.length > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue text-[10px] text-white">
                {accessRequests.length}
              </span>
            )}
          </div>
        </button>
        <button
          onClick={() => setActiveTab("organizations")}
          className={cn(
            "px-6 py-4 text-sm font-bold uppercase tracking-widest transition-all border-b-2",
            activeTab === "organizations" 
              ? "border-brand-blue text-brand-blue" 
              : "border-transparent text-slate-400 hover:text-slate-600"
          )}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Organizations
          </div>
        </button>
      </div>

      {/* Content */}
      <Card className="overflow-hidden p-0 border-slate-200 dark:border-slate-800">
        {activeTab === "organizations" ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50/50 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Organization</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Domain</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Users</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Status</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent"></div>
                        <p className="font-medium animate-pulse">Loading organizations...</p>
                      </div>
                    </td>
                  </tr>
                ) : organizations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <p className="text-slate-500 italic">No organizations found.</p>
                    </td>
                  </tr>
                ) : (
                  organizations.map((org) => (
                    <tr key={org.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900 dark:text-white">{org.companyName}</p>
                        <p className="text-xs text-slate-500">{org.companyCode}</p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="info">{org.domain}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-700 dark:text-slate-300">{org.userCount}</span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={org.status === "active" ? "success" : "warning"}>{org.status}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-2">
                          {org.status === "active" ? (
                            <Button variant="secondary" size="sm" onClick={() => void handleOrgStatus(org.id, "suspended")}>
                              Suspend
                            </Button>
                          ) : (
                            <Button size="sm" onClick={() => void handleOrgStatus(org.id, "active")}>
                              Reinstate
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === "transactions" ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50/50 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Event Type</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Organization</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Description</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">TX Hash</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent"></div>
                        <p className="font-medium animate-pulse">Syncing with blockchain...</p>
                      </div>
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <p className="text-slate-500 italic">No transactions recorded yet.</p>
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx, idx) => (
                    <tr key={idx} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "h-2 w-2 rounded-full",
                            tx.type === 'product_creation' ? "bg-emerald-500" : "bg-brand-blue"
                          )} />
                          <span className="font-bold text-slate-700 dark:text-slate-200 capitalize">
                            {tx.type.replace('_', ' ')}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                        {tx.organization}
                      </td>
                      <td className="px-6 py-4 text-slate-500 max-w-xs truncate">
                        {tx.description}
                      </td>
                      <td className="px-6 py-4">
                        <code className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-xs font-mono text-brand-blue">
                          {truncateHash(tx.txHash)}
                        </code>
                      </td>
                      <td className="px-6 py-4 text-slate-400 text-xs">
                        {formatDate(tx.timestamp)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === "billing" ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50/50 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Organization</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Tier/Domain</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Usage Metrics (PAYG)</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Calculation</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Total Charge</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent"></div>
                        <p className="font-medium animate-pulse">Calculating usage metrics...</p>
                      </div>
                    </td>
                  </tr>
                ) : billing.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <p className="text-slate-500 italic">No billable activity found.</p>
                    </td>
                  </tr>
                ) : (
                  billing.map((item: any) => (
                    <tr key={item.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900 dark:text-white">{item.organizationName}</p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={item.domain === 'warehouse' ? 'warning' : 'info'} className="w-fit text-[9px]">
                          {item.domain.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-[11px]">
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Batch Regs:</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">{item.batchRegistrations}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Movements:</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">{item.movementUpdates}</span>
                          </div>
                          {item.domain === 'warehouse' && (
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-500">Stock Vol:</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">{item.currentStockVolume}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-[10px] text-slate-400 font-medium leading-tight">
                          {item.domain === 'warehouse' ? (
                            <>
                              Reg: $0.75/ea<br />
                              Move: $0.25/ea<br />
                              Vol: $0.02/unit
                            </>
                          ) : (
                            <>
                              Reg: $0.25/ea<br />
                              Move: $0.10/ea
                            </>
                          )}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-lg font-black text-slate-900 dark:text-white">
                          ${item.estimatedCharge.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleDeliverBill(item.id, item.estimatedCharge, {
                            batchRegistrations: item.batchRegistrations,
                            movementUpdates: item.movementUpdates,
                            currentStockVolume: item.currentStockVolume
                          })}
                          className="text-[10px] font-bold px-3 py-1"
                        >
                          Deliver Invoice
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50/50 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Module</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Organization</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Requested By</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Justification</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent"></div>
                        <p className="font-medium animate-pulse">Fetching requests...</p>
                      </div>
                    </td>
                  </tr>
                ) : accessRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <p className="text-slate-500 italic">No pending access requests.</p>
                    </td>
                  </tr>
                ) : (
                  accessRequests.map((req) => (
                    <tr key={req.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <Badge variant="info" className="uppercase text-[9px]">{req.moduleKey}</Badge>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                        {req.organizationName}
                      </td>
                      <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                        {req.requestedBy}
                      </td>
                      <td className="px-6 py-4 text-slate-500 max-w-xs truncate">
                        {req.justification || "No justification provided."}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => handleProcessRequest(req.id, "approved")}
                            className="text-[10px] font-bold px-3 py-1 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500 hover:text-white border-emerald-500/20"
                          >
                            Approve
                          </Button>
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => handleProcessRequest(req.id, "rejected")}
                            className="text-[10px] font-bold px-3 py-1 bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white border-red-500/20"
                          >
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
