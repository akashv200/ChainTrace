import { Router } from "express";
import { listAnomaliesHandler } from "../controllers/aiController.js";
import { getProductHealthReport } from "../controllers/aiInsightsController.js";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

router.get("/insights", authenticate, requireApprovedBusinessAccess(), listAnomaliesHandler);
router.get("/health-report/:productId", getProductHealthReport); // Public for consumers

export default router;
