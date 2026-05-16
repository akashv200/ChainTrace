import { Router } from "express";
import { createCheckpointHandler, listCheckpointsHandler } from "../controllers/checkpointController.js";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

router.get("/", authenticate, requireApprovedBusinessAccess(), listCheckpointsHandler);
router.post("/", authenticate, requireApprovedBusinessAccess(), createCheckpointHandler);

export default router;
