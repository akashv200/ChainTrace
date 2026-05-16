import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { pgPool } from "../config/postgres.js";
import { hashPassword } from "../utils/password.js";
import { issuePasswordActionToken } from "../services/passwordTokenService.js";
import { createNotification } from "../services/notificationService.js";
import { createAuditLog } from "../services/auditService.js";
import { findUserByEmail } from "../services/userService.js";

const validDomains = ["agriculture", "pharmaceutical", "food", "ecommerce", "warehouse"] as const;

const documentSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  size: z.number().nonnegative(),
  uploadedAt: z.string().optional(),
  dataUrl: z.string().optional()
});

const onboardingRequestSchema = z.object({
  applicantType: z.enum(["starter", "company_rep"]),
  applicantName: z.string().min(2),
  applicantEmail: z.string().email(),
  password: z.string().min(8),
  applicantPhone: z.string().min(6),
  companyName: z.string().min(2),
  legalName: z.string().optional().or(z.literal("")),
  domain: z.enum(validDomains),
  role: z.string().optional(),
  website: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),
  state: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  addressLine1: z.string().optional().or(z.literal("")),
  postalCode: z.string().optional().or(z.literal("")),
  registrationNumber: z.string().optional().or(z.literal("")),
  taxId: z.string().optional().or(z.literal("")),
  businessSummary: z.string().optional().or(z.literal("")),
  documents: z.array(documentSchema).max(5).optional()
});

function mapStatus(status: string) {
  if (status === "pending_approval") return "pending";
  if (status === "active") return "approved";
  if (status === "suspended") return "rejected";
  return status;
}

function buildCompanyMetadata(payload: z.infer<typeof onboardingRequestSchema>) {
  return {
    contact_name: payload.applicantName,
    applicant_type: payload.applicantType,
    registration_source: "public_portal",
    requested_at: new Date().toISOString(),
    review_status: "pending",
    documents: payload.documents ?? [],
    onboarding_profile: {
      applicant_name: payload.applicantName,
      applicant_email: payload.applicantEmail,
      applicant_phone: payload.applicantPhone,
      company_name: payload.companyName,
      legal_name: payload.legalName || null,
      role: payload.role || null,
      business_summary: payload.businessSummary || null,
      website: payload.website || null,
      country: payload.country || null,
      state: payload.state || null,
      city: payload.city || null,
      address_line1: payload.addressLine1 || null,
      postal_code: payload.postalCode || null,
      registration_number: payload.registrationNumber || null,
      tax_id: payload.taxId || null
    }
  };
}

// Submit a new registration request (Public endpoint)
export const submitRegistrationRequest = async (req: Request, res: Response) => {
  const parsed = onboardingRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid onboarding request", issues: parsed.error.flatten() });
  }

  const payload = parsed.data;
  const existingUser = await findUserByEmail(payload.applicantEmail);
  if (existingUser) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");

    const companyId = uuidv4();
    const userId = uuidv4();
    const companyCode = `COMP-${Date.now().toString().slice(-6)}`;
    const passwordHash = await hashPassword(payload.password);
    const companyMetadata = buildCompanyMetadata(payload);

    await client.query(
      `
        INSERT INTO companies (
          id, company_code, company_name, legal_name, registration_number, tax_id,
          domain, contact_email, contact_phone, website, country, state, city,
          address_line1, postal_code, status, metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending_approval', $16::jsonb)
      `,
      [
        companyId,
        companyCode,
        payload.companyName,
        payload.legalName || null,
        payload.registrationNumber || null,
        payload.taxId || null,
        payload.domain,
        payload.applicantEmail,
        payload.applicantPhone,
        payload.website || null,
        payload.country || null,
        payload.state || null,
        payload.city || null,
        payload.addressLine1 || null,
        payload.postalCode || null,
        JSON.stringify(companyMetadata)
      ]
    );

    const userRole = payload.applicantType === "starter" ? "business_starter" : "company_rep";

    await client.query(
      `
        INSERT INTO users (
          id, organization_id, name, email, password_hash, role, phone, is_active, is_email_verified, notification_prefs
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, false, false, $8::jsonb)
      `,
      [
        userId,
        companyId,
        payload.applicantName,
        payload.applicantEmail,
        passwordHash,
        userRole,
        payload.applicantPhone,
        JSON.stringify({
          onboarding_status: "pending",
          applicant_type: payload.applicantType
        })
      ]
    );

    await client.query("COMMIT");

    await createAuditLog({
      actorId: userId,
      actorEmail: payload.applicantEmail,
      actorRole: "org_admin",
      action: "onboarding:requested",
      resourceType: "company",
      resourceId: companyId,
      metadata: {
        applicantType: payload.applicantType,
        companyName: payload.companyName,
        domain: payload.domain
      },
      companyId
    });

    res.status(201).json({
      message: "Registration request submitted successfully. Awaiting admin approval.",
      id: companyId,
      userId,
      nextStep: "Log in to track approval status and notifications."
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Error submitting registration request:", error);
    if (error.code === "23505") {
      return res.status(409).json({ error: "A company or user with this information already exists." });
    }
    res.status(500).json({ error: "Failed to submit request" });
  } finally {
    client.release();
  }
};

