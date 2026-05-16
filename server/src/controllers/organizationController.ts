import { randomUUID } from "crypto";
import { pgPool } from "../config/postgres.js";
import type { Request, Response } from "express";
import { z } from "zod";
import type { AuthPayload } from "../middleware/auth.js";
import { getCompanyById, upsertCompany, getDomainSpecificData } from "../services/organizationService.js";

const companySchema = z.object({
  id: z.string().optional(),
  companyCode: z.string().min(2),
  domain: z.enum(["agriculture", "pharmaceutical", "food", "ecommerce", "warehouse"]),
  companyName: z.string().min(2),
  legalName: z.string().optional(),
  registrationNumber: z.string().optional(),
  taxId: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  contactPhone: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
  country: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  addressLine1: z.string().optional(),
  postalCode: z.string().optional(),
  status: z.string().optional(),
  logoUrl: z.string().optional(),
  photoUrls: z.array(z.string()).optional(),
  metadata: z.record(z.unknown()).optional()
});

export async function getMyOrganizationHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user || !user.orgId) return res.status(200).json(null);

  const company = await getCompanyById(user.orgId);
  if (!company) return res.status(200).json(null);

  const domainData = await getDomainSpecificData(company.id, company.domain);

  return res.status(200).json({
    ...company,
    domainSpecific: domainData
  });
}

export async function updateMyOrganizationHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user || !user.orgId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = companySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const company = await upsertCompany({
    ...parsed.data,
    id: user.orgId,
    status: parsed.data.status ?? "active",
    logoUrl: parsed.data.logoUrl,
    photoUrls: parsed.data.photoUrls
  } as any);

  return res.status(200).json({
    ...company,
    legalName: parsed.data.legalName,
    website: parsed.data.website
  });
}

export async function requestModuleAccessHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user || !user.orgId) return res.status(401).json({ error: "Unauthorized" });

  const { moduleKey, justification } = req.body;
  if (!moduleKey) return res.status(400).json({ error: "moduleKey is required" });

  try {
    const id = randomUUID();
    await pgPool.query(
      `INSERT INTO access_requests (id, organization_id, requested_by, module_key, justification, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       ON CONFLICT (id) DO NOTHING`,
      [id, user.orgId, user.sub, moduleKey, justification]
    );

    return res.status(200).json({ message: "Access request submitted successfully", requestId: id });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getModuleAccessStatusHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user || !user.orgId) return res.status(401).json({ error: "Unauthorized" });

  const { moduleKey } = req.params;

  try {
    const { rows } = await pgPool.query(
      `SELECT status, reviewed_at, admin_notes
       FROM access_requests
       WHERE organization_id = $1 AND module_key = $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [user.orgId, moduleKey]
    );

    return res.status(200).json(rows[0] || { status: "none" });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
