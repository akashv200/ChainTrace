import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShieldAlert, 
  Clock, 
  CheckCircle2, 
  Mail, 
  HelpCircle,
  ExternalLink,
  ChevronRight,
  LogOut,
  BellRing,
  FileCheck2
} from 'lucide-react';
import { api, type CurrentUser } from '../services/api';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import { formatDate } from '../lib/utils';

export default function ApprovalStatusPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [organization, setOrganization] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const [userData, orgData, notificationRows] = await Promise.all([
        api.getMe(),
        api.getOrganization().catch(() => null),
        api.listNotifications(5)
      ]);
      
      setUser(userData);
      setOrganization(orgData);
      setNotifications(notificationRows);
      
      const status = orgData?.status ?? userData?.organizationStatus;
      if (status === 'active') {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error("Failed to fetch status:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
      </div>
    );
  }

  const orgStatus = organization?.status ?? user?.organizationStatus;
  const isRejected = orgStatus === 'suspended' || orgStatus === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 py-20">
      <div className="max-w-4xl w-full grid lg:grid-cols-[1fr_350px] gap-8">
        
        <div className="space-y-8">
          <div className="space-y-4">
            <div className={`inline-flex h-16 w-16 items-center justify-center rounded-2xl ${isRejected ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-500'} mb-4`}>
              {isRejected ? <ShieldAlert size={32} /> : <Clock size={32} className="animate-pulse" />}
            </div>
            <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">
              {isRejected ? 'Verification Failed' : 'Awaiting Admin Approval'}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">
              {isRejected 
                ? "Your organization application requires attention before you can join the network."
                : `Your organization "${user?.organizationName}" is currently being reviewed for ecosystem access.`}
            </p>
          </div>

          <Card className="p-8 border-2 border-slate-200 dark:border-slate-800 bg-white/50 backdrop-blur-sm">
            <div className="relative">
              <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-100 dark:bg-slate-800" />
              
              <div className="space-y-12">
                <div className="relative flex items-center gap-6">
                  <div className="z-10 h-12 w-12 rounded-2xl bg-emerald-500 text-white grid place-items-center shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Identity Verified</h3>
                    <p className="text-xs text-slate-500">Account {user?.email} is confirmed.</p>
                  </div>
                </div>

                <div className="relative flex items-center gap-6">
                  <div className={`z-10 h-12 w-12 rounded-2xl ${isRejected ? 'bg-rose-500' : 'bg-amber-500'} text-white grid place-items-center shadow-lg shadow-amber-500/20`}>
                    <ShieldAlert size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Compliance Review</h3>
                    <p className="text-xs text-slate-500">
                      {isRejected ? "Issues found during business verification." : "Validating tax records and business licenses."}
                    </p>
                  </div>
                </div>

                <div className="relative flex items-center gap-6 opacity-40">
                  <div className="z-10 h-12 w-12 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-400 grid place-items-center">
                    <ExternalLink size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Network Activation</h3>
                    <p className="text-xs text-slate-500">Immutable ledger key generation and partner directory access.</p>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 text-slate-400 hover:text-rose-500 font-black uppercase text-[10px] tracking-widest transition-colors"
            >
              <LogOut size={16} /> Sign out of platform
            </button>
            <div className="flex items-center gap-3">
              <Badge variant={isRejected ? 'danger' : 'warning'}>
                {orgStatus?.replace('_', ' ').toUpperCase()}
              </Badge>
              <Button size="sm" variant="secondary" onClick={fetchStatus}>Refresh Status</Button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <Card className="p-6 border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <div className="flex items-center gap-3 mb-6">
              <BellRing className="h-5 w-5 text-indigo-500" />
              <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest">Feed Updates</h2>
            </div>
            
            <div className="space-y-4">
              {notifications.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No activity yet</p>
                </div>
              ) : (
                notifications.map((n, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white dark:bg-slate-950 border border-slate-100 dark:border-white/5 shadow-sm">
                    <p className="text-[10px] font-black text-indigo-500 uppercase mb-1">{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-2">{n.message}</p>
                    <p className="text-[9px] text-slate-400 font-medium italic">{formatDate(n.createdAt)}</p>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-6 border border-slate-200 dark:border-slate-800">
             <div className="flex items-center gap-3 mb-4">
               <HelpCircle className="h-5 w-5 text-indigo-500" />
               <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest">Support</h2>
             </div>
             <p className="text-xs text-slate-500 leading-relaxed mb-4">
               If your verification takes longer than 48 hours, our compliance team may need additional documents.
             </p>
             <a href="mailto:compliance@chaintrace.io" className="text-xs font-black text-indigo-500 hover:underline flex items-center gap-2 uppercase tracking-widest">
               Contact Compliance <ChevronRight size={14} />
             </a>
          </Card>
        </div>

      </div>
    </div>
  );
}
