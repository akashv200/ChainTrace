import Badge from "../common/Badge";
import { cn } from "../../lib/utils";
import type { TransportRouteMap } from "../../services/api";

interface RoughRouteMapProps {
  routeMap?: TransportRouteMap | null;
  className?: string;
}

const pointColors: Record<string, string> = {
  pickup: "#22C55E",
  midpoint: "#F59E0B",
  delivery: "#3B82F6"
};

function feasibilityBadge(feasibility?: TransportRouteMap["feasibility"]) {
  if (feasibility === "feasible") return "success";
  if (feasibility === "tight") return "warning";
  if (feasibility === "late") return "danger";
  return "default";
}

export default function RoughRouteMap({ routeMap, className }: RoughRouteMapProps) {
  if (!routeMap?.points?.length) {
    return (
      <div className={cn("rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300", className)}>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Waiting for assignment</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            The AI route sketch will appear after you generate a distributor assignment.
          </p>
          <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">
            Add a distributor company ID, pickup location, delivery location, and deadline. Once the shipment plan is created, this panel will draw the route.
          </p>
        </div>
      </div>
    );
  }

  const [pickup, midpoint, delivery] = routeMap.points;
  const path = midpoint
    ? `M ${pickup.x} ${pickup.y} Q ${midpoint.x} ${midpoint.y} ${delivery.x} ${delivery.y}`
    : `M ${pickup.x} ${pickup.y} L ${delivery.x} ${delivery.y}`;

  return (
    <div className={cn("overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 text-white shadow-[0_24px_40px_-24px_rgba(15,23,42,0.75)]", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">AI route sketch</p>
          <p className="text-sm font-semibold text-white">{routeMap.distanceKm} km rough plan</p>
        </div>
        <Badge variant={feasibilityBadge(routeMap.feasibility)}>{routeMap.feasibility}</Badge>
      </div>

      <div className="relative bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.18),_transparent_34%),linear-gradient(180deg,_rgba(15,23,42,0.96),_rgba(2,6,23,1))]">
        <svg viewBox="0 0 100 100" className="h-64 w-full">
          <defs>
            <linearGradient id="route-line-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>

          {Array.from({ length: 9 }).map((_, index) => (
            <line key={`h-${index}`} x1="0" y1={`${index * 12.5}`} x2="100" y2={`${index * 12.5}`} stroke="rgba(255,255,255,0.05)" strokeWidth="0.25" />
          ))}
          {Array.from({ length: 9 }).map((_, index) => (
            <line key={`v-${index}`} y1="0" x1={`${index * 12.5}`} y2="100" x2={`${index * 12.5}`} stroke="rgba(255,255,255,0.05)" strokeWidth="0.25" />
          ))}

          <path d={path} fill="none" stroke="url(#route-line-gradient)" strokeWidth="1.8" strokeDasharray="1.6 1" />
          <path d={path} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.5" />

          {routeMap.points.map((point) => (
            <g key={point.key}>
              <circle cx={point.x} cy={point.y} r="4.2" fill={pointColors[point.key]} />
              <circle cx={point.x} cy={point.y} r="7" fill="none" stroke={pointColors[point.key]} strokeOpacity="0.35" strokeWidth="0.7" />
              <rect
                x={Math.max(4, Math.min(60, point.x + 4))}
                y={Math.max(6, Math.min(88, point.y - 9))}
                width="34"
                height="8"
                rx="2"
                fill="rgba(15,23,42,0.88)"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="0.4"
              />
              <text x={Math.max(6, Math.min(62, point.x + 6))} y={Math.max(11, Math.min(93, point.y - 3))} fill="#F8FAFC" fontSize="3.6" fontWeight="600">
                {point.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid gap-px border-t border-white/10 bg-white/5 md:grid-cols-3">
        <div className="bg-slate-950/95 px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Deadline window</p>
          <p className="mt-1 text-sm font-semibold text-white">{routeMap.deadlineHours} hrs</p>
        </div>
        <div className="bg-slate-950/95 px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Required speed</p>
          <p className="mt-1 text-sm font-semibold text-white">{routeMap.requiredSpeedKmh} km/h</p>
        </div>
        <div className="bg-slate-950/95 px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Vehicle speed</p>
          <p className="mt-1 text-sm font-semibold text-white">{routeMap.selectedVehicleSpeedKmh} km/h</p>
        </div>
      </div>
    </div>
  );
}
