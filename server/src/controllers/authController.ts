import type { Request, Response } from "express";
import { z } from "zod";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { signAccessToken, signRefreshToken } from "../utils/jwt.js";
import { createUser, findUserByEmail, type UserRole } from "../services/userService.js";
import { completePasswordAction, getPasswordTokenInfo, issuePasswordActionToken } from "../services/passwordTokenService.js";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["consumer"]).default("consumer")
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const requestPasswordResetSchema = z.object({
  email: z.string().email()
});

const completePasswordActionSchema = z.object({
  token: z.string().min(8),
  password: z.string().min(8)
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(8)
});

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const existing = await findUserByEmail(parsed.data.email);
  if (existing) return res.status(409).json({ error: "Email already exists" });

  const user = await createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    role: parsed.data.role as UserRole,
    passwordHash: await hashPassword(parsed.data.password)
  });

  return res.status(201).json({
    id: user.id,
    email: user.email,
    role: user.role
  });
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const user = await findUserByEmail(parsed.data.email);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return res.status(401).json({ error: "Invalid credentials" });

  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    orgId: user.organizationId ?? null,
    isActive: user.isActive,
    status: user.organizationStatus ?? 'active'
  };

  return res.status(200).json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload)
  });
}

export async function requestPasswordReset(req: Request, res: Response) {
  const parsed = requestPasswordResetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const user = await findUserByEmail(parsed.data.email);
  if (user) {
    await issuePasswordActionToken({
      userId: user.id,
      email: user.email,
      purpose: "password_reset",
      companyId: user.organizationId ?? null,
      recipientName: user.name
    });
  }

  return res.status(200).json({
    message: "If the account exists, a password reset link has been sent."
  });
}

export async function inspectPasswordToken(req: Request, res: Response) {
  const token = req.params.token;
  if (!token) return res.status(400).json({ error: "Missing token" });

  const tokenInfo = await getPasswordTokenInfo(token);
  if (!tokenInfo) {
    return res.status(404).json({ error: "Token is invalid or expired" });
  }

  return res.status(200).json({
    valid: true,
    email: tokenInfo.email,
    purpose: tokenInfo.purpose,
    name: tokenInfo.name,
    companyName: tokenInfo.companyName ?? null,
    expiresAt: tokenInfo.expiresAt
  });
}

export async function completePasswordFlow(req: Request, res: Response) {
  const parsed = completePasswordActionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  try {
    const tokenInfo = await completePasswordAction(parsed.data.token, parsed.data.password);
    return res.status(200).json({
      message: tokenInfo.purpose === "invite_setup" ? "Password set successfully. You can log in now." : "Password reset successfully. You can log in now."
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message ?? "Failed to complete password action" });
  }
}

export async function refreshTokens(req: Request, res: Response) {
  const parsed = refreshTokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  try {
    const payload = jwt.verify(parsed.data.refreshToken, env.JWT_SECRET) as {
      sub: string;
      email: string;
      role: string;
      orgId?: string | null;
      isActive?: boolean;
      status?: string;
      name?: string;
    };

    const tokenPayload = {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      orgId: payload.orgId ?? null
    };

    return res.status(200).json({
      accessToken: signAccessToken(tokenPayload),
      refreshToken: signRefreshToken(tokenPayload)
    });
  } catch {
    return res.status(401).json({ error: "Session expired" });
  }
}
