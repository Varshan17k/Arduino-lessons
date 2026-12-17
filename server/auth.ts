import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { get, run } from "./db";

export const JWT_SECRET = process.env.JWT_SECRET || "dev-only-insecure-secret-change-me";
const TOKEN_TTL = 60 * 60 * 24 * 7; // 7 days

export type Role = "student" | "instructor" | "admin";
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  avatar: string;
  email_verified: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      jti?: string;
    }
  }
}

const b64u = (buf: Buffer | string) =>
  Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromB64u = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

function sign(data: string) {
  return b64u(crypto.createHmac("sha256", JWT_SECRET).update(data).digest());
}

export async function hashPassword(pw: string) {
  return Bun.password.hash(pw, { algorithm: "argon2id" });
}
export async function verifyPassword(pw: string, hash: string) {
  try {
    return await Bun.password.verify(pw, hash);
  } catch {
    return false;
  }
}

export function createToken(userId: number, role: Role) {
  const jti = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  const exp = now + TOKEN_TTL;
  run("INSERT INTO sessions (jti, user_id, expires_at) VALUES (?, ?, ?)", jti, userId, exp);
  const header = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64u(JSON.stringify({ sub: userId, role, jti, iat: now, exp }));
  const sig = sign(`${header}.${payload}`);
  return { token: `${header}.${payload}.${sig}`, expiresAt: exp };
}

export function verifyToken(token: string): { sub: number; role: Role; jti: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const expected = sign(`${parts[0]}.${parts[1]}`);
  const a = Buffer.from(expected);
  const b = Buffer.from(parts[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload: any;
  try {
    payload = JSON.parse(fromB64u(parts[1]).toString("utf8"));
  } catch {
    return null;
  }
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  const session = get<any>("SELECT * FROM sessions WHERE jti = ?", payload.jti);
  if (!session || session.revoked_at) return null;
  return { sub: payload.sub, role: payload.role, jti: payload.jti };
}

/** Attaches req.user when a valid Bearer token is present. Does not reject. */
export function attachUser(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = get<AuthUser>(
        "SELECT id, name, email, role, avatar, email_verified FROM users WHERE id = ?",
        payload.sub,
      );
      if (user) {
        req.user = user;
        req.jti = payload.jti;
      }
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Authentication required" });
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "You do not have permission for this action" });
    next();
  };
}

/** Simple in-memory sliding-window rate limiter keyed by user id or IP. */
const buckets = new Map<string, number[]>();
export function rateLimit(name: string, limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${name}:${req.user?.id ?? req.ip ?? "anon"}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= limit) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return res.status(429).json({ error: "Too many requests. Please slow down and try again later." });
    }
    hits.push(now);
    buckets.set(key, hits);
    next();
  };
}
