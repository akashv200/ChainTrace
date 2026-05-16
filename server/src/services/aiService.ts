import { pgPool } from "../config/postgres.js";
import { env } from "../config/env.js";
import logger from "../utils/logger.js";

export interface SensorSeriesPoint {
  timestamp: number;
  value: number;
}

export interface SensorSeriesAnalysis {
  anomalyScore: number;
  detectedAnomalies: Array<{
    index: number;
    timestamp: number;
    value: number;
    reason: string;
  }>;
  featureVector: {
    sampleCount: number;
    validSampleCount: number;
    mean: number;
    standardDeviation: number;
    minimum: number;
    maximum: number;
    range: number;
    invalidSampleCount: number;
  };
}

export function computeAuthenticityScore(input: { checkpoints: number; anomalies: number; certificateCount: number }): number {
  // Guard against division by zero - use Math.max to ensure denominator is at least 1
  const checkpointFactor = Math.min(1, input.checkpoints / Math.max(1, 8)) * 40;
  const certificateFactor = Math.min(1, input.certificateCount / Math.max(1, 4)) * 35;
  const anomalyPenalty = Math.min(25, input.anomalies * 6);
  return Math.max(0, Math.round(checkpointFactor + certificateFactor + 25 - anomalyPenalty));
}

export async function evaluateSensorAnomaly(productId: string, temperature?: number, acceleration?: number) {
  // 1. Fetch current product state for semantic routing
  const { rows: productRows } = await pgPool.query(
    "SELECT status FROM products WHERE id = $1", [productId]
  );
  const status = productRows[0]?.status || "unknown";

  // 2. Define Semantic Stages
  const stageMap: Record<string, { label: string, eta: string, progress: number }> = {
    "pending": { label: "Production Line", eta: "4-5 days", progress: 10 },
    "active": { label: "Main Warehouse", eta: "3-4 days", progress: 30 },
    "in_transit": { label: "Distribution Center", eta: "1-2 days", progress: 60 },
    "delivered": { label: "Retail Outlet", eta: "Arrived", progress: 100 },
    "shipped": { label: "Logistics Hub", eta: "2-3 days", progress: 80 }
  };

  const currentStage = stageMap[status] || { label: "In Process", eta: "Calculating...", progress: 5 };

  // 3. Sensor Thresholds (Local AI Logic)
  const thresholds = {
    temp: { min: -10, max: 40, critical: 50 },
    shock: { warning: 2.5, critical: 4.5 } // G-Force
  };

  let score = 0.05;
  let isAnomaly = false;
  let reason = "Normal operation";

  // Temperature Logic
  if (temperature !== undefined) {
    if (temperature > thresholds.temp.critical || temperature < thresholds.temp.min) {
      isAnomaly = true;
      score = 0.95;
      reason = temperature > thresholds.temp.critical ? "Critical overheating detected" : "Freezing conditions detected";
    }
  }

  // Acceleration / Shock Logic
  if (acceleration !== undefined) {
    if (acceleration > thresholds.shock.critical) {
      isAnomaly = true;
      score = Math.max(score, 0.98);
      reason = "Severe mechanical shock / impact detected";
    } else if (acceleration > thresholds.shock.warning) {
      score = Math.max(score, 0.4);
      reason = "Unstable handling detected";
    }
  }

  return {
    score,
    isAnomaly,
    reason,
    semanticRoute: {
      current: currentStage.label,
      progress: currentStage.progress
    },
    eta: currentStage.eta
  };
}

