import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SHOW_DEMO_DATA } from "../../config/features";
import { useChainTraceStore } from "../../store/useChainTraceStore";

const defaultCenter: [number, number] = [40.7128, -74.006];
const routeAnchor: [number, number] = [39.8283, -98.5795];
const demoMarkers: Array<{ color: string; position: [number, number] }> = [
  { color: "#22C55E", position: [37.0902, -95.7129] },
  { color: "#8B5CF6", position: [40.4168, -3.7038] }
];

function hashLocation(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function locationToLatLng(location: string, index: number): [number, number] {
  const hash = hashLocation(location);
  const latOffset = ((hash % 900) / 900 - 0.5) * 7;
  const lngOffset = ((((hash / 900) % 900) / 900) - 0.5) * 10;
  const latitude = routeAnchor[0] + latOffset + index * 0.45;
  const longitude = routeAnchor[1] + lngOffset + index * 0.6;
  return [Number(latitude.toFixed(4)), Number(longitude.toFixed(4))];
}

async function geocodeLocation(location: string): Promise<[number, number] | null> {
  const cacheKey = `chaintrace-geocode:${location.toLowerCase().trim()}`;
  try {
    const cached = window.localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as [number, number];
      if (Array.isArray(parsed) && parsed.length === 2) return parsed;
    }
  } catch {
    // Ignore storage errors and fall back to remote lookup.
  }

  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(location)}`);
    if (!response.ok) return null;

    const results = (await response.json()) as Array<{ lat: string; lon: string }>;
    if (!results.length) return null;

    const position: [number, number] = [Number.parseFloat(results[0].lat), Number.parseFloat(results[0].lon)];
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(position));
    } catch {
      // Ignore cache write failures.
    }
    return position;
  } catch {
    return null;
  }
}

function checkpointColor(type?: string) {
  if (type === "delivered") return "#16A34A";
  if (type === "dispatched") return "#2563EB";
  if (type === "in-transit") return "#F59E0B";
  return "#64748B";
}

function buildMarkerIcon(kind: "origin" | "destination" | "live", color: string) {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        position: relative;
        width: 22px;
        height: 22px;
        transform: translateY(-11px);
        filter: drop-shadow(0 6px 8px rgba(15, 23, 42, 0.25));
      ">
        <div style="
          width: 22px;
          height: 22px;
          border-radius: 9999px 9999px 9999px 2px;
          background: ${color};
          border: 3px solid white;
          transform: rotate(45deg);
          box-sizing: border-box;
        "></div>
        <div style="
          position: absolute;
          inset: 6px;
          border-radius: 9999px;
          background: ${kind === "live" ? "#fff" : "rgba(255,255,255,0.9)"};
        "></div>
      </div>
    `,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
    popupAnchor: [0, -18]
  });
}

