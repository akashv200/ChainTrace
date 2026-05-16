import type { Request, Response } from "express";
import { getUserById, updateUser, createUser } from "../services/userService.js";
import { hashPassword } from "../utils/password.js";
import { pgPool } from "../config/postgres.js";
import type { AuthPayload } from "../middleware/auth.js";
import { createAuditLog } from "../services/auditService.js";
import { issuePasswordActionToken } from "../services/passwordTokenService.js";

const teamInviteRoles = ["company_rep", "producer", "distributor", "retailer", "consumer"] as const;

export async function getMeHandler(req: Request, res: Response) {
  const userPayload = req.user as AuthPayload | undefined;
  if (!userPayload) return res.status(401).json({ error: "Unauthorized" });

  const user = await getUserById(userPayload.sub);
  if (!user) return res.status(404).json({ error: "User not found" });

  const { passwordHash, ...safeUser } = user;
  return res.status(200).json(safeUser);
}

export async function updateMeHandler(req: Request, res: Response) {
  const userPayload = req.user as AuthPayload | undefined;
  if (!userPayload) return res.status(401).json({ error: "Unauthorized" });

  const { name, avatarUrl } = req.body;
  const updated = await updateUser(userPayload.sub, { name, avatarUrl });
  
  if (!updated) return res.status(404).json({ error: "User not found" });

  const { passwordHash, ...safeUser } = updated;
  return res.status(200).json(safeUser);
}

// ─── Admin Handlers ──────────────────────────────────────────────────────────

export async function adminListUsersHandler(req: Request, res: Response) {
  try {
    const { rows } = await pgPool.query(
      `SELECT
        u.id, u.name, u.email, u.role, u.is_active AS "isActive",
        u.is_email_verified AS "isEmailVerified", u.phone,
        u.created_at AS "createdAt", u.updated_at AS "updatedAt",
        c.id AS "orgId", c.company_name AS "orgName", c.status AS "orgStatus"
       FROM users u
       LEFT JOIN companies c ON c.id = u.organization_id
       ORDER BY u.created_at DESC`
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error("adminListUsers error:", err);
    return res.status(500).json({ error: "Failed to list users" });
  }
}

export async function adminCreateUserHandler(req: Request, res: Response) {
  const admin = req.user as AuthPayload | undefined;
  if (!admin) return res.status(401).json({ error: "Unauthorized" });

  const { name, email, role, password, phone } = req.body;
  if (!name || !email || !role || !password) {
    return res.status(400).json({ error: "name, email, role and password are required" });
  }

  try {
    const existing = await pgPool.query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      return res.status(409).json({ error: "A user with this email already exists" });
    }
    const passwordHash = await hashPassword(password);
    const user = await createUser({ name, email, passwordHash, role, phone, isEmailVerified: true });
    await createAuditLog({
      actorId: admin.sub, actorRole: admin.role, actorEmail: admin.email,
      action: "admin:user_created", resourceType: "user", resourceId: user.id,
      metadata: { email, role }
    });
    const { passwordHash: _ph, ...safeUser } = user;
    return res.status(201).json(safeUser);
  } catch (err) {
    console.error("adminCreateUser error:", err);
    return res.status(500).json({ error: "Failed to create user" });
  }
}

