import { randomUUID } from "crypto";
import { pgPool, insertSensorReading } from "../config/postgres.js";
import { createCheckpoint } from "./checkpointService.js";
import { evaluateSensorAnomaly } from "./aiService.js";
import { Server } from "socket.io";
import logger from "../utils/logger.js";
import { env } from "../config/env.js";

class LocalAutomationService {
  private io: Server | null = null;
  private interval: NodeJS.Timeout | null = null;

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public init(io: Server) {
    this.io = io;
    if (env.USE_LOCAL_AUTOMATION) {
      logger.info("[automation] Initializing local IoT loop & AI engine...");
      this.startLoop();
    }
  }

  private startLoop() {
    // Run every 10 seconds to simulate real-time data
    this.interval = setInterval(() => this.processCycle(), 10000);
  }

  private async processCycle() {
    try {
      // 1. Get active products to simulate tracking for
      const { rows: products } = await pgPool.query(
        "SELECT product_id, company_id FROM products WHERE status = 'active' LIMIT 10"
      );

      for (const product of products) {
        await this.simulateReading(product.product_id, product.company_id);
      }
    } catch (error) {
      logger.error("[automation] Cycle failed", error);
    }
  }

  private emitCheckpoint(checkpoint: {
    id: string;
    productId: string;
    checkpointType: string;
    location: string;
    createdAt: Date;
    temperature?: number | null;
    humidity?: number | null;
    notes?: string | null;
    blockchainTxHash?: string | null;
  }) {
    this.io?.emit("checkpoint:created", {
      id: checkpoint.id,
      productId: checkpoint.productId,
      checkpointType: checkpoint.checkpointType,
      location: checkpoint.location,
      timestamp: checkpoint.createdAt.toISOString(),
      temperature: checkpoint.temperature ?? undefined,
      humidity: checkpoint.humidity ?? undefined,
      note: checkpoint.notes ?? undefined,
      txHash: checkpoint.blockchainTxHash ?? undefined
    });
  }

  private async simulateReading(productId: string, companyId: string) {
    // Generate realistic fluctuating data
    const temperature = 18 + Math.random() * 10;
    const acceleration = 0.8 + Math.random() * 0.4; // Base gravity + slight vibration
    const humidity = 45 + Math.random() * 10;
    const deviceId = `sim-${productId.slice(0, 8)}`;

    // 2. Evaluate with LOCAL AI
    const aiResult = await evaluateSensorAnomaly(productId, temperature, acceleration);

    // 3. Persist to Postgres (Skipping Redis/MQTT)
    await insertSensorReading({
      deviceId,
      productId,
      companyId,
      sensorType: "custom",
      value: temperature,
      unit: "°C",
      rawPayload: { 
        temperature, 
        humidity, 
        acceleration,
        gForce: acceleration,
        aiResult 
      },
      mqttTopic: "local:simulated"
    });

    // 4. Handle Anomaly Logic (Shock or Temp)
    if (aiResult.isAnomaly) {
      await pgPool.query(
        `INSERT INTO ai_anomaly_insights 
         (id, product_id, company_id, insight_type, severity, title, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          randomUUID(),
          productId,
          companyId,
          aiResult.reason.includes("shock") ? "mechanical_shock" : "temperature_excursion",
          "critical",
          aiResult.reason.includes("shock") ? "High Impact Detected" : "Temperature Breach",
          aiResult.reason
        ]
      );
    }

    // 5. Broadcast to Frontend with Semantic Route Info
    if (this.io) {
      this.io.emit("sensor:update", {
        productId,
        temperature,
        acceleration,
        isAnomaly: aiResult.isAnomaly,
        reason: aiResult.reason,
        currentStage: aiResult.semanticRoute?.current,
        eta: aiResult.eta
      });
    }
  }

  public async simulateProductJourney(input: {
    productId: string;
    addedBy: string;
    originLocation?: string;
    transitLocations?: string[];
    destinationLocation: string;
    stepDelayMs?: number;
  }) {
    const { rows: productRows } = await pgPool.query(
      "SELECT product_id, origin_location FROM products WHERE product_id = $1",
      [input.productId]
    );

    const product = productRows[0];
    if (!product) {
      throw new Error("Product not found");
    }

    const originLocation = input.originLocation?.trim() || product.origin_location?.trim();
    if (!originLocation) {
      throw new Error("Origin location is required");
    }

    const transitLocations = (input.transitLocations ?? []).map((location) => location.trim()).filter(Boolean);
    const delayMs = Math.max(input.stepDelayMs ?? 5000, 1000);
    const steps = [
      {
        checkpointType: "dispatched" as const,
        location: originLocation,
        notes: `Dispatched from ${originLocation}`
      },
      ...transitLocations.map((location, index) => ({
        checkpointType: "in-transit" as const,
        location,
        notes: `Reached transit stop ${index + 1}: ${location}`
      })),
      {
        checkpointType: "delivered" as const,
        location: input.destinationLocation.trim(),
        notes: "Destination reached successfully"
      }
    ];

    if (!steps[steps.length - 1].location) {
      throw new Error("Destination location is required");
    }

    void (async () => {
      try {
        for (const [index, step] of steps.entries()) {
          if (index > 0) {
            await this.sleep(delayMs);
          }

          const checkpoint = await createCheckpoint({
            productId: input.productId,
            checkpointType: step.checkpointType,
            location: step.location,
            notes: step.notes,
            addedBy: input.addedBy
          });

          this.emitCheckpoint(checkpoint);
        }
      } catch (error) {
        logger.error("[automation] Journey simulation failed", error);
      }
    })();

    return {
      success: true,
      productId: input.productId,
      steps: steps.map((step) => ({
        checkpointType: step.checkpointType,
        location: step.location,
        notes: step.notes
      })),
      stepDelayMs: delayMs,
      completedAt: new Date().toISOString()
    };
  }

  public async triggerManualSimulation() {
    logger.info("[automation] Manual simulation triggered.");
    await this.processCycle();
    return { success: true, timestamp: new Date() };
  }

  public stop() {
    if (this.interval) {
      clearInterval(this.interval);
    }
  }
}

export const localAutomation = new LocalAutomationService();
