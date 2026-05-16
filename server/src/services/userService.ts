import { randomUUID } from "crypto";
import { pgPool } from "../config/postgres.js";
import { createAuditLog } from "./auditService.js";

export type UserRole =
  | "super_admin"
  | "org_admin"
  | "business_starter"
  | "company_rep"
  | "producer"
  | "distributor"
  | "retailer"
  | "inspector"
  | "consumer"
  | "auditor";

export interface UserRecord {
  id: string;
  organizationId: string | null;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  oauthProvider: string | null;
  oauthId: string | null;
  avatarUrl: string | null;
  phone: string | null;
  isActive: boolean;
  isEmailVerified: boolean;
  notificationPrefs: Record<string, unknown>;
  organizationStatus?: string | null;
  organizationName?: string | null;
  organizationMetadata?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

const userColumns = `
  u.id,
  u.organization_id AS "organizationId",
  u.name,
  u.email,
  u.password_hash AS "passwordHash",
  u.role,
  u.oauth_provider AS "oauthProvider",
  u.oauth_id AS "oauthId",
  u.avatar_url AS "avatarUrl",
  u.phone,
  u.is_active AS "isActive",
  u.is_email_verified AS "isEmailVerified",
  u.notification_prefs AS "notificationPrefs",
  c.status AS "organizationStatus",
  c.company_name AS "organizationName",
  c.metadata AS "organizationMetadata",
  u.created_at AS "createdAt",
  u.updated_at AS "updatedAt"
`;

async function getUserBy(whereClause: string, value: string): Promise<UserRecord | null> {
  const { rows } = await pgPool.query<UserRecord>(
    `
      SELECT ${userColumns}
      FROM users u
      LEFT JOIN companies c ON c.id = u.organization_id
      WHERE ${whereClause}
      LIMIT 1
    `,
    [value]
  );
  return rows[0] ?? null;
}

export async function getUserById(id: string): Promise<UserRecord | null> {
  return getUserBy("u.id = $1", id);
}

export async function updateUser(
  id: string,
  updates: Partial<Pick<UserRecord, "name" | "avatarUrl">>
): Promise<UserRecord | null> {
  const fields: string[] = [];
  const values: any[] = [];
  let i = 2;

  if (updates.name !== undefined) {
    fields.push(`name = $${i++}`);
    values.push(updates.name);
  }
  if (updates.avatarUrl !== undefined) {
    fields.push(`avatar_url = $${i++}`);
    values.push(updates.avatarUrl);
  }

  if (fields.length === 0) return getUserById(id);

  await pgPool.query(
    `UPDATE users SET ${fields.join(", ")}, updated_at = NOW() WHERE id = $1`,
    [id, ...values]
  );

  return getUserById(id);
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  return getUserBy("u.email = $1", email);
}

interface CreateUserInput {
  organizationId?: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  isEmailVerified?: boolean;
  oauthProvider?: string;
  oauthId?: string;
}

export async function createUser(input: CreateUserInput): Promise<UserRecord> {
  const id = randomUUID();

  await pgPool.query(
    `
      INSERT INTO users (
        id,
        organization_id,
        name,
        email,
        password_hash,
        role,
        phone,
        is_email_verified,
        oauth_provider,
        oauth_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `,
    [
      id,
      input.organizationId ?? null,
      input.name,
      input.email,
      input.passwordHash,
      input.role,
      input.phone ?? null,
      input.isEmailVerified ?? false,
      input.oauthProvider ?? null,
      input.oauthId ?? null
    ]
  );

  const user = await getUserById(id);
  if (!user) {
    throw new Error("Failed to load created user");
  }

  await createAuditLog({
    actorId: user.id,
    action: "user:registered",
    resourceType: "user",
    resourceId: user.id,
    metadata: { email: user.email, role: user.role }
  });

  return user;
}

interface FindOrCreateOAuthUserInput {
  email: string;
  name: string;
  oauthProvider: string;
  oauthId: string;
  role?: UserRole;
  organizationId?: string;
}

export async function findOrCreateOAuthUser(input: FindOrCreateOAuthUserInput): Promise<UserRecord> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    if (existing.oauthProvider !== input.oauthProvider || existing.oauthId !== input.oauthId) {
      await pgPool.query(
        `
          UPDATE users
          SET oauth_provider = $2, oauth_id = $3, updated_at = NOW()
          WHERE id = $1
        `,
        [existing.id, input.oauthProvider, input.oauthId]
      );
      const updated = await getUserById(existing.id);
      if (updated) return updated;
    }
    return existing;
  }

  return createUser({
    email: input.email,
    name: input.name,
    passwordHash: "oauth_login",
    role: input.role ?? "consumer",
    organizationId: input.organizationId,
    oauthProvider: input.oauthProvider,
    oauthId: input.oauthId
  });
}
