import { pgPool } from "../config/postgres.js";
import { evaluateSensorAnomaly } from "../services/aiService.js";
import { Request, Response } from "express";

export async function getProductHealthReport(req: Request, res: Response) {
  const { productId } = req.params;

  try {
    // 1. Get latest readings
    const { rows: readings } = await pgPool.query(
      `SELECT value, raw_payload->'acceleration' as acc, created_at 
       FROM sensor_readings 
       WHERE product_id = $1 
       ORDER BY created_at DESC LIMIT 50`,
      [productId]
    );

    // 2. Get latest AI evaluation (Local simulation)
    const latestTemp = readings[0]?.value || 22;
    const latestAcc = readings[0]?.acc || 1.0;
    const aiReport = await evaluateSensorAnomaly(productId, latestTemp, latestAcc);

    // 3. Calculate health score based on anomaly history
    const anomalyCount = readings.filter(r => r.raw_payload?.aiResult?.isAnomaly).length;
    const healthScore = Math.max(0, 100 - (anomalyCount * 15));

    res.json({
      productId,
      healthScore,
      status: healthScore > 80 ? "Premium" : healthScore > 50 ? "Stable" : "Compromised",
      semanticRoute: aiReport.semanticRoute,
      eta: aiReport.eta,
      telemetry: {
        lastTemperature: latestTemp,
        lastAcceleration: latestAcc,
        dataPoints: readings.length
      },
      insights: [
        { title: "Storage Integrity", value: `${healthScore}%`, status: healthScore > 70 ? "success" : "warning" },
        { title: "Transport Stability", value: latestAcc < 2 ? "High" : "Moderate", status: latestAcc < 2 ? "success" : "warning" },
        { title: "Current Stage", value: aiReport.semanticRoute?.current, status: "info" }
      ]
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to generate AI report" });
  }
}
