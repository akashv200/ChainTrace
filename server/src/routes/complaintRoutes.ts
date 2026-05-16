import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";
import { createComplaintHandler, listComplaintsHandler } from "../controllers/complaintController.js";

const router = Router();

router.post("/", createComplaintHandler);
router.get("/", authenticate, requireApprovedBusinessAccess(), listComplaintsHandler);

export default router;
