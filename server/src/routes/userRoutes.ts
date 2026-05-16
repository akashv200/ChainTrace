import { Router } from "express";
import {
  getMeHandler,
  updateMeHandler,
  adminListUsersHandler,
  adminCreateUserHandler,
  adminUpdateUserRoleHandler,
  adminDeleteUserHandler,
  listOrganizationTeamHandler,
  inviteOrganizationTeamMemberHandler
} from "../controllers/userController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/rbac.js";
import { requireApprovedBusinessAccess } from "../middleware/rbac.js";

const router = Router();

const adminOnly = [authenticate, authorize(["super_admin"])];
const businessTeamAccess = [authenticate, requireApprovedBusinessAccess(), authorize(["org_admin", "business_starter", "company_rep"])];

router.get("/me", authenticate, getMeHandler);
router.put("/me", authenticate, updateMeHandler);

// Admin user management
router.get("/admin/all", ...adminOnly, adminListUsersHandler);
router.post("/admin", ...adminOnly, adminCreateUserHandler);
router.put("/admin/:id", ...adminOnly, adminUpdateUserRoleHandler);
router.delete("/admin/:id", ...adminOnly, adminDeleteUserHandler);

router.get("/team", ...businessTeamAccess, listOrganizationTeamHandler);
router.post("/team", ...businessTeamAccess, inviteOrganizationTeamMemberHandler);

export default router;
