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
  LogOut
} from 'lucide-react';
import { api, type CurrentUser } from '../services/api';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';

export default function PendingApprovalPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const data = await api.getMe();
        setUser(data);
        if (data.organizationStatus === 'active') {
          navigate('/dashboard');
        }
      } catch (err) {
        console.error("Failed to fetch user:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
    const interval = setInterval(fetchUser, 10000); // Check every 10s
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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full space-y-8">
        
        <div className="text-center space-y-4">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-500/10 text-amber-500 mb-4 animate-pulse">
            <Clock size={40} />
          </div>
          <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">
            Awaiting Verification
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">
            Your organization <span className="text-indigo-500 font-bold">"{user?.organizationName}"</span> is currently being reviewed by our ecosystem administrators.
          </p>
        </div>

        <Card className="p-8 border-2 border-slate-200 dark:border-slate-800">
          <div className="space-y-8">
            <div className="relative">
              <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-100 dark:bg-slate-800" />
              
              <div className="space-y-12">
                <div className="relative flex items-center gap-6">
                  <div className="z-10 h-12 w-12 rounded-2xl bg-emerald-500 text-white grid place-items-center shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Request Submitted</h3>
                    <p className="text-xs text-slate-500">Your registration for ChainTrace has been recorded.</p>
                  </div>
                </div>

                <div className="relative flex items-center gap-6">
                  <div className="z-10 h-12 w-12 rounded-2xl bg-amber-500 text-white grid place-items-center shadow-lg shadow-amber-500/20 animate-bounce">
                    <ShieldAlert size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Identity & Compliance Review</h3>
                    <p className="text-xs text-slate-500">Administrators are verifying your business credentials and tax ID.</p>
                  </div>
                </div>

                <div className="relative flex items-center gap-6 opacity-40">
                  <div className="z-10 h-12 w-12 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-400 grid place-items-center">
                    <ExternalLink size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">Ecosystem Activation</h3>
                    <p className="text-xs text-slate-500">Once approved, you will gain full access to the B2B marketplace and supply chain tools.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
              <div className="bg-indigo-50/50 dark:bg-indigo-950/20 rounded-2xl p-6 flex items-start gap-4 border border-indigo-100 dark:border-indigo-900/30">
                <HelpCircle className="h-6 w-6 text-indigo-500 mt-1 shrink-0" />
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-900 dark:text-white">Need to expedite?</p>
                  <p className="text-xs text-slate-500">Typical review time is 24-48 business hours. If you have an urgent deployment, contact support@chaintrace.io.</p>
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
          
          <div className="flex items-center gap-4">
             <Badge variant="warning" className="animate-pulse">Pending Admin Approval</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
