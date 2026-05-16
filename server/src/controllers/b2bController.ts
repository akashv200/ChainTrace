import type { Request, Response } from "express";
import { pgPool } from "../config/postgres.js";
import crypto from "crypto";

/**
 * List all approved companies for the B2B partner directory
 */
export async function listCompaniesHandler(req: Request, res: Response) {
  try {
    const { rows } = await pgPool.query(
      `SELECT
        id,
        company_name AS name,
        domain,
        metadata->>'role' AS role,
        metadata->>'description' AS description,
        website,
        created_at AS "createdAt"
      FROM companies
      WHERE status = 'active'
      ORDER BY company_name ASC`
    );
    return res.json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Get detailed profile of a single company
 */
export async function getCompanyDetailsHandler(req: Request, res: Response) {
  const { id } = req.params;
  try {
    const { rows } = await pgPool.query(
      `SELECT
        c.id,
        c.company_name AS "companyName",
        c.company_name AS "legalName",
        c.domain,
        c.status,
        c.website,
        c.contact_email AS "contactEmail",
        c.country,
        c.state,
        c.city,
        c.address_line1 AS "address",
        c.metadata->>'logo_url' AS "logoUrl",
        COALESCE(c.metadata->'photo_urls', '[]'::jsonb) AS "photoUrls",
        c.created_at AS "createdAt",
        COALESCE(
          (
            SELECT JSON_AGG(
              JSON_BUILD_OBJECT(
                'productId', p.product_id,
                'productName', p.product_name,
                'description', p.domain_metadata->>'description',
                'category', p.category,
                'imageUrls', COALESCE(p.domain_metadata->'photo_urls', '[]'::jsonb)
              )
            )
            FROM products p
            WHERE p.company_id = c.id
              AND p.visibility = 'b2b'
          ),
          '[]'::json
        ) AS products
      FROM companies c
      WHERE c.id = $1`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Company not found" });
    return res.json(rows[0]);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Create a new B2B negotiation request with another company
 * Original schema: sender_company_id, receiver_company_id, product_id, quantity, unit_price, required_date
 */
export async function createB2BNegotiationHandler(req: Request, res: Response) {
  const actor = (req as any).user;
  const { receiverCompanyId, productId, quantity, unitPrice, requiredDate, notes } = req.body;

  if (!receiverCompanyId || !productId || !quantity || !unitPrice || !requiredDate) {
    return res.status(400).json({
      error: "receiverCompanyId, productId, quantity, unitPrice, and requiredDate are required"
    });
  }

  try {
    const senderRes = await pgPool.query("SELECT company_name FROM companies WHERE id = $1", [actor.organizationId]);
    const senderName = senderRes.rows[0]?.company_name || "Sender";

    const id = crypto.randomUUID();
    const initialHistory = [{
      actor: senderName,
      action: "Created Proposal",
      timestamp: new Date().toISOString(),
      details: notes || "Initial partnership proposal.",
      updates: { unitPrice, quantity }
    }];

    const { rows } = await pgPool.query(
      `INSERT INTO b2b_negotiations
        (id, sender_company_id, receiver_company_id, product_id, quantity, unit_price, required_date, status, negotiation_history, admin_notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8::jsonb, $9)
       RETURNING id, status, created_at AS "createdAt"`,
      [id, actor.organizationId, receiverCompanyId, productId, quantity, unitPrice, requiredDate, JSON.stringify(initialHistory), notes ?? null]
    );
    return res.status(201).json(rows[0]);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * List all B2B negotiations for the current user's organization (sent & received)
 */
export async function listMyB2BRequestsHandler(req: Request, res: Response) {
  const actor = (req as any).user;
  try {
    const { rows } = await pgPool.query(
      `SELECT
        n.id,
        n.status,
        n.quantity,
        n.unit_price AS "unitPrice",
        n.required_date AS "requiredDate",
        n.negotiation_history AS "history",
        n.created_at AS "createdAt",
        sender.company_name AS "senderName",
        receiver.company_name AS "receiverName",
        p.product_name AS "productName"
      FROM b2b_negotiations n
      JOIN companies sender ON sender.id = n.sender_company_id
      JOIN companies receiver ON receiver.id = n.receiver_company_id
      LEFT JOIN products p ON p.product_id = n.product_id
      WHERE n.sender_company_id = $1 OR n.receiver_company_id = $1
      ORDER BY n.created_at DESC`,
      [actor.organizationId]
    );
    return res.json(rows);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * Update (accept / reject / counter-offer) a B2B negotiation
 */
export async function updateB2BNegotiationHandler(req: Request, res: Response) {
  const actor = (req as any).user;
  const { id } = req.params;
  const { status, unitPrice, quantity, requiredDate, notes } = req.body;

  const allowedStatuses = ["accepted", "rejected", "negotiating", "cancelled"];
  if (!status || !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowedStatuses.join(", ")}` });
  }

  try {
    const senderRes = await pgPool.query("SELECT company_name FROM companies WHERE id = $1", [actor.organizationId]);
    const companyName = senderRes.rows[0]?.company_name || "Partner";

    const historyEntry = {
      actor: companyName,
      action: status.charAt(0).toUpperCase() + status.slice(1),
      timestamp: new Date().toISOString(),
      details: notes || `Request ${status}.`,
      updates: { unitPrice, quantity, requiredDate }
    };

    const { rows } = await pgPool.query(
      `UPDATE b2b_negotiations
       SET status = $1,
           negotiation_history = negotiation_history || $2::jsonb,
           updated_at = NOW(),
           quantity = COALESCE($3, quantity),
           unit_price = COALESCE($4, unit_price),
           required_date = COALESCE($5, required_date)
       WHERE id = $6
         AND (receiver_company_id = $7 OR sender_company_id = $7)
       RETURNING id, status, updated_at AS "updatedAt"`,
      [status, JSON.stringify([historyEntry]), quantity ?? null, unitPrice ?? null, requiredDate ?? null, id, actor.organizationId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Negotiation not found or you are not a party to it" });
    }
    return res.json(rows[0]);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
