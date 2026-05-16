import { useMemo, useState, useRef } from "react";
import { Camera, Search } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Card from "../components/common/Card";
import Button from "../components/common/Button";
import VerificationResult from "../components/verification/VerificationResult";
import QrScanner from "../components/common/QrScanner";
import { useToast } from "../components/common/Toast";
import { SHOW_DEMO_DATA } from "../config/features";
import { api } from "../services/api";
import { useChainTraceStore } from "../store/useChainTraceStore";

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

export default function VerifyProductPage() {
  const { toast } = useToast();
  const products = useChainTraceStore((state) => state.products);
  const checkpoints = useChainTraceStore((state) => state.checkpoints);
  const [query, setQuery] = useState(SHOW_DEMO_DATA ? "CT-PH-DEMO-003" : "");
  const [loading, setLoading] = useState(false);
  const [remoteData, setRemoteData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [complaintSubmitting, setComplaintSubmitting] = useState(false);
  const [complaintStatus, setComplaintStatus] = useState<string | null>(null);
  const [complaintForm, setComplaintForm] = useState({
    productId: "",
    complaintType: "damaged",
    subject: "",
    description: "",
    orderReference: "",
    shipmentReference: "",
    reporterName: "",
    reporterEmail: "",
    reporterPhone: "",
    location: "",
    evidenceLinks: ""
  });
  const container = useRef<HTMLElement>(null);

  useGSAP(() => {
    gsap.from(".animate-in", {
      y: 30,
      opacity: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: "power3.out"
    });
  }, { scope: container });

  const localProduct = useMemo(
    () => products.find((item) => item.id.toLowerCase() === query.trim().toLowerCase()),
    [products, query]
  );

  const localCheckpoints = useMemo(() => {
    if (!localProduct) return [];
    return checkpoints.filter((cp) => cp.productId === localProduct.id);
  }, [checkpoints, localProduct]);

  async function verifyInput() {
    const id = extractProductId(query);
    if (!id) return;

    if (localProduct) {
      setRemoteData(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await api.verifyProduct(id);
      setRemoteData(data);
    } catch (err: any) {
      setError(err.message ?? "Unable to verify the product right now.");
      setRemoteData(null);
    } finally {
      setLoading(false);
    }
  }

  const handleScan = (data: string) => {
    setQuery(data);
    setIsScannerOpen(false);
    // Use setTimeout to ensure the state update for 'query' is processed before verifyInput
    setTimeout(() => {
      verifyInput();
    }, 100);
  };

  const activeComplaintProductId = complaintForm.productId.trim() || extractProductId(query);

  async function submitComplaint(event: React.FormEvent) {
    event.preventDefault();

    if (!activeComplaintProductId) {
      toast("Please enter or scan a valid product ID first.", "error");
      return;
    }

    if (!complaintForm.description.trim()) {
      toast("Please describe the issue before submitting the complaint.", "error");
      return;
    }

    setComplaintSubmitting(true);
    setComplaintStatus(null);

    try {
      const result = await api.createComplaint({
        productId: activeComplaintProductId,
        complaintType: complaintForm.complaintType as any,
        subject: complaintForm.subject || undefined,
        description: complaintForm.description,
        orderReference: complaintForm.orderReference || undefined,
        shipmentReference: complaintForm.shipmentReference || undefined,
        reporterName: complaintForm.reporterName || undefined,
        reporterEmail: complaintForm.reporterEmail || undefined,
        reporterPhone: complaintForm.reporterPhone || undefined,
        location: complaintForm.location || undefined,
        evidenceLinks: complaintForm.evidenceLinks || undefined
      });

      setComplaintStatus(result.complaintId);
      toast("Complaint submitted successfully.", "success");
      setComplaintForm((current) => ({
        ...current,
        subject: "",
        description: "",
        orderReference: "",
        shipmentReference: "",
        reporterName: "",
        reporterEmail: "",
        reporterPhone: "",
        location: "",
        evidenceLinks: ""
      }));
    } catch (err: any) {
      toast(err.message || "Unable to submit complaint", "error");
    } finally {
      setComplaintSubmitting(false);
    }
  }

  return (
    <main ref={container} className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 dark:[&_*]:text-white dark:[&_input]:border-slate-700 dark:[&_input]:bg-slate-800 dark:[&_input]:placeholder:text-white/70 dark:[&_textarea]:border-slate-700 dark:[&_textarea]:bg-slate-800 dark:[&_textarea]:placeholder:text-white/70 dark:[&_select]:border-slate-700 dark:[&_select]:bg-slate-800 dark:[&_select]:text-white dark:[&_.bg-slate-50]:!bg-slate-800 dark:[&_.border-slate-200]:!border-slate-700 dark:[&_.border-slate-300]:!border-slate-700">
      {isScannerOpen && (
        <QrScanner 
          onScan={handleScan} 
          onClose={() => setIsScannerOpen(false)} 
        />
      )}

      <div className="animate-in">
        <p className="text-xs uppercase text-slate-500">Public Portal</p>
        <h1 className="text-3xl font-semibold text-slate-900">Verify Product Authenticity</h1>
        <p className="mt-2 text-slate-600">Scan QR code or enter Product ID to verify blockchain-backed provenance.</p>
      </div>

      <Card className="animate-in grid gap-4 md:grid-cols-[1fr_auto] border-slate-200 shadow-2xl overflow-hidden p-0">
        <div 
          onClick={() => setIsScannerOpen(true)}
          className="bg-slate-900 p-8 relative group transition-all cursor-pointer hover:bg-slate-800"
        >
          <div className="flex flex-col items-center justify-center text-center gap-4">
            <div className="h-20 w-20 rounded-3xl bg-brand-gradient shadow-[0_0_20px_rgba(59,130,246,0.5)] flex items-center justify-center text-white group-hover:scale-110 transition-transform duration-500">
              <Camera className="h-10 w-10" />
            </div>
            <div>
              <p className="text-lg font-black text-white uppercase tracking-widest">Live QR Scanner</p>
              <div className="h-1 w-12 bg-brand-blue mx-auto mt-2 rounded-full opacity-50" />
              <p className="text-sm text-slate-400 mt-4 max-w-[320px] font-medium leading-relaxed">
                Click to activate camera and scan blockchain-encrypted QR codes for instant provenance verification.
              </p>
            </div>
          </div>
          
          {/* Decorative scanner lines */}
          <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-brand-blue m-4 opacity-40" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-brand-blue m-4 opacity-40" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-brand-blue m-4 opacity-40" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-brand-blue m-4 opacity-40" />
          
          <div className="absolute inset-0 bg-brand-blue/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        </div>

        <div className="flex flex-col justify-center p-8 gap-4 md:w-[420px] bg-white dark:bg-slate-950">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Manual Entry</label>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") verifyInput();
            }}
            className="h-12 flex-1 rounded-xl border border-slate-200 px-4 text-sm"
            placeholder="Enter product ID or paste verify URL"
          />
          <Button className="h-12 px-4" onClick={verifyInput} disabled={loading}>
            <Search className="mr-2 h-4 w-4" />
            {loading ? "Checking..." : "Verify"}
          </Button>
        </div>
      </Card>

      {localProduct ? (
        <div className="animate-in">
          <VerificationResult product={localProduct} checkpoints={localCheckpoints} />
        </div>
      ) : remoteData ? (
        <div className="animate-in">
          <VerificationResult product={remoteData.product} checkpoints={remoteData.checkpoints} />
        </div>
      ) : (
        <Card className="animate-in">
          {error ? (
            <p className="text-sm text-red-600">
              {error}
            </p>
          ) : query.trim() ? (
            <p className="text-sm text-slate-600">
              Start verification to check authenticity of <span className="font-mono">{query}</span>.
            </p>
          ) : (
            <p className="text-sm text-slate-600">Enter a product ID or scan a QR code to verify a product.</p>
          )}
        </Card>
      )}

      <Card className="animate-in">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500">Issue reporting</p>
            <h2 className="text-2xl font-semibold text-slate-900">Register a complaint</h2>
          </div>
          {complaintStatus ? <p className="text-sm font-medium text-emerald-600">Complaint submitted: {complaintStatus}</p> : null}
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Use this form if the product is damaged, missing, fake, delayed, or otherwise not what you expected.
        </p>

        <form className="mt-4 space-y-3" onSubmit={submitComplaint}>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.productId || activeComplaintProductId}
              onChange={(event) => setComplaintForm((current) => ({ ...current, productId: event.target.value }))}
              placeholder="Product ID"
              required
            />
            <select
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.complaintType}
              onChange={(event) => setComplaintForm((current) => ({ ...current, complaintType: event.target.value }))}
            >
              <option value="damaged">Damaged</option>
              <option value="not_received">Not received</option>
              <option value="fake">Fake / counterfeit</option>
              <option value="late_delivery">Late delivery</option>
              <option value="missing_items">Missing items</option>
              <option value="wrong_product">Wrong product</option>
              <option value="quality_issue">Quality issue</option>
              <option value="other">Other</option>
            </select>
          </div>
          <input
            className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm"
            value={complaintForm.subject}
            onChange={(event) => setComplaintForm((current) => ({ ...current, subject: event.target.value }))}
            placeholder="Complaint subject"
          />
          <textarea
            className="min-h-28 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm"
            value={complaintForm.description}
            onChange={(event) => setComplaintForm((current) => ({ ...current, description: event.target.value }))}
            placeholder="Describe what happened, when it happened, and what is wrong with the product or delivery."
            required
          />
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.orderReference}
              onChange={(event) => setComplaintForm((current) => ({ ...current, orderReference: event.target.value }))}
              placeholder="Order reference"
            />
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.shipmentReference}
              onChange={(event) => setComplaintForm((current) => ({ ...current, shipmentReference: event.target.value }))}
              placeholder="Shipment reference"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.reporterName}
              onChange={(event) => setComplaintForm((current) => ({ ...current, reporterName: event.target.value }))}
              placeholder="Reporter name"
            />
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.reporterEmail}
              onChange={(event) => setComplaintForm((current) => ({ ...current, reporterEmail: event.target.value }))}
              placeholder="Reporter email"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.reporterPhone}
              onChange={(event) => setComplaintForm((current) => ({ ...current, reporterPhone: event.target.value }))}
              placeholder="Reporter phone"
            />
            <input
              className="h-12 rounded-xl border border-slate-200 px-4 text-sm"
              value={complaintForm.location}
              onChange={(event) => setComplaintForm((current) => ({ ...current, location: event.target.value }))}
              placeholder="Pickup / delivery location"
            />
          </div>
          <textarea
            className="min-h-24 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm"
            value={complaintForm.evidenceLinks}
            onChange={(event) => setComplaintForm((current) => ({ ...current, evidenceLinks: event.target.value }))}
            placeholder="Evidence links, one per line"
          />
          <Button type="submit" className="w-full" disabled={complaintSubmitting}>
            {complaintSubmitting ? "Submitting..." : "Submit Complaint"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
