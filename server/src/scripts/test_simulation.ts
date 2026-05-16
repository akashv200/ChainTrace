import { localAutomation } from "../services/localAutomationService.js";
import logger from "../utils/logger.js";
import { pgPool } from "../config/postgres.js";

async function test() {
  console.log("--- STARTING DIAGNOSTIC SIMULATION ---");
  try {
    // 1. Manually trigger
    const result = await localAutomation.triggerManualSimulation();
    console.log("Simulation Result:", result);

    // 2. Check for newly generated readings
    const { rows: readings } = await pgPool.query(
      "SELECT id, sensor_type, value, recorded_at FROM sensor_readings ORDER BY recorded_at DESC LIMIT 5"
    );
    console.log("Recent Readings:", readings);

    // 3. Check for anomalies
    const { rows: anomalies } = await pgPool.query(
      "SELECT title, description FROM ai_anomaly_insights ORDER BY created_at DESC LIMIT 1"
    );
    console.log("Latest AI Insight:", anomalies[0] || "None");

    console.log("--- DIAGNOSTIC COMPLETE ---");
    process.exit(0);
  } catch (error) {
    console.error("Test failed", error);
    process.exit(1);
  }
}

test();
