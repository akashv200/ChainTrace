import { useEffect, useMemo, useState } from "react";
import Button from "../common/Button";
import Card from "../common/Card";
import Badge from "../common/Badge";
import RoughRouteMap from "../maps/RoughRouteMap";
import { api, type ComplaintRecord, type Shipment } from "../../services/api";
import { useToast } from "../common/Toast";
import { formatDate } from "../../lib/utils";
import { useChainTraceStore } from "../../store/useChainTraceStore";

const fieldClassName =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 transition focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

function money(value: number | null | undefined) {
  if (value == null) return "-";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function badgeForStatus(status?: string) {
  if (!status) return "default";
  if (["delivered"].includes(status)) return "success";
  if (["planned", "packed", "in_transit", "delayed"].includes(status)) return "warning";
  if (["cancelled"].includes(status)) return "danger";
  return "info";
}

function complaintBadge(status?: string) {
  if (!status) return "default";
  if (["resolved", "closed"].includes(status)) return "success";
  if (["under_review"].includes(status)) return "warning";
  if (["rejected"].includes(status)) return "danger";
  return "info";
}

export default function ShipmentWorkspace() {
  const { toast } = useToast();
  const products = useChainTraceStore((state) => state.products);
  const setActiveJourneyProductId = useChainTraceStore((state) => state.setActiveJourneyProductId);
  const setActiveJourneyPlan = useChainTraceStore((state) => state.setActiveJourneyPlan);
  const commitActiveJourneyPlan = useChainTraceStore((state) => state.commitActiveJourneyPlan);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [form, setForm] = useState({
    destinationCompanyId: "",
    carrierName: "",
    trackingNumber: "",
    freightCost: "",
    routeSummary: "",
    originLocation: "",
    destinationLocation: "",
    transportMode: "road"
  });
  const [journeyForm, setJourneyForm] = useState({
    productId: "",
    originLocation: "",
    transitLocations: "",
    destinationLocation: "",
    stepDelayMs: "5000"
  });

  const journeyCandidates = useMemo(() => {
    const next = new Map<
      string,
      {
        id: string;
        name: string;
        origin?: string;
        source: "shipment" | "store";
      }
    >();

    for (const shipment of shipments) {
      if (!shipment.product_id) continue;
      next.set(shipment.product_id, {
        id: shipment.product_id,
        name: shipment.product_name ?? shipment.product_id,
        origin: shipment.pickup_location ?? undefined,
        source: "shipment"
      });
    }

    for (const product of products) {
      if (next.has(product.id)) continue;
      next.set(product.id, {
        id: product.id,
        name: product.name,
        origin: product.origin,
        source: "store"
      });
    }

    return Array.from(next.values()).sort((a, b) => {
      if (a.source !== b.source) return a.source === "shipment" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [products, shipments]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [shipmentRows, complaintRows] = await Promise.all([
        api.listShipments(),
        api.listComplaints()
      ]);
      setShipments(shipmentRows);
      setComplaints(complaintRows);
    } catch (err: any) {
      setError(err.message || "Failed to load shipments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!journeyForm.productId && journeyCandidates[0]) {
      setJourneyForm((current) => ({
        ...current,
        productId: journeyCandidates[0].id,
        originLocation: current.originLocation || journeyCandidates[0].origin || ""
      }));
    }
  }, [journeyCandidates, journeyForm.productId]);

  useEffect(() => {
    setActiveJourneyPlan({
      productId: journeyForm.productId || null,
      originLocation: journeyForm.originLocation,
      transitLocations: journeyForm.transitLocations
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean),
      destinationLocation: journeyForm.destinationLocation
    });
  }, [journeyForm.destinationLocation, journeyForm.originLocation, journeyForm.productId, journeyForm.transitLocations, setActiveJourneyPlan]);

  async function createShipment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createShipment({
        destinationCompanyId: form.destinationCompanyId,
        carrierName: form.carrierName || undefined,
        trackingNumber: form.trackingNumber || undefined,
        freightCost: form.freightCost ? Number(form.freightCost) : undefined,
        routeSummary: form.routeSummary || undefined,
        legs:
          form.originLocation && form.destinationLocation
            ? [
                {
                  originLocation: form.originLocation,
                  destinationLocation: form.destinationLocation,
                  transportMode: form.transportMode
                }
              ]
            : undefined
      });
      toast("Shipment created successfully.", "success");
      setForm({
        destinationCompanyId: "",
        carrierName: "",
        trackingNumber: "",
        freightCost: "",
        routeSummary: "",
        originLocation: "",
        destinationLocation: "",
        transportMode: "road"
      });
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to create shipment", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function simulateJourney(e: React.FormEvent) {
    e.preventDefault();
    if (!journeyForm.productId || !journeyForm.destinationLocation) {
      toast("Select a product and destination first.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const transitLocations = journeyForm.transitLocations
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);

      const result = await api.triggerProductJourneySimulation({
        productId: journeyForm.productId,
        originLocation: journeyForm.originLocation || undefined,
        transitLocations,
        destinationLocation: journeyForm.destinationLocation,
        stepDelayMs: Number.parseInt(journeyForm.stepDelayMs, 10) || 5000
      });

      setActiveJourneyProductId(journeyForm.productId);
      setActiveJourneyPlan({
        productId: journeyForm.productId,
        originLocation: journeyForm.originLocation,
        transitLocations,
        destinationLocation: journeyForm.destinationLocation
      });
      commitActiveJourneyPlan();
      toast(`Journey simulation queued for ${result.productId}.`, "success");
      setJourneyForm((current) => ({
        ...current,
        transitLocations: "",
        stepDelayMs: "5000"
      }));
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to simulate journey", "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return <Card className="mt-6 text-sm text-slate-600 dark:text-slate-300">{error}</Card>;
  }

  return (
    <section className="mt-6 grid gap-5 xl:grid-cols-2">
      <Card>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Create Shipment</h2>
        <form className="mt-4 space-y-3" onSubmit={createShipment}>
          <input className={fieldClassName} placeholder="Destination Company ID" required value={form.destinationCompanyId} onChange={(e) => setForm((c) => ({ ...c, destinationCompanyId: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={fieldClassName} placeholder="Carrier" value={form.carrierName} onChange={(e) => setForm((c) => ({ ...c, carrierName: e.target.value }))} />
            <input className={fieldClassName} placeholder="Tracking Number" value={form.trackingNumber} onChange={(e) => setForm((c) => ({ ...c, trackingNumber: e.target.value }))} />
          </div>
          <textarea className={`${fieldClassName} min-h-16 resize-y`} placeholder="Route Summary" value={form.routeSummary} onChange={(e) => setForm((c) => ({ ...c, routeSummary: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={fieldClassName} placeholder="Origin Location" value={form.originLocation} onChange={(e) => setForm((c) => ({ ...c, originLocation: e.target.value }))} />
            <input className={fieldClassName} placeholder="Destination Location" value={form.destinationLocation} onChange={(e) => setForm((c) => ({ ...c, destinationLocation: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select className={fieldClassName} value={form.transportMode} onChange={(e) => setForm((c) => ({ ...c, transportMode: e.target.value }))}>
              <option value="road">Road</option>
              <option value="rail">Rail</option>
              <option value="air">Air</option>
              <option value="sea">Sea</option>
              <option value="multimodal">Multimodal</option>
            </select>
            <input className={fieldClassName} type="number" min="0" step="0.01" placeholder="Freight Cost" value={form.freightCost} onChange={(e) => setForm((c) => ({ ...c, freightCost: e.target.value }))} />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Saving..." : "Create Shipment"}</Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Journey Simulator</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Queue a timed tracking story for one product. The app will emit `dispatched`, `in-transit`, and `delivered` checkpoints over time so everyone sees the movement live.
        </p>
        <form className="mt-4 space-y-3" onSubmit={simulateJourney}>
          {journeyCandidates.length > 0 ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold uppercase tracking-wide text-slate-400">GreenFreight assignments</span>
                <span>Pick one of the seeded distributor products below, or choose any other product from the list.</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {journeyCandidates
                  .filter((item) => item.source === "shipment")
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        journeyForm.productId === item.id
                          ? "border-brand-blue bg-brand-blue/10 text-brand-blue"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      }`}
                      onClick={() =>
                        setJourneyForm((current) => ({
                          ...current,
                          productId: item.id,
                          originLocation: current.originLocation || item.origin || ""
                        }))
                      }
                    >
                      {item.name} ({item.id})
                    </button>
                  ))}
              </div>
            </div>
          ) : null}

          {journeyCandidates.length > 0 ? (
            <select
              className={fieldClassName}
              value={journeyForm.productId}
              onChange={(e) => {
                const productId = e.target.value;
                const product = journeyCandidates.find((item) => item.id === productId);
                setJourneyForm((current) => ({
                  ...current,
                  productId,
                  originLocation: product?.origin || current.originLocation
                }));
                setActiveJourneyPlan({
                  productId,
                  originLocation: product?.origin || journeyForm.originLocation,
                  transitLocations: journeyForm.transitLocations
                    .split(",")
                    .map((entry) => entry.trim())
                    .filter(Boolean),
                  destinationLocation: journeyForm.destinationLocation
                });
              }}
            >
              <option value="">Select Product</option>
              {journeyCandidates.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.id}){product.source === "shipment" ? " • Assigned" : ""}
                </option>
              ))}
            </select>
          ) : (
            <input
              className={fieldClassName}
              placeholder="Product ID"
              value={journeyForm.productId}
              onChange={(e) => setJourneyForm((current) => ({ ...current, productId: e.target.value }))}
              required
            />
          )}
          <input
            className={fieldClassName}
            placeholder="Origin Location"
            value={journeyForm.originLocation}
            onChange={(e) => setJourneyForm((current) => ({ ...current, originLocation: e.target.value }))}
          />
          <textarea
            className={`${fieldClassName} min-h-24 resize-y`}
            placeholder="Transit Locations, comma separated"
            value={journeyForm.transitLocations}
            onChange={(e) => setJourneyForm((current) => ({ ...current, transitLocations: e.target.value }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className={fieldClassName}
              placeholder="Destination Location"
              value={journeyForm.destinationLocation}
              onChange={(e) => setJourneyForm((current) => ({ ...current, destinationLocation: e.target.value }))}
              required
            />
            <input
              className={fieldClassName}
              type="number"
              min="1000"
              step="500"
              placeholder="Delay per step (ms)"
              value={journeyForm.stepDelayMs}
              onChange={(e) => setJourneyForm((current) => ({ ...current, stepDelayMs: e.target.value }))}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Use a shorter delay like `3000` to demo quickly, or a longer delay if you want the shipment to feel more gradual.
          </p>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Simulating..." : "Simulate Live Journey"}
          </Button>
        </form>
      </Card>

      <Card className="xl:overflow-hidden">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Shipment Board</h2>
          <Badge variant="info">{shipments.length} tracked</Badge>
        </div>
        {loading ? <p className="text-sm text-slate-500">Loading...</p> : shipments.length === 0 ? <p className="text-sm text-slate-500">No shipments created yet.</p> : (
          <div className="space-y-3 xl:max-h-[640px] xl:overflow-y-auto xl:pr-2">
            {shipments.map((shipment) => (
              <div key={shipment.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{shipment.shipment_code}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {shipment.source_company_name ?? shipment.source_company_id} to {shipment.destination_company_name ?? shipment.destination_company_id ?? "-"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Distributor: {shipment.distributor_company_name ?? shipment.distributor_company_id ?? "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={badgeForStatus(shipment.current_status) as any}>{shipment.current_status}</Badge>
                    <Badge variant="default">{shipment.leg_count ?? 0} legs</Badge>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
                  <span>Product: {shipment.product_name ?? shipment.product_id ?? "-"}</span>
                  <span>Quantity: {shipment.product_quantity ?? "-"}</span>
                  <span>Weight: {shipment.weight_kg ?? "-"} kg</span>
                  <span>Deadline: {shipment.deadline_at ? formatDate(shipment.deadline_at) : "-"}</span>
                  <span>Pickup: {shipment.pickup_location ?? "-"}</span>
                  <span>Delivery: {shipment.delivery_location ?? "-"}</span>
                  <span>Vehicle: {shipment.vehicle_recommendation ?? "-"}</span>
                  <span>Required speed: {shipment.required_speed_kmh ?? "-"} km/h</span>
                </div>

                <div className="mt-3 grid gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
                  <span>Carrier: {shipment.carrier_name ?? "-"}</span>
                  <span>Tracking: {shipment.tracking_number ?? "-"}</span>
                  <span>ETA: {shipment.estimated_arrival_at ? formatDate(shipment.estimated_arrival_at) : "-"}</span>
                  <span>Freight: {money(shipment.freight_cost)}</span>
                </div>

                {shipment.route_summary ? <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{shipment.route_summary}</p> : null}

                {shipment.ai_report && typeof shipment.ai_report === "object" ? (
                  <div className="mt-4 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <span>Feasibility: {(shipment.ai_report as any).feasibility ?? "-"}</span>
                      <span>Required speed: {(shipment.ai_report as any).requiredSpeedKmh ?? shipment.required_speed_kmh ?? "-"} km/h</span>
                      <span>Vehicle speed: {(shipment.ai_report as any).selectedVehicleSpeedKmh ?? shipment.current_vehicle_speed_kmh ?? "-"} km/h</span>
                      <span>Travel hours: {(shipment.ai_report as any).estimatedTravelHours ?? "-"}</span>
                    </div>
                    {typeof (shipment.ai_report as any).summary === "string" ? <p>{(shipment.ai_report as any).summary}</p> : null}
                  </div>
                ) : null}

                <div className="mt-4">
                  <RoughRouteMap routeMap={shipment.route_map} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Complaint Queue</h2>
          <Badge variant="warning">{complaints.length}</Badge>
        </div>
        {loading ? <p className="text-sm text-slate-500">Loading...</p> : complaints.length === 0 ? <p className="text-sm text-slate-500">No complaints logged yet.</p> : (
          <div className="space-y-3">
            {complaints.map((complaint) => (
              <div key={complaint.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{complaint.issue_summary}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {complaint.product_name ?? complaint.product_id ?? "-"} | {complaint.reporter_name ?? complaint.reporter_email ?? "Anonymous"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={complaintBadge(complaint.status) as any}>{complaint.status}</Badge>
                    <Badge variant={complaint.severity === "critical" || complaint.severity === "high" ? "danger" : complaint.severity === "medium" ? "warning" : "info"}>{complaint.complaint_type}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{complaint.description}</p>
                <div className="mt-3 grid gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
                  <span>Location: {complaint.location ?? "-"}</span>
                  <span>Order: {complaint.order_reference ?? "-"}</span>
                  <span>Shipment: {complaint.shipment_reference ?? "-"}</span>
                  <span>Reported: {formatDate(complaint.created_at)}</span>
                </div>
                {complaint.resolution_notes ? <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Resolution: {complaint.resolution_notes}</p> : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </section>
  );
}
