import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Package, Calendar, DollarSign, MessageSquare, 
  CheckCircle, XCircle, Clock, RefreshCw, 
  ArrowUpRight, ArrowDownLeft, ChevronRight,
  History, Info, ShieldAlert
} from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../components/common/Toast";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import { cn, formatDate } from "../lib/utils";
import { getAccessTokenPayload } from "../lib/session";
import { motion, AnimatePresence } from "framer-motion";

interface Negotiation {
  id: string;
  status: string;
  quantity: number;
  unitPrice: number;
  requiredDate: string;
  history: any[];
  createdAt: string;
  productName: string;
  senderName: string;
  receiverName: string;
  senderId: string;
  receiverId: string;
}

export default function B2BRequestsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const session = useMemo(() => getAccessTokenPayload(), []);
  const [requests, setRequests] = useState<Negotiation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReq, setSelectedReq] = useState<Negotiation | null>(null);

  // Negotiation form state
  const [newPrice, setNewPrice] = useState("");
  const [newQuantity, setNewQuantity] = useState("");
  const [newDate, setNewDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await api.b2bListMyRequests();
      setRequests(data);
    } catch (error) {
      toast("Failed to load requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleAction = async (status: string) => {
    if (!selectedReq) return;
    setSubmitting(true);
    try {
      await api.b2bUpdateNegotiation(selectedReq.id, {
        status,
        unitPrice: newPrice ? parseFloat(newPrice) : undefined,
        quantity: newQuantity ? parseFloat(newQuantity) : undefined,
        requiredDate: newDate ? new Date(newDate).toISOString() : undefined,
        notes
      });
      toast(`Request ${status} successfully`, "success");
      setSelectedReq(null);
      fetchRequests();
    } catch (error: any) {
      toast(error.message || "Failed to update request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const isSender = selectedReq?.senderId === session?.orgId;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-10">
        <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Partnership Center</h1>
        <p className="mt-2 text-lg text-slate-500 font-medium">Manage B2B negotiations and supply requests.</p>
      </header>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* List of Requests */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between px-2 mb-4">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
              Active Proposals
            </h3>
          </div>

          {loading ? (
             <div className="space-y-4">
               {[1,2,3].map(i => <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-900 animate-pulse" />)}
             </div>
          ) : requests.length === 0 ? (
            <Card className="p-12 text-center border-dashed">
              <Info className="mx-auto h-12 w-12 text-slate-300 mb-4" />
              <p className="text-sm text-slate-500 italic">No active negotiations found.</p>
            </Card>
          ) : (
            requests.map((req) => (
              <motion.div key={req.id} whileTap={{ scale: 0.98 }}>
                <Card 
                  onClick={() => setSelectedReq(req)}
                  className={cn(
                    "p-5 cursor-pointer transition-all border-l-4 group",
                    selectedReq?.id === req.id 
                      ? "border-brand-blue bg-brand-blue/5 shadow-glow-sm" 
                      : "border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                  )}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2">
                      {req.senderId === session?.orgId ? (
                        <ArrowUpRight className="h-4 w-4 text-brand-blue" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
                      )}
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        {req.senderId === session?.orgId ? "Outgoing" : "Incoming"}
                      </span>
                    </div>
                    <Badge variant={req.status === 'accepted' ? 'success' : req.status === 'pending' ? 'warning' : 'info'} className="text-[9px] uppercase">
                      {req.status}
                    </Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white mb-1 group-hover:text-brand-blue transition-colors">{req.productName}</h4>
                  <div className="flex justify-between text-xs text-slate-500 font-medium">
                    <span>{req.senderId === session?.orgId ? `To: ${req.receiverName}` : `From: ${req.senderName}`}</span>
                    <span>${req.unitPrice} / unit</span>
                  </div>
                </Card>
              </motion.div>
            ))
          )}
        </div>

        {/* Detailed View & Action Panel */}
        <div className="lg:col-span-2">
          <AnimatePresence mode="wait">
            {selectedReq ? (
              <motion.div
                key={selectedReq.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <Card className="p-8">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10 border-b border-slate-100 dark:border-slate-800 pb-8">
                    <div>
                      <Badge variant="info" className="mb-3 uppercase tracking-widest text-[9px] px-3">Case ID: {selectedReq.id.slice(0,8)}</Badge>
                      <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{selectedReq.productName} Proposal</h2>
                      <p className="text-sm text-slate-500 font-medium mt-1">
                        Collaboration between <span className="font-bold text-slate-700 dark:text-slate-300">{selectedReq.senderName}</span> and <span className="font-bold text-slate-700 dark:text-slate-300">{selectedReq.receiverName}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Current Status</span>
                      <Badge variant="warning" className="text-sm py-1.5 px-4 rounded-full">{selectedReq.status.toUpperCase()}</Badge>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-6 mb-10">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
                      <Package className="h-5 w-5 text-brand-blue mx-auto mb-2" />
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Quantity</span>
                      <p className="text-xl font-black text-slate-900 dark:text-white">{selectedReq.quantity} units</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
                      <DollarSign className="h-5 w-5 text-emerald-500 mx-auto mb-2" />
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Unit Price</span>
                      <p className="text-xl font-black text-slate-900 dark:text-white">${selectedReq.unitPrice}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
                      <Calendar className="h-5 w-5 text-purple-500 mx-auto mb-2" />
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Required Date</span>
                      <p className="text-xl font-black text-slate-900 dark:text-white">{formatDate(selectedReq.requiredDate)}</p>
                    </div>
                  </div>

                  {/* Negotiation History */}
                  <div className="mb-10">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 mb-6">
                      <History className="h-4 w-4" />
                      Negotiation History
                    </h3>
                    <div className="space-y-4 max-h-[300px] overflow-y-auto pr-4 custom-scrollbar">
                      {selectedReq.history.map((step, idx) => (
                        <div key={idx} className="relative pl-6 pb-4 border-l-2 border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                          <div className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700" />
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">{step.actor} <Badge variant="secondary" className="ml-2 text-[9px]">{step.action}</Badge></span>
                            <span className="text-[10px] text-slate-400 font-medium">{formatDate(step.timestamp)}</span>
                          </div>
                          <p className="text-sm text-slate-500 leading-relaxed">{step.details || "No comments provided."}</p>
                          {step.updates && (
                            <div className="mt-2 flex flex-wrap gap-3">
                              {step.updates.unitPrice && <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full font-bold">Price: ${step.updates.unitPrice}</span>}
                              {step.updates.quantity && <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-bold">Qty: {step.updates.quantity}</span>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Panel */}
                  {selectedReq.status === 'pending' || selectedReq.status === 'negotiating' ? (
                    <div className="bg-slate-50 dark:bg-slate-950/50 rounded-3xl p-8 border border-slate-100 dark:border-slate-800">
                       <h3 className="font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                         <MessageSquare className="h-5 w-5 text-brand-blue" />
                         Your Response
                       </h3>
                       
                       <div className="grid md:grid-cols-3 gap-6 mb-6">
                         <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Counter Price</label>
                           <input type="number" step="0.01" value={newPrice} onChange={e => setNewPrice(e.target.value)} className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold dark:bg-slate-900 dark:border-slate-800 dark:text-white" placeholder="Optional" />
                         </div>
                         <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Counter Quantity</label>
                           <input type="number" value={newQuantity} onChange={e => setNewQuantity(e.target.value)} className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold dark:bg-slate-900 dark:border-slate-800 dark:text-white" placeholder="Optional" />
                         </div>
                         <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Revised Date</label>
                           <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold dark:bg-slate-900 dark:border-slate-800 dark:text-white" />
                         </div>
                       </div>

                       <textarea 
                         placeholder="Add a message for your partner..." 
                         value={notes}
                         onChange={e => setNotes(e.target.value)}
                         className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm font-medium dark:bg-slate-900 dark:border-slate-800 dark:text-white min-h-[100px] mb-6 shadow-sm"
                       />

                       <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                         <Button 
                           onClick={() => handleAction('accepted')} 
                           disabled={submitting}
                           className="h-14 rounded-2xl bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20 shadow-lg text-white font-black uppercase tracking-widest"
                         >
                           <CheckCircle className="mr-2 h-5 w-5" /> Accept
                         </Button>
                         <Button 
                           variant="secondary" 
                           onClick={() => handleAction('negotiating')} 
                           disabled={submitting || (!newPrice && !newQuantity && !newDate && !notes)}
                           className="h-14 rounded-2xl font-black uppercase tracking-widest border-slate-200 dark:border-slate-700"
                         >
                           <RefreshCw className="mr-2 h-4 w-4" /> Negotiate
                         </Button>
                         <Button 
                           variant="secondary" 
                           onClick={() => handleAction('rejected')} 
                           disabled={submitting}
                           className="h-14 rounded-2xl text-red-500 border-red-100 hover:bg-red-50 font-black uppercase tracking-widest"
                         >
                           <XCircle className="mr-2 h-5 w-5" /> Reject
                         </Button>
                       </div>
                    </div>
                  ) : selectedReq.status === 'accepted' ? (
                    <div className="p-8 rounded-3xl bg-emerald-50/50 dark:bg-emerald-500/5 border border-emerald-100 dark:border-emerald-500/10 flex flex-col md:flex-row items-center justify-between gap-6">
                      <div className="flex items-center gap-4">
                        <div className="h-14 w-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                          <CheckCircle size={32} />
                        </div>
                        <div>
                          <h4 className="text-xl font-bold text-emerald-700 dark:text-emerald-400">Partnership Active</h4>
                          <p className="text-sm text-emerald-600/70 font-medium">Agreement finalized. You can now register the supply batch.</p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                        {isSender ? (
                          <Button 
                            onClick={() => navigate(`/register?name=${encodeURIComponent(selectedReq.productName)}&qty=${selectedReq.quantity}&date=${selectedReq.requiredDate}`)} 
                            className="rounded-2xl h-12 shadow-glow whitespace-nowrap"
                          >
                            <Package className="mr-2 h-4 w-4" /> Register Supply Batch
                          </Button>
                        ) : (
                           <Button onClick={() => navigate('/scm/workspace')} variant="secondary" className="rounded-2xl h-12 whitespace-nowrap">
                             Monitor Inbound Supply
                           </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
                       <ShieldAlert className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                       <h4 className="text-lg font-bold text-slate-900 dark:text-white">Negotiation Closed</h4>
                       <p className="text-sm text-slate-500 mt-1">This request has been {selectedReq.status}.</p>
                    </div>
                  )}
                </Card>
              </motion.div>
            ) : (
              <div className="h-full min-h-[500px] flex flex-col items-center justify-center text-center p-12 bg-slate-50/50 dark:bg-slate-900/20 rounded-[40px] border border-dashed border-slate-200 dark:border-slate-800">
                 <div className="h-24 w-24 rounded-full bg-white dark:bg-slate-900 shadow-xl flex items-center justify-center mb-8">
                   <ArrowRightLeft className="h-10 w-10 text-slate-300" />
                 </div>
                 <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-3">Proposal Details</h3>
                 <p className="text-slate-500 max-w-sm font-medium leading-relaxed">
                   Select a partnership proposal from the list on the left to view the full negotiation history and respond.
                 </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}

function ArrowRightLeft({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="m16 3 4 4-4 4"/><path d="M20 7H9"/><path d="m8 21-4-4 4-4"/><path d="M4 17h11"/>
    </svg>
  );
}
