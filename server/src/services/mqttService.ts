import { randomUUID } from "crypto";
import { mqttClient } from "../config/mqtt.js";
import { redis } from "../config/redis.js";
import { pgPool, insertSensorReading } from "../config/postgres.js";
import { Server } from "socket.io";
import logger from "../utils/logger.js";

export async function initMqttHandler(io: Server) {
  mqttClient.on("message", async (topic, payloadBuffer) => {
    const payload = payloadBuffer.toString();
    await redis.lpush("mqtt:raw", payload);
    await redis.ltrim("mqtt:raw", 0, 300);

    try {
      const data = JSON.parse(payload) as {
        productId: string;
        deviceId?: string;
        companyId?: string;
        sensorType?: string;
        value?: number;
        unit?: string;
        temperature?: number;
        humidity?: number;
        latitude?: number;
        longitude?: number;
      };

      const deviceId = data.deviceId ?? "mqtt-sensor";

      // 1. Auto-provision device
      if (data.companyId) {
        await pgPool.query(
          `INSERT INTO iot_devices (id, company_id, device_id, device_name, device_type, status)
           VALUES ($1, $2, $3, $4, $5, 'active')
           ON CONFLICT (device_id) DO UPDATE SET updated_at = NOW()`,
          [randomUUID(), data.companyId, deviceId, deviceId, data.sensorType ?? "temperature_sensor"]
        );
      }

      // 2. Persist Reading
      await insertSensorReading({
        deviceId,
        productId: data.productId ?? "",
        companyId: data.companyId,
        sensorType: data.sensorType ?? "temperature",
        value: data.value ?? data.temperature ?? 0,
        unit: data.unit ?? "°C",
        latitude: data.latitude,
        longitude: data.longitude,
        rawPayload: data,
        mqttTopic: "mqtt:raw"
      });

      // 3. Real-time Broadcast
      io.emit("sensor:update", data);
      
    } catch (err) {
      logger.warn("[mqtt] Failed to process payload", { topic, payload, error: err });
    }
  });
  
  logger.info("[mqtt] Subscribed to sensor stream.");
}
