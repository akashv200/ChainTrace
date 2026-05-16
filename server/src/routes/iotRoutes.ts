import { Router } from "express";
import { z } from "zod";
import { listIoTDevicesHandler, registerDeviceHandler, ingestReadingHandler } from "../controllers/iotController.js";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

import { localAutomation } from "../services/localAutomationService.js";

const router = Router();

const journeySimulationSchema = z.object({
  productId: z.string().min(2),
  originLocation: z.string().min(2).optional(),
  transitLocations: z.array(z.string().min(2)).optional(),
  destinationLocation: z.string().min(2),
  stepDelayMs: z.coerce.number().int().positive().optional()
});

router.get("/", authenticate, requireApprovedBusinessAccess(), listIoTDevicesHandler);
router.post("/", authenticate, requireApprovedBusinessAccess(), registerDeviceHandler);
router.post("/reading", ingestReadingHandler);
router.post("/simulate", authenticate, requireApprovedBusinessAccess(), async (req, res) => {
  const result = await localAutomation.triggerManualSimulation();
  res.status(200).json(result);
});
router.post("/simulate-journey", authenticate, requireApprovedBusinessAccess(), async (req, res) => {
  const user = req.user as { sub?: string } | undefined;
  if (!user?.sub) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const parsed = journeySimulationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", issues: parsed.error.flatten() });
  }

  const result = await localAutomation.simulateProductJourney({
    ...parsed.data,
    addedBy: user.sub
  });

  return res.status(202).json(result);
});

export default router;