export async function adminUpdateUserRoleHandler(req: Request, res: Response) {
  const admin = req.user as AuthPayload | undefined;
  if (!admin) return res.status(401).json({ error: "Unauthorized" });

  const { id } = req.params;
  const { role, isActive } = req.body;

  if (!role && isActive === undefined) {
    return res.status(400).json({ error: "Provide role and/or isActive to update" });
  }

  try {
    const fields: string[] = [];
    const values: any[] = [id];
    if (role) { fields.push(`role = $${values.length + 1}`); values.push(role); }
    if (isActive !== undefined) { fields.push(`is_active = $${values.length + 1}`); values.push(isActive); }
    fields.push(`updated_at = NOW()`);

    await pgPool.query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = $1`,
      values
    );

    await createAuditLog({
      actorId: admin.sub, actorRole: admin.role, actorEmail: admin.email,
      action: "admin:user_updated", resourceType: "user", resourceId: id,
      metadata: { role, isActive }
    });

    const user = await getUserById(id);
    if (!user) return res.status(404).json({ error: "User not found" });
    const { passwordHash, ...safeUser } = user;
    return res.status(200).json(safeUser);
  } catch (err) {
    console.error("adminUpdateUserRole error:", err);
    return res.status(500).json({ error: "Failed to update user" });
  }
}

export async function adminDeleteUserHandler(req: Request, res: Response) {
  const admin = req.user as AuthPayload | undefined;
  if (!admin) return res.status(401).json({ error: "Unauthorized" });

  const { id } = req.params;
  if (id === admin.sub) {
    return res.status(400).json({ error: "You cannot delete your own account" });
  }

  try {
    const result = await pgPool.query(`DELETE FROM users WHERE id = $1 RETURNING id, email`, [id]);
    if (!result.rowCount || result.rowCount === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    await createAuditLog({
      actorId: admin.sub, actorRole: admin.role, actorEmail: admin.email,
      action: "admin:user_deleted", resourceType: "user", resourceId: id,
      metadata: { deletedEmail: result.rows[0].email }
    });
    return res.status(200).json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("adminDeleteUser error:", err);
    return res.status(500).json({ error: "Failed to delete user" });
  }
}

export async function listOrganizationTeamHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user?.orgId) return res.status(401).json({ error: "Organization access required" });

  try {
    const { rows } = await pgPool.query(
      `
        SELECT
          u.id,
          u.name,
          u.email,
          u.role,
          u.is_active AS "isActive",
          u.is_email_verified AS "isEmailVerified",
          u.phone,
          u.created_at AS "createdAt",
          u.updated_at AS "updatedAt"
        FROM users u
        WHERE u.organization_id = $1
        ORDER BY u.created_at DESC
      `,
      [user.orgId]
    );

    return res.status(200).json(rows);
  } catch (err) {
    console.error("listOrganizationTeamHandler error:", err);
    return res.status(500).json({ error: "Failed to load organization team" });
  }
}

export async function inviteOrganizationTeamMemberHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user?.orgId) return res.status(401).json({ error: "Organization access required" });

  const { name, email, role, phone } = req.body;
  if (!name || !email || !role) {
    return res.status(400).json({ error: "name, email and role are required" });
  }

  if (!teamInviteRoles.includes(role)) {
    return res.status(400).json({ error: "Role not allowed for team invitation" });
  }

  try {
    const existing = await pgPool.query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      return res.status(409).json({ error: "A user with this email already exists" });
    }

    const passwordHash = await hashPassword(`${user.orgId}:${email}:${Date.now()}`);
    const invited = await createUser({
      organizationId: user.orgId,
      name,
      email,
      passwordHash,
      role,
      phone,
      isEmailVerified: false
    });

    const invite = await issuePasswordActionToken({
      userId: invited.id,
      email: invited.email,
      purpose: "invite_setup",
      companyId: user.orgId,
      createdBy: user.sub,
      recipientName: invited.name
    });

    await createAuditLog({
      actorId: user.sub,
      actorRole: user.role,
      actorEmail: user.email,
      action: "team:invite_issued",
      resourceType: "user",
      resourceId: invited.id,
      companyId: user.orgId,
      metadata: { email: invited.email, role: invited.role, inviteUrl: invite.actionUrl }
    });

    return res.status(201).json({
      message: "Team member invited successfully",
      id: invited.id,
      inviteUrl: invite.actionUrl,
      inviteExpiresAt: invite.expiresAt
    });
  } catch (err: any) {
    console.error("inviteOrganizationTeamMemberHandler error:", err);
    return res.status(500).json({ error: err.message || "Failed to invite team member" });
  }
}
