import { Router } from "express";
import { createProductHandler, getProductJourneyHandler, listProductsHandler } from "../controllers/productController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize, requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

// Only members with specific business roles can register products. super_admin is excluded from creation.
const canCreateProduct = authorize(["org_admin", "business_starter", "company_rep", "producer", "distributor", "retailer"]);

router.get("/", authenticate, requireApprovedBusinessAccess(), listProductsHandler);
router.post("/", authenticate, requireApprovedBusinessAccess(), canCreateProduct, createProductHandler);
router.get("/:productId/journey", authenticate, requireApprovedBusinessAccess(), getProductJourneyHandler);

export default router;
