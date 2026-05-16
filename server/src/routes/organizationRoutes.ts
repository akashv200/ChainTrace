import { Router } from "express";
import { 
  getMyOrganizationHandler, 
  updateMyOrganizationHandler,
  requestModuleAccessHandler,
  getModuleAccessStatusHandler
} from "../controllers/organizationController.js";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

router.get("/me", authenticate, getMyOrganizationHandler);
router.put("/me", authenticate, requireApprovedBusinessAccess(), updateMyOrganizationHandler);
router.post("/access-request", authenticate, requestModuleAccessHandler);
router.get("/access-status/:moduleKey", authenticate, getModuleAccessStatusHandler);

export default router;
