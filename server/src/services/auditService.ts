import { pgPool } from "../config/postgres.js";

interface CreateAuditLogInput {
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, any>;
  oldValue?: Record<string, any> | null;
  newValue?: Record<string, any> | null;
  companyId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function createAuditLog(input: CreateAuditLogInput) {
  try {
    const newValue = input.newValue ?? input.metadata ?? null;
    await pgPool.query(
      `
        INSERT INTO audit_logs (
          actor_id, actor_email, actor_role, action, entity_type, entity_id,
          old_value, new_value, company_id, ip_address, user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)
      `,
      [
        input.actorId ?? null,
        input.actorEmail ?? "system@chaintrace.local",
        input.actorRole ?? "system",
        input.action,
        input.resourceType,
        input.resourceId,
        input.oldValue ? JSON.stringify(input.oldValue) : null,
        newValue ? JSON.stringify(newValue) : null,
        input.companyId ?? null,
        input.ipAddress ?? null,
        input.userAgent ?? null
      ]
    );
  } catch (error) {
    console.error(`[AuditService] Failed to create audit log for ${input.action}`, error);
    // Don't fail the primary operation just because auditing failed.
  }
}

export async function listAuditLogs(options: { resourceId?: string; actorId?: string; companyId?: string | null; limit?: number } = {}) {
  const whereClauses: string[] = [];
  const values: Array<string | number | null> = [];
  const normalizedLimit = Number.isFinite(options.limit) ? (options.limit as number) : 50;
  const limit = Math.max(1, Math.min(normalizedLimit, 200));

  if (options.resourceId) {
    values.push(options.resourceId);
    whereClauses.push(`a.entity_id = $${values.length}`);
  }

  if (options.actorId) {
    values.push(options.actorId);
    whereClauses.push(`a.actor_id = $${values.length}`);
  }

  if (options.companyId !== undefined) {
    values.push(options.companyId);
    whereClauses.push(`(a.company_id = $${values.length} OR a.company_id IS NULL)`);
  }

  const where = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const { rows } = await pgPool.query(
    `
      SELECT
        a.id,
        a.actor_id AS "actorId",
        COALESCE(u.name, a.actor_email) AS "actorName",
        a.actor_email AS "actorEmail",
        a.actor_role AS "actorRole",
        a.action,
        a.entity_type AS "resourceType",
        a.entity_id AS "resourceId",
        a.old_value AS "oldValue",
        a.new_value AS "newValue",
        COALESCE(a.new_value, '{}'::jsonb) AS metadata,
        a.company_id AS "companyId",
        c.company_name AS "companyName",
        a.ip_address AS "ipAddress",
        a.user_agent AS "userAgent",
        a.created_at AS "createdAt"
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_id
      LEFT JOIN companies c ON c.id = a.company_id
      ${where}
      ORDER BY a.created_at DESC
      LIMIT $${values.length + 1}
    `,
    [...values, limit]
  );

  return rows;
}
