import React, { useEffect, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { 
  Globe, MapPin, Mail, Phone, Calendar, 
  Package, ChevronRight, MessageSquare, 
  DollarSign, Hash, ShieldCheck, ArrowLeft,
  Image as ImageIcon
} from "lucide-react";
import { api } from "../services/api";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import { useToast } from "../components/common/Toast";
import { motion, AnimatePresence } from "framer-motion";

interface Product {
  productId: string;
  productName: string;
  description: string;
  category: string;
  imageUrl?: string;
  imageUrls: string[];
}

interface CompanyDetails {
  id: string;
  companyName: string;
  legalName: string;
  domain: string;
  website: string | null;
  contactEmail: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  address: string | null;
  logoUrl?: string;
  photoUrls: string[];
  products: Product[];
}

export default function CompanyDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [company, setCompany] = useState<CompanyDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isNegotiating, setIsNegotiating] = useState(searchParams.get("action") === "negotiate");

  // Negotiation Form State
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [requiredDate, setRequiredDate] = useState("");
  const [justification, setJustification] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const data = await api.b2bGetCompanyDetails(id!);
        setCompany(data);
        if (data.products && data.products.length > 0) setSelectedProduct(data.products[0]);
      } catch (error) {
        toast("Failed to load company details", "error");
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [id]);

  const handlePartnerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    
    setSubmitting(true);
    try {
      await api.b2bCreateNegotiation({
        receiverCompanyId: company!.id,
        productId: selectedProduct.productId,
        quantity: parseFloat(quantity),
        unitPrice: parseFloat(unitPrice),
        requiredDate: new Date(requiredDate).toISOString(),
        justification
      });
      toast("Partnership request sent successfully", "success");
      setIsNegotiating(false);
      navigate("/b2b/requests");
    } catch (error: any) {
      toast(error.message || "Failed to submit request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-24"><div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-blue border-t-transparent" /></div>;
  if (!company) return <div className="mx-auto max-w-7xl px-4 py-24 text-center">Company not found</div>;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-slate-900 mb-8 font-bold text-sm uppercase tracking-widest transition-colors">
        <ArrowLeft className="h-4 w-4" />
        Back to Directory
      </button>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Left Column: Profile */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="p-0 overflow-hidden border-slate-200 dark:border-slate-800">
            <div className="h-32 bg-slate-100 dark:bg-slate-800 relative">
              {company.photoUrls && company.photoUrls[0] && <img src={company.photoUrls[0]} className="w-full h-full object-cover opacity-50" alt="cover" />}
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 h-24 w-24 rounded-3xl bg-white dark:bg-slate-900 p-1.5 shadow-xl border border-slate-100 dark:border-slate-800">
                {company.logoUrl ? (
                  <img src={company.logoUrl} className="w-full h-full object-contain rounded-2xl" alt="logo" />
                ) : (
                  <div className="w-full h-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center rounded-2xl text-3xl font-black text-brand-blue">
                    {company.companyName ? company.companyName[0] : '?'}
                  </div>
                )}
              </div>
            </div>
            <div className="pt-14 pb-8 px-8 text-center">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{company.companyName || 'Unknown Entity'}</h1>
              <Badge variant="info" className="mt-2 uppercase tracking-widest text-[9px] px-3">{company.domain}</Badge>
              
              <div className="mt-8 space-y-4 text-sm text-slate-600 dark:text-slate-400 font-medium">
                <div className="flex items-center gap-3">
                  <Globe className="h-4 w-4 text-brand-blue" />
                  {company.website ? (
                    <a href={company.website} target="_blank" rel="noreferrer" className="hover:text-brand-blue">
                      {company.website.replace('https://', '').replace('http://', '')}
                    </a>
                  ) : (
                    <span className="text-slate-400 italic">No website provided</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-brand-blue" />
                  <span>{company.address || 'Address N/A'}, {company.city || 'City N/A'}, {company.country || 'Global'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-brand-blue" />
                  <span>{company.contactEmail || 'No contact email'}</span>
                </div>
              </div>

              <Button 
                onClick={() => setIsNegotiating(true)}
                className="w-full mt-8 rounded-2xl py-4 shadow-glow"
              >
                Send Partnership Request
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold text-slate-900 dark:text-white mb-4">Certifications</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-100 dark:border-emerald-500/10">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">ISO 9001:2015</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-500/5 border border-blue-100 dark:border-blue-500/10">
                <ShieldCheck className="h-5 w-5 text-blue-500" />
                <span className="text-sm font-bold text-blue-700 dark:text-blue-400">Blockchain Verified</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Products & Negotiation */}
        <div className="lg:col-span-2 space-y-8">
          <AnimatePresence mode="wait">
            {isNegotiating ? (
              <motion.div
                key="negotiation-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <Card className="p-8 border-brand-blue/30 shadow-glow-sm">
                  <div className="flex justify-between items-center mb-8">
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Partnership Request</h2>
                    <Button variant="secondary" size="sm" onClick={() => setIsNegotiating(false)}>Cancel</Button>
                  </div>

                  <form onSubmit={handlePartnerRequest} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Product</label>
                        <select 
                          value={selectedProduct?.productId || ""}
                          onChange={(e) => setSelectedProduct(company.products.find(p => p.productId === e.target.value) || null)}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                          required
                        >
                          <option value="" disabled>Choose a product...</option>
                          {company.products.map(p => (
                            <option key={p.productId} value={p.productId}>{p.productName}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Target Supply Date</label>
                        <input
                          type="date"
                          value={requiredDate}
                          onChange={(e) => setRequiredDate(e.target.value)}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Quantity Required</label>
                        <div className="relative">
                          <Package className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                          <input
                            type="number"
                            placeholder="e.g. 500"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Target Unit Price (USD)</label>
                        <div className="relative">
                          <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                          <input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 15.50"
                            value={unitPrice}
                            onChange={(e) => setUnitPrice(e.target.value)}
                            className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Notes / Justification</label>
                      <textarea
                        placeholder="Describe your requirement, quality standards, or negotiation points..."
                        value={justification}
                        onChange={(e) => setJustification(e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium dark:bg-slate-950 dark:border-slate-800 dark:text-white min-h-[120px]"
                      />
                    </div>

                    <Button type="submit" disabled={submitting || !selectedProduct} className="w-full h-14 rounded-2xl shadow-glow text-lg">
                      {submitting ? "Submitting Request..." : "Submit Proposal"}
                    </Button>
                  </form>
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="product-catalog"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                <div className="flex flex-col gap-6">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Product Catalog</h2>
                  <div className="grid gap-6">
                    {company.products.length > 0 ? (
                      company.products.map((product) => (
                        <Card key={product.productId} className="p-0 overflow-hidden border-slate-200 dark:border-slate-800 group hover:border-brand-blue/30 transition-all">
                          <div className="flex flex-col md:flex-row h-full">
                            <div className="md:w-48 h-48 bg-slate-100 dark:bg-slate-800 shrink-0 relative overflow-hidden">
                              {product.imageUrls && product.imageUrls[0] ? (
                                <img src={product.imageUrls[0]} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={product.productName} />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-300 dark:text-slate-700">
                                  <ImageIcon size={48} />
                                </div>
                              )}
                            </div>
                            <div className="p-6 flex-1 flex flex-col justify-between">
                              <div>
                                <div className="flex justify-between items-start mb-2">
                                  <h4 className="text-xl font-bold text-slate-900 dark:text-white">{product.productName}</h4>
                                  <Badge variant="info" className="text-[10px]">{product.category}</Badge>
                                </div>
                                <p className="text-sm text-slate-500 leading-relaxed line-clamp-2 mb-4">
                                  {product.description || "No description provided for this product."}
                                </p>
                              </div>
                              <div className="flex items-center justify-between mt-auto">
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                   <Hash className="h-3.5 w-3.5" />
                                   {product.productId}
                                 </div>
                                 <Button variant="secondary" size="sm" onClick={() => {
                                   setSelectedProduct(product);
                                   setIsNegotiating(true);
                                 }} className="rounded-xl font-bold">
                                   Request Supply
                                 </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))
                    ) : (
                      <Card className="p-12 text-center border-dashed">
                        <Package className="mx-auto h-12 w-12 text-slate-300 mb-4" />
                        <p className="text-slate-500 italic">This company hasn't listed any public products yet.</p>
                      </Card>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