// Get registration requests (Admin only)
export const getPendingRequests = async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    const values: any[] = [];
    let query = `
      SELECT
        id,
        company_code,
        company_name,
        legal_name,
        registration_number,
        tax_id,
        domain,
        contact_email,
        contact_phone,
        website,
        country,
        state,
        city,
        address_line1,
        postal_code,
        status,
        metadata,
        created_at
      FROM companies
    `;

    const statusMap: Record<string, string> = {
      pending: "pending_approval",
      approved: "active",
      rejected: "suspended"
    };

    if (typeof status === "string" && status !== "all") {
      const dbStatus = statusMap[status] || status;
      query += ` WHERE status = $1`;
      values.push(dbStatus);
    } else if (status === "all") {
      query += ` WHERE status IN ('pending_approval', 'active', 'suspended')`;
    } else {
      query += ` WHERE status = 'pending_approval'`;
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pgPool.query(query, values);
    res.status(200).json(
      result.rows.map((row: any) => {
        const metadata = row.metadata ?? {};
        const profile = metadata.onboarding_profile ?? {};

        return {
          id: row.id,
          company_name: row.company_name,
          legal_name: row.legal_name,
          registration_number: row.registration_number,
          tax_id: row.tax_id,
          domain: row.domain,
          applicant_type: metadata.applicant_type ?? "company_rep",
          contact_name: metadata.contact_name ?? profile.applicant_name ?? "N/A",
          contact_email: row.contact_email,
          contact_phone: row.contact_phone,
          website: row.website,
          country: row.country,
          state: row.state,
          city: row.city,
          address_line1: row.address_line1,
          postal_code: row.postal_code,
          business_summary: profile.business_summary ?? null,
          documents: Array.isArray(metadata.documents) ? metadata.documents : [],
          status: mapStatus(row.status),
          reviewed_by: metadata.reviewed_by ?? null,
          reviewed_at: metadata.reviewed_at ?? null,
          notes: metadata.rejection_notes ?? metadata.approval_notes ?? null,
          created_at: row.created_at
        };
      })
    );
  } catch (error) {
    console.error("Error fetching requests:", error);
    res.status(500).json({ error: "Failed to fetch requests" });
  }
};

export const getOnboardingSummary = async (_req: Request, res: Response) => {
  try {
    const result = await pgPool.query(
      `
        SELECT status, COUNT(*)::INT AS count
        FROM companies
        GROUP BY status
      `
    );

    const summary = {
      pending: 0,
      approved: 0,
      rejected: 0
    };

    for (const row of result.rows) {
      if (row.status === "pending_approval") summary.pending = row.count;
      else if (row.status === "active") summary.approved = row.count;
      else if (row.status === "suspended") summary.rejected = row.count;
    }

    res.status(200).json(summary);
  } catch (error) {
    console.error("Error fetching onboarding summary:", error);
    res.status(500).json({ error: "Failed to fetch onboarding summary" });
  }
};