export default function TrackingMap() {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<L.Map | null>(null);
  const [resolvedPoints, setResolvedPoints] = useState<Array<{
    checkpointType: string;
    location: string;
    position: [number, number];
    kind: "origin" | "transit" | "destination" | "live";
  }>>([]);
  const [resolving, setResolving] = useState(false);
  const liveCheckpoints = useChainTraceStore((state) => state.checkpoints);
  const liveProducts = useChainTraceStore((state) => state.products);
  const activeJourneyProductId = useChainTraceStore((state) => state.activeJourneyProductId);
  const committedJourneyPlan = useChainTraceStore((state) => state.committedJourneyPlan);

  const journey = useMemo(() => {
    const liveJourneyProductId = [...liveCheckpoints].sort((a, b) => {
      const aTime = new Date(a.timestamp).getTime();
      const bTime = new Date(b.timestamp).getTime();
      return bTime - aTime;
    })[0]?.productId;

    const selectedProductId = activeJourneyProductId ?? committedJourneyPlan.productId ?? liveJourneyProductId ?? null;
    const checkpoints = selectedProductId
      ? liveCheckpoints
          .filter((checkpoint) => checkpoint.productId === selectedProductId)
          .slice()
          .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      : [];

    const planLocations = selectedProductId === committedJourneyPlan.productId
      ? [
          { location: committedJourneyPlan.originLocation, kind: "origin" as const },
          ...committedJourneyPlan.transitLocations.map((location) => ({ location, kind: "transit" as const })),
          { location: committedJourneyPlan.destinationLocation, kind: "destination" as const }
        ].filter((entry) => Boolean(entry.location))
      : [];

    return {
      productId: selectedProductId,
      productName: liveProducts.find((product) => product.id === selectedProductId)?.name ?? selectedProductId,
      checkpoints,
      planLocations
    };
  }, [
    activeJourneyProductId,
    committedJourneyPlan.destinationLocation,
    committedJourneyPlan.originLocation,
    committedJourneyPlan.productId,
    committedJourneyPlan.transitLocations,
    liveCheckpoints,
    liveProducts
  ]);

  const displayPointCount = journey.checkpoints.length > 0 ? journey.checkpoints.length : journey.planLocations.length;
  const destinationLabel = committedJourneyPlan.destinationLocation || "";
  const displayStatus =
    journey.checkpoints.length > 0
      ? journey.checkpoints[journey.checkpoints.length - 1]?.checkpointType === "delivered" && journey.checkpoints[journey.checkpoints.length - 1]?.location
        ? `Destination reached successfully - ${journey.checkpoints[journey.checkpoints.length - 1]?.location}`
        : journey.checkpoints[journey.checkpoints.length - 1]?.checkpointType ?? "idle"
      : journey.planLocations.length > 0
        ? destinationLabel
          ? `planned to ${destinationLabel}`
          : "planned"
        : "idle";

  useEffect(() => {
    let cancelled = false;

    async function resolvePoints() {
      if (journey.checkpoints.length > 0) {
        setResolving(true);
        const points = await Promise.all(
          journey.checkpoints.map(async (checkpoint, index) => {
            const geocoded = await geocodeLocation(checkpoint.location);
            return {
              checkpointType: checkpoint.checkpointType,
              location: checkpoint.location,
              position: geocoded ?? locationToLatLng(`${checkpoint.location}-${checkpoint.productId}`, index),
              kind:
                checkpoint.checkpointType === "dispatched"
                  ? "origin"
                  : checkpoint.checkpointType === "delivered"
                    ? "destination"
                    : "live"
            } as const;
          })
        );

        if (!cancelled) {
          setResolvedPoints(points);
          setResolving(false);
        }
        return;
      }

      if (journey.planLocations.length > 0) {
        setResolving(true);
        const points = await Promise.all(
          journey.planLocations.map(async (entry, index) => {
            const geocoded = await geocodeLocation(entry.location);
            return {
              checkpointType: entry.kind === "origin" ? "dispatched" : entry.kind === "destination" ? "delivered" : "in-transit",
              location: entry.location,
              position: geocoded ?? locationToLatLng(`${entry.location}-${journey.productId ?? "journey"}`, index),
              kind: entry.kind
            } as const;
          })
        );

        if (!cancelled) {
          setResolvedPoints(points);
          setResolving(false);
        }
        return;
      }

      if (SHOW_DEMO_DATA) {
        const points = await Promise.all(
          demoMarkers.map(async (marker, index) => ({
            checkpointType: index === 0 ? "dispatched" : "delivered",
            location: index === 0 ? "Origin checkpoint" : "Destination checkpoint",
            position: marker.position,
            kind: index === 0 ? "origin" : "destination"
          }) as const)
        );
        if (!cancelled) {
          setResolvedPoints(points as any);
          setResolving(false);
        }
        return;
      }

      if (!cancelled) {
        setResolvedPoints([]);
        setResolving(false);
      }
    }

    void resolvePoints();

    return () => {
      cancelled = true;
    };
  }, [journey.checkpoints, journey.planLocations, journey.productId]);

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;

    const map = L.map(mapRef.current, {
      center: defaultCenter,
      zoom: 2.6,
      zoomControl: true
    });

    instanceRef.current = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    if (SHOW_DEMO_DATA) {
      const bounds = L.latLngBounds(demoMarkers.map((marker) => marker.position));
      map.fitBounds(bounds.pad(0.3));
    }

    return () => {
      map.remove();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = instanceRef.current;
    if (!map) return;

    const overlay = L.layerGroup().addTo(map);

    const points = resolvedPoints;

    if (points.length === 0) {
      overlay.addLayer(
        L.circleMarker(defaultCenter, {
          radius: 8,
          color: "#64748B",
          weight: 3,
          fillColor: "#94A3B8",
          fillOpacity: 0.35
        }).bindPopup(resolving ? "Resolving journey locations..." : "No live journey yet. Simulate a product route to see checkpoints on the map.")
      );
      map.setView(defaultCenter, 3);
      return () => {
        overlay.remove();
      };
    }

    const latLngs = points.map((point) => point.position);
    L.polyline(latLngs, {
      color: "#0f172a",
      weight: 3,
      dashArray: journey.checkpoints.length ? undefined : "8 8",
      opacity: 0.85
    }).addTo(overlay);

    points.forEach((point, index) => {
      const [lat, lng] = point.position;
      const checkpointType = point.checkpointType;
      const markerKind = point.kind ?? checkpointType;
      const label =
        checkpointType === "delivered"
          ? "Destination reached successfully"
          : checkpointType === "dispatched"
            ? "Dispatched"
            : checkpointType === "in-transit"
              ? `In transit ${index}`
              : "Checkpoint";

      L.circleMarker([lat, lng], {
        radius: checkpointType === "delivered" ? 9 : 8,
        color: checkpointColor(checkpointType),
        weight: 3,
        fillColor: checkpointColor(checkpointType),
        fillOpacity: 0.4
      })
        .addTo(overlay)
        .bindPopup(`<strong>${journey.productName ?? journey.productId ?? "Product journey"}</strong><br/>${label}<br/>${point.location ?? "Live checkpoint"}`);

      if (markerKind === "origin" || markerKind === "destination") {
        L.marker([lat, lng], {
          icon: buildMarkerIcon(markerKind, markerKind === "origin" ? "#2563EB" : "#16A34A")
        })
          .addTo(overlay)
          .bindTooltip(markerKind === "origin" ? "Origin" : "Destination", {
            permanent: true,
            direction: "top",
            offset: [0, -10]
          });
      }
    });

    const bounds = L.latLngBounds(latLngs);
    map.fitBounds(bounds.pad(0.3));

    return () => {
      overlay.remove();
    };
  }, [resolvedPoints, resolving]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-950 px-4 py-3 text-white dark:border-slate-800">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/55">Live journey</p>
          <p className="text-sm font-semibold">{journey.productName ?? journey.productId ?? "Waiting for simulation"}</p>
        </div>
        <div className="text-right text-xs text-white/70">
          <p>{displayPointCount} point{displayPointCount === 1 ? "" : "s"}</p>
          <p>{displayStatus}</p>
        </div>
      </div>
      {resolving ? <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">Resolving typed locations on the map...</div> : null}
      <div ref={mapRef} className="h-[360px]" />
    </div>
  );
}
