import crypto from "node:crypto";

export interface RoutePoint {
  key: "pickup" | "midpoint" | "delivery";
  label: string;
  location: string;
  x: number;
  y: number;
}

export interface RouteSketch {
  width: number;
  height: number;
  points: RoutePoint[];
  distanceKm: number;
  deadlineHours: number;
  requiredSpeedKmh: number;
  selectedVehicleSpeedKmh: number;
  feasibility: "feasible" | "tight" | "late";
}

export interface VehicleRecommendation {
  vehicleType: string;
  capacityBand: string;
  maxSpeedKmh: number;
  reason: string;
}

export interface TransportPlanInput {
  productName?: string | null;
  productQuantity: number;
  weightKg?: number | null;
  pickupLocation: string;
  deliveryLocation: string;
  deadlineAt: string;
  currentVehicleSpeedKmh?: number | null;
  transportMode?: string | null;
  distributorName?: string | null;
}

export interface TransportPlanResult {
  estimatedWeightKg: number;
  weightSource: "provided" | "estimated";
  vehicleRecommendation: VehicleRecommendation;
  routeMap: RouteSketch;
  routeSummary: string;
  aiReport: Record<string, unknown>;
  routeLegs: Array<{
    legSequence: number;
    originLocation: string;
    destinationLocation: string;
    transportMode: string;
    status: string;
    plannedDepartureAt: string;
    plannedArrivalAt: string;
    distanceKm: number;
  }>;
  plannedDepartureAt: string;
  plannedArrivalAt: string;
  requiredSpeedKmh: number;
  selectedVehicleSpeedKmh: number;
  estimatedTravelHours: number;
  speedGapKmh: number;
  canMeetDeadline: boolean;
}

const MIN_CANVAS_MARGIN = 12;
const MAX_CANVAS = 100;
const MS_PER_HOUR = 1000 * 60 * 60;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function hashPoint(location: string, salt: string) {
  const digest = crypto.createHash("sha256").update(`${salt}:${location}`).digest();
  const x = MIN_CANVAS_MARGIN + (digest[0] / 255) * (MAX_CANVAS - MIN_CANVAS_MARGIN * 2);
  const y = MIN_CANVAS_MARGIN + (digest[1] / 255) * (MAX_CANVAS - MIN_CANVAS_MARGIN * 2);
  return { x: Math.round(x), y: Math.round(y) };
}

function getVehicleRecommendation(weightKg: number): VehicleRecommendation {
  if (weightKg >= 12_000) {
    return {
      vehicleType: "Container Truck",
      capacityBand: "12+ ton load",
      maxSpeedKmh: 42,
      reason: "This load is in the container-truck band, so use a high-capacity freight vehicle."
    };
  }

  if (weightKg >= 5_000) {
    return {
      vehicleType: "Heavy-Duty Truck",
      capacityBand: "5-12 ton load",
      maxSpeedKmh: 48,
      reason: "The shipment is heavy enough to need a large rigid truck."
    };
  }

  if (weightKg >= 1_500) {
    return {
      vehicleType: "Box Truck",
      capacityBand: "1.5-5 ton load",
      maxSpeedKmh: 52,
      reason: "A box truck keeps the load protected while staying efficient for mid-size freight."
    };
  }

  if (weightKg >= 500) {
    return {
      vehicleType: "Cargo Van",
      capacityBand: "500 kg-1.5 ton load",
      maxSpeedKmh: 58,
      reason: "This load fits a cargo van or small freight carrier."
    };
  }

  return {
    vehicleType: "Mini Pickup",
    capacityBand: "Light load",
    maxSpeedKmh: 62,
    reason: "The load is light, so a mini pickup is the most efficient option."
  };
}

