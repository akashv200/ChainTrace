import type { Request, Response } from "express";
import type { AuthPayload } from "../middleware/auth.js";
import { listNotificationsByOrganization, listNotificationsByUser } from "../services/notificationService.js";
import { pgPool } from "../config/postgres.js";

export async function listNotificationsHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  const limit = req.query.limit ? Number.parseInt(req.query.limit as string) : 20;
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  // Pending users may not have an orgId — fetch by recipient/actor instead
  if (!user.orgId) {
    const notifications = await listNotificationsByUser(user.sub, limit);
    return res.status(200).json(notifications);
  }

  const notifications = await listNotificationsByOrganization(user.orgId, limit);
  return res.status(200).json(notifications);
}

export async function markNotificationReadHandler(req: Request, res: Response) {
  const user = req.user as AuthPayload | undefined;
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const { id } = req.params;
  try {
    await pgPool.query(
      `UPDATE notifications SET is_read = true, updated_at = NOW() WHERE id = $1 AND (recipient_id = $2 OR company_id = $3)`,
      [id, user.sub, user.orgId ?? null]
    );
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: "Failed to mark notification as read" });
  }
}
