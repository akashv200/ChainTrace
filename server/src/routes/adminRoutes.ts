import { Router } from "express";
import { 
  listAllTransactionsHandler, 
  getBillingAnalyticsHandler,
  listAccessRequestsHandler,
  approveAccessRequestHandler,
  deliverBillingHandler,
  listOrganizationsHandler,
  updateOrganizationStatusHandler
} from "../controllers/adminController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/rbac.js";

const router = Router();

// Global super_admin guards
router.use(authenticate);
router.use(authorize(["super_admin"]));

router.get("/transactions", listAllTransactionsHandler);
router.get("/analytics/billing", getBillingAnalyticsHandler);
router.post("/analytics/billing/:id/deliver", deliverBillingHandler);
router.get("/access-requests", listAccessRequestsHandler);
router.post("/access-requests/:id/approve", approveAccessRequestHandler);
router.get("/organizations", listOrganizationsHandler);
router.put("/organizations/:id/status", updateOrganizationStatusHandler);

export default router;
