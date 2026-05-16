import type { Request, Response } from "express";
import type { AuthPayload } from "../middleware/auth.js";
import { listAuditLogs } from "../services/auditService.js";

const AUDIT_ROLES = new Set([
  "super_admin",
  "org_admin",
  "business_starter",
  "company_rep",
  "producer",
  "distributor",
  "retailer",
  "consumer"
]);

export async function listAuditLogsHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  if (!AUDIT_ROLES.has(user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : 50;
  const resourceId = typeof req.query.resourceId === "string" && req.query.resourceId.trim() ? req.query.resourceId.trim() : undefined;
  const companyId = user.role === "super_admin" || !user.orgId ? undefined : user.orgId;
  const actorId = user.role === "super_admin" || user.orgId ? undefined : user.sub;

  try {
    const logs = await listAuditLogs({ resourceId, companyId, actorId, limit });
    return res.status(200).json(logs);
  } catch (error) {
    console.error("Failed to list audit logs:", error);
    return res.status(500).json({ error: "Failed to load audit trail" });
  }
}
