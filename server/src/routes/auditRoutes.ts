import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { listAuditLogsHandler } from "../controllers/auditController.js";

const router = Router();

router.get("/logs", authenticate, listAuditLogsHandler);

export default router;
