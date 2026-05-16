import type { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { pgPool } from "../config/postgres.js";

type ComplaintType =
  | "damaged"
  | "not_received"
  | "fake"
  | "late_delivery"
  | "missing_items"
  | "wrong_product"
  | "quality_issue"
  | "other";

type ComplaintSeverity = "low" | "medium" | "high" | "critical";

const defaultSeverityByType: Record<ComplaintType, ComplaintSeverity> = {
  damaged: "high",
  not_received: "critical",
  fake: "critical",
  late_delivery: "medium",
  missing_items: "medium",
  wrong_product: "medium",
  quality_issue: "high",
  other: "low"
};

const complaintTypes: ComplaintType[] = [
  "damaged",
  "not_received",
  "fake",
  "late_delivery",
  "missing_items",
  "wrong_product",
  "quality_issue",
  "other"
];

function normalizeComplaintType(value: unknown): ComplaintType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return complaintTypes.includes(normalized as ComplaintType) ? (normalized as ComplaintType) : null;
}

function normalizeSeverity(value: unknown, complaintType: ComplaintType): ComplaintSeverity {
  if (typeof value !== "string") return defaultSeverityByType[complaintType];
  const normalized = value.trim().toLowerCase();
  if (normalized === "low" || normalized === "medium" || normalized === "high" || normalized === "critical") {
    return normalized;
  }
  return defaultSeverityByType[complaintType];
}

function splitEvidenceLinks(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter((entry) => entry.length > 0);
  }

  if (typeof value === "string") {
    return value
      .split(/[\n,]+/)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }

  return [];
}

export async function createComplaintHandler(req: Request, res: Response) {
  try {
    const body = req.body ?? {};
    const productId = typeof body.productId === "string" ? body.productId.trim() : "";
    const complaintType = normalizeComplaintType(body.complaintType);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";

    if (!productId) {
      return res.status(400).json({ error: "Missing productId" });
    }

    if (!complaintType) {
      return res.status(400).json({ error: "Invalid complaintType" });
    }

    if (!description) {
      return res.status(400).json({ error: "Missing description" });
    }

    const productResult = await pgPool.query(
      `SELECT product_name, company_id FROM products WHERE product_id = $1 LIMIT 1`,
      [productId]
    );
    const product = productResult.rows[0] as { product_name?: string; company_id?: string } | undefined;

    const actor = req.user as { id?: string; orgId?: string | null; email?: string } | undefined;
    const companyId = actor?.orgId ?? product?.company_id ?? null;
    const reporterName = typeof body.reporterName === "string" ? body.reporterName.trim() : null;
    const reporterEmail = typeof body.reporterEmail === "string" ? body.reporterEmail.trim() : actor?.email ?? null;
    const reporterPhone = typeof body.reporterPhone === "string" ? body.reporterPhone.trim() : null;
    const orderReference = typeof body.orderReference === "string" ? body.orderReference.trim() : null;
    const shipmentReference = typeof body.shipmentReference === "string" ? body.shipmentReference.trim() : null;
    const location = typeof body.location === "string" ? body.location.trim() : null;
    const severity = normalizeSeverity(body.severity, complaintType);
    const evidenceUrls = splitEvidenceLinks(body.evidenceLinks ?? body.evidenceUrls);
    const complaintId = uuidv4();
    const complaintSubject = subject || `${complaintType.replaceAll("_", " ")} complaint`;

    await pgPool.query(
      `
        INSERT INTO complaints (
          id,
          company_id,
          product_id,
          product_name,
          complaint_type,
          severity,
          issue_summary,
          description,
          status,
          order_reference,
          shipment_reference,
          reporter_name,
          reporter_email,
          reporter_phone,
          location,
          evidence_urls,
          reported_by_user_id,
          metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'submitted', $9, $10, $11, $12, $13, $14, $15, $16, $17)
      `,
      [
        complaintId,
        companyId,
        productId,
        product?.product_name ?? null,
        complaintType,
        severity,
        complaintSubject,
        description,
        orderReference,
        shipmentReference,
        reporterName,
        reporterEmail,
        reporterPhone,
        location,
        evidenceUrls,
        actor?.id ?? null,
        {
          submitted_via: actor ? "authenticated" : "public",
          product_found: Boolean(product),
          origin: req.headers.origin ?? null,
          user_agent: req.headers["user-agent"] ?? null
        }
      ]
    );

    return res.status(201).json({
      message: "Complaint submitted",
      complaintId,
      status: "submitted",
      severity,
      complaintType,
      productId,
      productName: product?.product_name ?? null
    });
  } catch (error) {
    console.error("Error creating complaint:", error);
    return res.status(500).json({ error: "Failed to submit complaint" });
  }
}

export async function listComplaintsHandler(req: Request, res: Response) {
  try {
    const actor = req.user as { id?: string; orgId?: string | null; role?: string } | undefined;
    const companyId = actor?.orgId ?? null;
    const isSuperAdmin = actor?.role === "super_admin";

    const result = await pgPool.query(
      `
        SELECT
          c.*,
          COALESCE(c.product_name, p.product_name) AS product_name,
          p.company_id AS product_company_id,
          owner.company_name AS company_name
        FROM complaints c
        LEFT JOIN products p ON p.product_id = c.product_id
        LEFT JOIN companies owner ON owner.id = COALESCE(c.company_id, p.company_id)
        WHERE
          ($1::text IS NULL AND $2::boolean = TRUE)
          OR COALESCE(c.company_id, p.company_id) = $1
          OR c.reported_by_user_id = $3
        ORDER BY c.created_at DESC
        LIMIT 100
      `,
      [companyId, isSuperAdmin, actor?.id ?? null]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching complaints:", error);
    return res.status(500).json({ error: "Failed to fetch complaints" });
  }
}
