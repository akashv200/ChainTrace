import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { 
  Package, Hash, MapPin, Calendar, 
  ShieldCheck, Image as ImageIcon, Upload, 
  ChevronRight, CheckCircle2, Info, AlertCircle
} from "lucide-react";
import { api } from "../../services/api";
import { useToast } from "../../components/common/Toast";
import { useChainTraceStore } from "../../store/useChainTraceStore";
import Card from "../common/Card";
import Button from "../common/Button";
import { domains } from "../../data/domainConfig";
import type { DomainKey, Product } from "../../types";

export default function ProductSimpleForm() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registerProductStore = useChainTraceStore((state) => state.registerProduct);
  
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState<Product | null>(null);

  // Form State
  const [form, setForm] = useState({
    domain: "agriculture" as DomainKey,
    productName: "",
    category: "",
    description: "",
    batchNumber: "",
    quantity: "",
    unit: "units",
    manufactureDate: "",
    expiryDate: "",
    originLocation: "",
    certificateType: "",
    issuer: "",
    imageUrls: [] as string[]
  });

  // Pre-fill from B2B Partnership if exists
  useEffect(() => {
    const name = searchParams.get("name");
    const qty = searchParams.get("qty");
    const date = searchParams.get("date");
    
    if (name || qty || date) {
      setForm(prev => ({
        ...prev,
        productName: name || prev.productName,
        quantity: qty || prev.quantity,
        manufactureDate: date ? new Date(date).toISOString().split('T')[0] : prev.manufactureDate
      }));
      toast("Form pre-filled from partnership agreement", "info");
    }
  }, [searchParams, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const productData = {
      domain: form.domain,
      productName: form.productName,
      category: form.category,
      description: form.description,
      batchNumber: form.batchNumber,
      quantity: parseFloat(form.quantity) || 0,
      unit: form.unit,
      originLocation: form.originLocation,
      imageUrls: form.imageUrls.length > 0 ? form.imageUrls : [`https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&q=80&w=800`],
      metadata: {
        manufactureDate: form.manufactureDate,
        expiryDate: form.expiryDate,
        certificateType: form.certificateType,
        issuer: form.issuer
      }
    };

    try {
      const response = await api.registerProduct(productData) as any;
      const product: Product = {
        id: response.productId || response.id,
        domain: response.domain,
        name: response.productName,
        batchNumber: response.batchNumber,
        origin: response.originLocation,
        status: response.status,
        authenticityScore: 95,
        createdAt: response.createdAt,
        metadata: response.metadata
      };
      
      registerProductStore(product);
      setSubmitted(product);
      toast("Product registered successfully on blockchain!", "success");
    } catch (error: any) {
      toast(error.message || "Failed to register product", "error");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <Card className="max-w-2xl mx-auto border-brand-blue/30 shadow-glow-sm p-8 text-center">
        <div className="h-20 w-20 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/30">
          <CheckCircle2 className="h-10 w-10 text-white" />
        </div>
        <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">Registration Successful</h2>
        <p className="text-slate-500 font-medium mb-8">
          Product <span className="text-brand-blue font-bold">{submitted.id}</span> has been indexed and signed on the blockchain.
        </p>
        
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-left">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Batch Number</span>
            <p className="font-bold text-slate-900 dark:text-white">{submitted.batchNumber}</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-left">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Domain</span>
            <p className="font-bold text-slate-900 dark:text-white capitalize">{submitted.domain}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate(`/product/${submitted.id}`)} className="w-full h-12 rounded-xl">
            View Product Journey
          </Button>
          <Button variant="secondary" onClick={() => setSubmitted(null)} className="w-full h-12 rounded-xl">
            Register Another
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="max-w-4xl mx-auto p-0 overflow-hidden border-slate-200 dark:border-slate-800">
      <div className="bg-slate-900 p-8 text-white">
        <h2 className="text-2xl font-black uppercase tracking-tight flex items-center gap-3">
          <Package className="text-[#ccff00]" />
          Product Onboarding
        </h2>
        <p className="text-slate-400 text-sm mt-1 font-medium">Complete the form below to register your goods on the blockchain registry.</p>
      </div>

      <form onSubmit={handleSubmit} className="p-8 space-y-10">
        {/* Section 1: Identity */}
        <section>
          <div className="flex items-center gap-2 mb-6 text-brand-blue">
            <Info className="h-5 w-5" />
            <h3 className="font-black uppercase tracking-widest text-xs">Basic Identity</h3>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Industry Domain</label>
              <select 
                value={form.domain}
                onChange={e => setForm({...form, domain: e.target.value as DomainKey})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
              >
                {domains.map(d => <option key={d.key} value={d.key}>{d.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Product Name</label>
              <input 
                type="text"
                placeholder="e.g. Organic Arabica Beans"
                value={form.productName}
                onChange={e => setForm({...form, productName: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</label>
              <textarea 
                placeholder="Detailed specifications, sourcing info, or SKU details..."
                value={form.description}
                onChange={e => setForm({...form, description: e.target.value})}
                className="w-full min-h-[100px] rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium dark:bg-slate-950 dark:border-slate-800 dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Logistics */}
        <section>
          <div className="flex items-center gap-2 mb-6 text-brand-blue">
            <Hash className="h-5 w-5" />
            <h3 className="font-black uppercase tracking-widest text-xs">Supply Chain Details</h3>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Batch Number</label>
              <input 
                type="text"
                placeholder="BATCH-2024-001"
                value={form.batchNumber}
                onChange={e => setForm({...form, batchNumber: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Quantity</label>
              <input 
                type="number"
                placeholder="500"
                value={form.quantity}
                onChange={e => setForm({...form, quantity: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Unit</label>
              <input 
                type="text"
                placeholder="kg / units / pallets"
                value={form.unit}
                onChange={e => setForm({...form, unit: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Manufacture Date</label>
              <input 
                type="date"
                value={form.manufactureDate}
                onChange={e => setForm({...form, manufactureDate: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Expiry Date</label>
              <input 
                type="date"
                value={form.expiryDate}
                onChange={e => setForm({...form, expiryDate: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Origin Location</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Facility A, Kerala"
                  value={form.originLocation}
                  onChange={e => setForm({...form, originLocation: e.target.value})}
                  className="w-full h-12 pl-10 rounded-xl border border-slate-200 bg-slate-50 pr-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                  required
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Verification & Media */}
        <section>
          <div className="flex items-center gap-2 mb-6 text-brand-blue">
            <ShieldCheck className="h-5 w-5" />
            <h3 className="font-black uppercase tracking-widest text-xs">Trust & Verification</h3>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Certification Type</label>
              <input 
                type="text"
                placeholder="ISO 9001 / Organic Cert"
                value={form.certificateType}
                onChange={e => setForm({...form, certificateType: e.target.value})}
                className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Product Image URL</label>
              <div className="relative">
                <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input 
                  type="text"
                  placeholder="https://example.com/photo.jpg"
                  onChange={e => setForm({...form, imageUrls: [e.target.value]})}
                  className="w-full h-12 pl-10 rounded-xl border border-slate-200 bg-slate-50 pr-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
           <div className="flex items-center gap-2 text-amber-600">
             <AlertCircle className="h-4 w-4" />
             <span className="text-[10px] font-black uppercase tracking-widest">On-chain transaction will be triggered</span>
           </div>
           <Button type="submit" disabled={loading} className="h-14 px-10 rounded-2xl shadow-glow">
             {loading ? "Registering..." : "Submit to Blockchain"}
             {!loading && <ChevronRight className="ml-2 h-5 w-5" />}
           </Button>
        </div>
      </form>
    </Card>
  );
}