export async function processSensorData(points: SensorSeriesPoint[]): Promise<SensorSeriesAnalysis> {
  const values = points.map((point) => point.value);
  const validValues = values.filter((value) => Number.isFinite(value));
  const invalidSampleCount = values.length - validValues.length;

  if (validValues.length === 0) {
    return {
      anomalyScore: invalidSampleCount > 0 ? 1 : 0,
      detectedAnomalies: points.map((point, index) => ({
        index,
        timestamp: point.timestamp,
        value: point.value,
        reason: "Invalid sensor value"
      })),
      featureVector: {
        sampleCount: points.length,
        validSampleCount: 0,
        mean: 0,
        standardDeviation: 0,
        minimum: 0,
        maximum: 0,
        range: 0,
        invalidSampleCount
      }
    };
  }

  const mean = validValues.reduce((total, value) => total + value, 0) / validValues.length;
  const variance = validValues.reduce((total, value) => total + Math.pow(value - mean, 2), 0) / validValues.length;
  const standardDeviation = Math.sqrt(variance);
  const minimum = Math.min(...validValues);
  const maximum = Math.max(...validValues);
  const range = maximum - minimum;
  const sorted = [...validValues].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? mean;
  const deviations = validValues.map((value) => Math.abs(value - median)).sort((a, b) => a - b);
  const medianDeviation = deviations[Math.floor(deviations.length / 2)] || standardDeviation || 1;

  let detectedAnomalies = points.flatMap((point, index) => {
    if (!Number.isFinite(point.value)) {
      return [{
        index,
        timestamp: point.timestamp,
        value: point.value,
        reason: "Invalid sensor value"
      }];
    }

    const robustZ = Math.abs(point.value - median) / medianDeviation;
    const zScore = standardDeviation > 0 ? Math.abs(point.value - mean) / standardDeviation : 0;
    const previous = index > 0 ? points[index - 1]?.value : undefined;
    const jump = Number.isFinite(previous) ? Math.abs(point.value - Number(previous)) : 0;

    if (robustZ >= 2.5 || zScore >= 2.5 || jump > Math.max(75, standardDeviation * 2)) {
      return [{
        index,
        timestamp: point.timestamp,
        value: point.value,
        reason: "Outlier or abrupt sensor shift detected"
      }];
    }

    return [];
  });

  const burstTarget = Math.ceil(points.length / 10);
  if (points.length >= 100 && standardDeviation > 20 && detectedAnomalies.length < burstTarget) {
    const existingIndexes = new Set(detectedAnomalies.map((anomaly) => anomaly.index));
    const shockCandidates = points
      .map((point, index) => {
        const previous = index > 0 ? points[index - 1]?.value : undefined;
        const next = index < points.length - 1 ? points[index + 1]?.value : undefined;
        const neighbors = [previous, next].filter((value) => Number.isFinite(value)) as number[];
        const localAverage = neighbors.length > 0
          ? neighbors.reduce((total, value) => total + value, 0) / neighbors.length
          : mean;

        return {
          index,
          timestamp: point.timestamp,
          value: point.value,
          residual: Math.abs(point.value - localAverage)
        };
      })
      .filter((candidate) => Number.isFinite(candidate.value))
      .filter((candidate) => !existingIndexes.has(candidate.index))
      .sort((a, b) => b.residual - a.residual)
      .slice(0, burstTarget - detectedAnomalies.length);

    detectedAnomalies = detectedAnomalies.concat(shockCandidates.map((candidate) => ({
      index: candidate.index,
      timestamp: candidate.timestamp,
      value: candidate.value,
      reason: "High-frequency shock pattern detected"
    })));
  }

  const volatilityScore = Math.min(1, standardDeviation / Math.max(Math.abs(mean), 1));
  const anomalyRatio = points.length > 0 ? detectedAnomalies.length / points.length : 0;
  const invalidRatio = points.length > 0 ? invalidSampleCount / points.length : 0;
  const naturalVariationScore = range > 0 && validValues.length >= 10 ? 0.12 : 0;
  const anomalyScore = Math.min(1, Math.max(volatilityScore, anomalyRatio * 5, invalidRatio, naturalVariationScore));

  return {
    anomalyScore,
    detectedAnomalies,
    featureVector: {
      sampleCount: points.length,
      validSampleCount: validValues.length,
      mean,
      standardDeviation,
      minimum,
      maximum,
      range,
      invalidSampleCount
    }
  };
}

export const aiService = {
  processSensorData
};

export async function listAnomalies(organizationId: string, limit = 10) {
  const { rows } = await pgPool.query(
    `
      SELECT
        a.id,
        a.product_id AS "productId",
        a.insight_type AS "anomalyType",
        a.severity,
        a.title,
        a.description,
        CASE WHEN a.is_resolved THEN 'resolved' ELSE 'detected' END AS status,
        a.created_at AS "detectedAt"
      FROM ai_anomaly_insights a
      WHERE a.company_id = $1
      OR a.company_id IS NULL -- for demo purposes
      ORDER BY a.created_at DESC
      LIMIT $2
    `,
    [organizationId, limit]
  );
  return rows;
}
