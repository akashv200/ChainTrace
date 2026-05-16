import { Router } from "express";
import { 
  listCompaniesHandler, 
  getCompanyDetailsHandler, 
  createB2BNegotiationHandler, 
  listMyB2BRequestsHandler, 
  updateB2BNegotiationHandler 
} from "../controllers/b2bController.js";
import {
  getActiveCompanies,
  listSupplyChainNetworks,
  createSupplyChainNetwork,
  addSupplyChainPartner,
  approveNetworkHandler,
  deployNetworkHandler
} from "../controllers/b2bDirectoryController.js";
import { authenticate } from "../middleware/auth.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

// --- B2B Directory & Companies ---
router.get("/companies", listCompaniesHandler);
router.get("/companies/:id", getCompanyDetailsHandler);
router.get("/directory", authenticate, getActiveCompanies);

// --- Supply Chain Networks (Ecosystem Architect) ---
// These require an approved business account
router.use("/networks", authenticate, requireApprovedBusinessAccess());

router.get("/networks", listSupplyChainNetworks);
router.post("/networks", createSupplyChainNetwork);
router.post("/networks/:id/partners", addSupplyChainPartner);
router.post("/networks/:id/approve", approveNetworkHandler);
router.post("/networks/:id/forge", deployNetworkHandler);

// --- B2B Negotiations ---
router.use("/negotiations", authenticate, requireApprovedBusinessAccess());
router.post("/negotiations", createB2BNegotiationHandler);
router.get("/my-requests", authenticate, requireApprovedBusinessAccess(), listMyB2BRequestsHandler);
router.put("/negotiations/:id", updateB2BNegotiationHandler);

export default router;
