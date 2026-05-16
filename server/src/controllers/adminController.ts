import type { Request, Response } from "express";
import { pgPool } from "../config/postgres.js";
import { createNotification } from "../services/notificationService.js";
import { createAuditLog } from "../services/auditService.js";

/**
 * List all blockchain transactions (checkpoints and product creations)
 */
export async function listAllTransactionsHandler(req: Request, res: Response) {
  try {
    const { rows } = await pgPool.query(`
      (
        SELECT 
          'product_creation' as type,
          p.product_id as "entityId",
          p.product_name as "description",
          p.blockchain_tx_hash as "txHash",
          c.company_name as "organization",
          p.created_at as "timestamp"
        FROM products p
        JOIN companies c ON p.company_id = c.id
        WHERE p.blockchain_tx_hash IS NOT NULL
      )
      UNION ALL
      (
        SELECT 
          'checkpoint_recorded' as type,
          cp.id as "entityId",
          cp.checkpoint_type as "description",
          cp.blockchain_tx_hash as "txHash",
          c.company_name as "organization",
          cp.created_at as "timestamp"
        FROM checkpoints cp
        JOIN companies c ON cp.company_id = c.id
        WHERE cp.blockchain_tx_hash IS NOT NULL
      )
      ORDER BY timestamp DESC
      LIMIT 100
    `);

    return res.status(200).json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Get usage analytics and billing estimates
 */
export async function getBillingAnalyticsHandler(req: Request, res: Response) {
  try {
    // Logic: 
    // Starter organizations (metadata->'plan' = 'starter' OR containing 'business_starter' users)
    // Warehouse organizations (domain = 'warehouse')
    
    const { rows } = await pgPool.query(`
      WITH org_metrics AS (
        SELECT 
          c.id,
          c.company_name,
          c.domain,
          COUNT(DISTINCT p.id) as product_count,
          (SELECT COUNT(*) FROM checkpoints cp WHERE cp.company_id = c.id AND cp.blockchain_tx_hash IS NOT NULL) as checkpoint_count,
          (SELECT COALESCE(SUM(quantity), 0) FROM products p2 WHERE p2.company_id = c.id) as total_stock_volume,
          EXISTS(SELECT 1 FROM users u WHERE u.organization_id = c.id AND u.role = 'business_starter') as is_starter_tier
        FROM companies c
        LEFT JOIN products p ON p.company_id = c.id AND p.blockchain_tx_hash IS NOT NULL
        GROUP BY c.id, c.company_name, c.domain
      )
      SELECT 
        id,
        company_name as "organizationName",
        domain,
        product_count as "batchRegistrations",
        checkpoint_count as "movementUpdates",
        total_stock_volume as "currentStockVolume",
        CASE 
          WHEN domain = 'warehouse' THEN 
            (product_count * 0.75) + (checkpoint_count * 0.25) + (total_stock_volume * 0.02)
          WHEN is_starter_tier THEN 
            (product_count * 0.50) + (checkpoint_count * 0.15)
          ELSE 
            (product_count * 0.25) + (checkpoint_count * 0.10)
        END as "estimatedCharge",
        'USD' as currency
      FROM org_metrics
      WHERE product_count + checkpoint_count > 0
      ORDER BY "estimatedCharge" DESC
    `);

    return res.status(200).json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * List all pending module access requests
 */
export async function listAccessRequestsHandler(req: Request, res: Response) {
  try {
    const { rows } = await pgPool.query(`
      SELECT 
        ar.id,
        ar.module_key as "moduleKey",
        ar.status,
        ar.justification,
        ar.created_at as "createdAt",
        c.company_name as "organizationName",
        u.name as "requestedBy"
      FROM access_requests ar
      JOIN companies c ON ar.organization_id = c.id
      JOIN users u ON ar.requested_by = u.id
      WHERE ar.status = 'pending'
      ORDER BY ar.created_at ASC
    `);

    return res.status(200).json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Approve or reject an access request
 */
export async function approveAccessRequestHandler(req: Request, res: Response) {
  const { id } = req.params;
  const { status, notes } = req.body;
  const adminId = (req as any).user.sub;

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  try {
    await pgPool.query(
      `UPDATE access_requests 
       SET status = $1, admin_notes = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4`,
      [status, notes, adminId, id]
    );

    return res.status(200).json({ message: `Request ${status} successfully` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Deliver billing invoice to organization
 */
export async function deliverBillingHandler(req: Request, res: Response) {
  const { id } = req.params; // companyId
  const { amount, details } = req.body;

  try {
    await createNotification({
      companyId: id,
      channel: "in_app",
      eventType: "billing_invoice",
      title: "Monthly Usage Invoice",
      message: `Your monthly usage invoice for $${amount.toFixed(2)} has been generated.`,
      severity: "info",
      payload: { amount, details }
    });

    return res.status(200).json({ message: "Billing delivered successfully" });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function listOrganizationsHandler(req: Request, res: Response) {
  try {
    const { rows } = await pgPool.query(
      `
        SELECT
          c.id,
          c.company_code AS "companyCode",
          c.company_name AS "companyName",
          c.domain,
          c.status,
          c.country,
          c.city,
          c.website,
          c.created_at AS "createdAt",
          COUNT(u.id) FILTER (WHERE u.id IS NOT NULL) AS "userCount"
        FROM companies c
        LEFT JOIN users u ON u.organization_id = c.id
        GROUP BY c.id
        ORDER BY c.updated_at DESC
      `
    );

    return res.status(200).json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to list organizations" });
  }
}

export async function updateOrganizationStatusHandler(req: Request, res: Response) {
  const admin = req.user;
  const { id } = req.params;
  const { status, notes } = req.body;

  if (!["active", "suspended"].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  try {
    const result = await pgPool.query(
      `SELECT id, company_name, contact_email FROM companies WHERE id = $1 LIMIT 1`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Organization not found" });
    }

    const company = result.rows[0];
    await pgPool.query(
      `UPDATE companies SET status = $2, updated_at = NOW(), metadata = COALESCE(metadata, '{}'::jsonb) || $3::jsonb WHERE id = $1`,
      [id, status, JSON.stringify({
        admin_status_change: {
          status,
          notes: notes ?? "",
          updatedAt: new Date().toISOString(),
          updatedBy: admin?.sub ?? admin?.id ?? null
        }
      })]
    );

    await createNotification({
      companyId: id,
      recipientAddress: company.contact_email ?? undefined,
      eventType: "admin:organization_status_changed",
      title: status === "active" ? "Organization reinstated" : "Organization suspended",
      message: status === "active"
        ? "Your organization has been reinstated and business access has been restored."
        : "Your organization has been suspended by platform governance.",
      severity: status === "active" ? "info" : "warning",
      payload: { status, notes: notes ?? "" },
      deliveryStatus: "delivered"
    });

    await createAuditLog({
      actorId: admin?.sub,
      actorRole: admin?.role,
      actorEmail: admin?.email,
      action: status === "active" ? "organization:reinstated" : "organization:suspended",
      resourceType: "company",
      resourceId: id,
      companyId: id,
      metadata: { status, notes: notes ?? "", companyName: company.company_name }
    });

    return res.status(200).json({ message: `Organization ${status} successfully`, companyId: id, status });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update organization status" });
  }
}