// Approve a request and activate access (Admin only)
export const approveRequest = async (req: Request, res: Response) => {
  const client = await pgPool.connect();
  try {
    const { id } = req.params;
    const userRole = req.user?.role;
    const adminId = req.user?.id ?? req.user?.sub;

    if (userRole !== "super_admin") {
      return res.status(403).json({ error: "Only super admins can approve requests." });
    }

    await client.query("BEGIN");

    const companyResult = await client.query(
      `SELECT * FROM companies WHERE id = $1 AND status = 'pending_approval' FOR UPDATE`,
      [id]
    );

    if (companyResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pending request not found" });
    }

    const company = companyResult.rows[0];
    const existingUserResult = await client.query(
      `SELECT id, name, email FROM users WHERE organization_id = $1 ORDER BY created_at ASC LIMIT 1 FOR UPDATE`,
      [id]
    );

    const reviewedAt = new Date().toISOString();
    const companyMetadata = {
      ...(company.metadata ?? {}),
      review_status: "approved",
      reviewed_by: adminId ?? null,
      reviewed_at: reviewedAt,
      approval_notes: "Approved for ecosystem access"
    };

    await client.query(
      `UPDATE companies SET status = 'active', metadata = $2::jsonb, updated_at = NOW() WHERE id = $1`,
      [id, JSON.stringify(companyMetadata)]
    );

    let userId = existingUserResult.rows[0]?.id as string | undefined;
    let invite: { actionUrl: string; expiresAt: string } | null = null;
    const contactName = company.metadata?.contact_name ?? company.company_name;

    const applicantType = company.metadata?.applicant_type;
    const finalRole = applicantType === "starter" ? "business_starter" : "company_rep";

    if (userId) {
      await client.query(
        `
          UPDATE users
          SET role = $2, is_active = true, is_email_verified = true, updated_at = NOW()
          WHERE id = $1
        `,
        [userId, finalRole]
      );
    } else {
      userId = uuidv4();
      const placeholderPasswordHash = await hashPassword(uuidv4());
      await client.query(
        `
          INSERT INTO users (id, organization_id, name, email, password_hash, role, is_email_verified)
          VALUES ($1, $2, $3, $4, $5, $6, true)
        `,
        [userId, id, contactName, company.contact_email, placeholderPasswordHash, finalRole]
      );
    }

    await client.query("COMMIT");

    if (!existingUserResult.rows[0]) {
      invite = await issuePasswordActionToken({
        userId,
        email: company.contact_email,
        purpose: "invite_setup",
        companyId: id,
        createdBy: adminId,
        recipientName: contactName,
        companyName: company.company_name
      });
    }

    await createNotification({
      eventType: "onboarding:approved",
      companyId: id,
      recipientId: userId,
      recipientAddress: company.contact_email,
      severity: "info",
      title: "Business access approved",
      message: `Your ${company.company_name} account has been approved. You can now access the ecosystem and browse business partners.`,
      payload: {
        companyId: id,
        companyName: company.company_name,
        reviewedAt,
        inviteUrl: invite?.actionUrl ?? null,
        inviteExpiresAt: invite?.expiresAt ?? null
      },
      deliveryStatus: "delivered"
    });

    await createAuditLog({
      actorId: adminId,
      actorRole: "super_admin",
      actorEmail: req.user?.email,
      action: "onboarding:approved",
      resourceType: "company",
      resourceId: id,
      metadata: { companyName: company.company_name },
      companyId: id
    });

    res.status(200).json({
      message: "Request approved and organization activated successfully",
      companyId: id,
      inviteUrl: invite?.actionUrl ?? null,
      inviteExpiresAt: invite?.expiresAt ?? null
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error approving request:", error);
    res.status(500).json({ error: "Failed to approve request" });
  } finally {
    client.release();
  }
};

// Reject a request (Admin only)
export const rejectRequest = async (req: Request, res: Response) => {
  const client = await pgPool.connect();
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const adminId = req.user?.id ?? req.user?.sub;

    await client.query("BEGIN");

    const companyResult = await client.query(
      `SELECT * FROM companies WHERE id = $1 AND status = 'pending_approval' FOR UPDATE`,
      [id]
    );

    if (companyResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pending request not found" });
    }

    const company = companyResult.rows[0];
    const userResult = await client.query(
      `SELECT id, email FROM users WHERE organization_id = $1 ORDER BY created_at ASC LIMIT 1`,
      [id]
    );

    const reviewedAt = new Date().toISOString();
    const companyMetadata = {
      ...(company.metadata ?? {}),
      review_status: "rejected",
      reviewed_by: adminId ?? null,
      reviewed_at: reviewedAt,
      rejection_notes: notes || ""
    };

    await client.query(
      `UPDATE companies SET status = 'suspended', metadata = $2::jsonb, updated_at = NOW() WHERE id = $1`,
      [id, JSON.stringify(companyMetadata)]
    );

    await client.query("COMMIT");

    if (userResult.rows[0]) {
      await createNotification({
        eventType: "onboarding:rejected",
        companyId: id,
        recipientId: userResult.rows[0].id,
        recipientAddress: userResult.rows[0].email,
        severity: "warning",
        title: "Business access request rejected",
        message: notes
          ? `Your ${company.company_name} request was rejected. Admin notes: ${notes}`
          : `Your ${company.company_name} request was rejected. Contact admin for clarification.`,
        payload: {
          companyId: id,
          companyName: company.company_name,
          reviewedAt,
          notes: notes || ""
        },
        deliveryStatus: "delivered"
      });
    }

    await createAuditLog({
      actorId: adminId,
      actorRole: "super_admin",
      actorEmail: req.user?.email,
      action: "onboarding:rejected",
      resourceType: "company",
      resourceId: id,
      metadata: { companyName: company.company_name, notes: notes || "" },
      companyId: id
    });

    res.status(200).json({ message: "Request rejected successfully" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error rejecting request:", error);
    res.status(500).json({ error: "Failed to reject request" });
  } finally {
    client.release();
  }
};