export function buildTransportPlan(input: TransportPlanInput): TransportPlanResult {
  const deadline = new Date(input.deadlineAt);
  if (Number.isNaN(deadline.getTime())) {
    throw new Error("deadlineAt must be a valid date-time value");
  }

  const providedWeight = Number(input.weightKg);
  const weightSource: "provided" | "estimated" = Number.isFinite(providedWeight) && providedWeight > 0 ? "provided" : "estimated";
  const estimatedWeightKg = weightSource === "provided"
    ? round(providedWeight, 1)
    : round(Math.max(25, Number(input.productQuantity || 0) * 1.25), 1);

  const pickupPoint = hashPoint(input.pickupLocation, "pickup");
  const deliveryPoint = hashPoint(input.deliveryLocation, "delivery");
  const midPoint = {
    x: clamp(Math.round((pickupPoint.x + deliveryPoint.x) / 2 + (deliveryPoint.y - pickupPoint.y) * 0.08), MIN_CANVAS_MARGIN, MAX_CANVAS - MIN_CANVAS_MARGIN),
    y: clamp(Math.round((pickupPoint.y + deliveryPoint.y) / 2 + (pickupPoint.x - deliveryPoint.x) * 0.08), MIN_CANVAS_MARGIN, MAX_CANVAS - MIN_CANVAS_MARGIN)
  };

  const distanceKm = round(Math.max(15, Math.hypot(deliveryPoint.x - pickupPoint.x, deliveryPoint.y - pickupPoint.y) * 8.5), 1);
  const deadlineHours = Math.max((deadline.getTime() - Date.now()) / MS_PER_HOUR, 0.25);
  const requiredSpeedKmh = round(distanceKm / deadlineHours, 1);

  const vehicleRecommendation = getVehicleRecommendation(estimatedWeightKg);
  const selectedVehicleSpeedKmh = Number.isFinite(Number(input.currentVehicleSpeedKmh)) && Number(input.currentVehicleSpeedKmh) > 0
    ? round(Number(input.currentVehicleSpeedKmh), 1)
    : vehicleRecommendation.maxSpeedKmh;
  const estimatedTravelHours = round(distanceKm / selectedVehicleSpeedKmh, 1);
  const canMeetDeadline = estimatedTravelHours <= deadlineHours;
  const speedGapKmh = round(requiredSpeedKmh - selectedVehicleSpeedKmh, 1);
  const feasibility: RouteSketch["feasibility"] = !canMeetDeadline ? "late" : speedGapKmh > 5 ? "tight" : "feasible";

  const plannedDepartureAt = new Date();
  plannedDepartureAt.setMinutes(plannedDepartureAt.getMinutes() + 15);
  const plannedArrivalAt = new Date(plannedDepartureAt.getTime() + estimatedTravelHours * MS_PER_HOUR);

  const routeSummary = `${input.productName ?? "Shipment"} from ${input.pickupLocation} to ${input.deliveryLocation} is roughly ${distanceKm} km. ` +
    `Recommended vehicle: ${vehicleRecommendation.vehicleType}. Average speed needed: ${requiredSpeedKmh} km/h.`;

  const routeLegs = [
    {
      legSequence: 1,
      originLocation: input.pickupLocation,
      destinationLocation: input.deliveryLocation,
      transportMode: input.transportMode ?? "road",
      status: "planned",
      plannedDepartureAt: plannedDepartureAt.toISOString(),
      plannedArrivalAt: plannedArrivalAt.toISOString(),
      distanceKm
    }
  ];

  return {
    estimatedWeightKg,
    weightSource,
    vehicleRecommendation,
    routeMap: {
      width: 100,
      height: 100,
      points: [
        { key: "pickup", label: "Pickup", location: input.pickupLocation, ...pickupPoint },
        { key: "midpoint", label: "Rough Route", location: input.distributorName ? `Via ${input.distributorName}` : "Mid-route checkpoint", ...midPoint },
        { key: "delivery", label: "Delivery", location: input.deliveryLocation, ...deliveryPoint }
      ],
      distanceKm,
      deadlineHours: round(deadlineHours, 1),
      requiredSpeedKmh,
      selectedVehicleSpeedKmh,
      feasibility
    },
    routeSummary,
    aiReport: {
      summary: routeSummary,
      vehicleRecommendation,
      estimatedWeightKg,
      weightSource,
      distanceKm,
      deadlineHours: round(deadlineHours, 1),
      requiredSpeedKmh,
      selectedVehicleSpeedKmh,
      estimatedTravelHours,
      speedGapKmh,
      canMeetDeadline,
      feasibility,
      pickupLocation: input.pickupLocation,
      deliveryLocation: input.deliveryLocation,
      transportMode: input.transportMode ?? "road"
    },
    routeLegs,
    plannedDepartureAt: plannedDepartureAt.toISOString(),
    plannedArrivalAt: plannedArrivalAt.toISOString(),
    requiredSpeedKmh,
    selectedVehicleSpeedKmh,
    estimatedTravelHours,
    speedGapKmh,
    canMeetDeadline
  };
}
