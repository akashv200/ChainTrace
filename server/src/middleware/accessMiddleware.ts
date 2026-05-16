import { Request, Response, NextFunction } from "express";
import { pgPool } from "../config/postgres.js";

/**
 * Middleware to ensure the user's organization is 'active' (approved).
 * Blocks all operations for pending or suspended organizations.
 */
export async function requireApproval(req: Request, res: Response, next: NextFunction) {
  const userId = req.user?.id || req.user?.sub;
  if (!userId) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const { rows } = await pgPool.query(
      `
        SELECT c.status 
        FROM companies c
        JOIN users u ON u.organization_id = c.id
        WHERE u.id = $1
      `,
      [userId]
    );

    const status = rows[0]?.status;

    if (!status || status !== "active") {
      // If it's a super_admin, we might want to bypass this
      if (req.user?.role === "super_admin") {
        return next();
      }

      return res.status(403).json({ 
        error: "Access Denied: Your organization is awaiting admin approval.",
        onboardingStatus: status || "unknown"
      });
    }

    next();
  } catch (error) {
    console.error("Error in requireApproval middleware:", error);
    res.status(500).json({ error: "Internal server error during access check" });
  }
}
