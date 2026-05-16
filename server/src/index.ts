import http from "http";
import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { ensurePostgresSchema } from "./config/postgres.js";
import { startAutomationEngine } from "./services/automationService.js";
import { initMqttHandler } from "./services/mqttService.js";
import { localAutomation } from "./services/localAutomationService.js";
import { startBlockchainListener } from "./services/blockchainListener.js";
import { createSocketServer } from "./socket/realtime.js";
import { runMigrations } from "./db/migrate.js";
import { blockchainEngine } from "./blockchain/blockchainEngine.js";
import logger from "./utils/logger.js";

async function bootstrap() {
  try {
    logger.info("Initializing ChainTrace Platform...");

    // 1. Core Persistence & Schema
    await ensurePostgresSchema();
    await runMigrations();
    logger.info("[db] PostgreSQL schema and migrations verified.");

    // 2. Blockchain Infrastructure
    await blockchainEngine.start();
    await startBlockchainListener();
    logger.info("[blockchain] Engine and listeners active.");

    // 3. Application Orchestration
    const app = await buildApp();
    const server = http.createServer(app);
    const io = createSocketServer(server);
    app.set("io", io);

    // 4. Background Services & IoT
    startAutomationEngine();
    
    if (env.USE_LOCAL_AUTOMATION) {
      localAutomation.init(io);
    } else {
      await initMqttHandler(io).catch(err => logger.warn("[mqtt] Handler failed to start", err));
    }
    
    logger.info("[services] Background engines and IoT handlers initialized.");

    // 5. Start Server
    server.listen(env.PORT, () => {
      logger.info(`[server] Core Brain API running on http://localhost:${env.PORT}`);
    });

  } catch (error) {
    logger.error("[bootstrap] Failed to initialize system", { error });
    process.exit(1);
  }
}

bootstrap();
