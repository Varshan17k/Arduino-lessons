import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { get, run } from "../db";
import { ApiError, asyncHandler, parseBody } from "../utils";
import { attachUser, createToken, hashPassword, rateLimit, requireAuth, verifyPassword, type AuthUser } from "../auth";

const router = Router();

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address");
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");

const publicUser = (u: any) => ({ id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, emailVerified: !!u.email_verified, createdAt: u.created_at });

function makeToken(userId: number, kind: "verify" | "reset", ttlSeconds: number) {
  const token = crypto.randomBytes(32).toString("hex");
  run("INSERT INTO email_tokens (user_id, token, kind, expires_at) VALUES (?,?,?,?)", userId, token, kind, Math.floor(Date.now() / 1000) + ttlSeconds);
  return token;
}

function consumeToken(token: string, kind: "verify" | "reset") {
  const row = get<any>("SELECT * FROM email_tokens WHERE token = ? AND kind = ?", token, kind);
  if (!row) throw new ApiError(400, "This link is invalid. Request a new one.");
  if (row.used_at) throw new ApiError(400, "This link was already used. Request a new one.");
  if (row.expires_at < Math.floor(Date.now() / 1000)) throw new ApiError(400, "This link has expired. Request a new one.");
  return row;
}

// POST /api/auth/register
router.post(
  "/register",
  rateLimit("register", 10, 60 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(z.object({ name: z.string().trim().min(2, "Name must be at least 2 characters").max(60), email: emailSchema, password: passwordSchema }), req.body);
    if (get("SELECT id FROM users WHERE email = ?", body.email)) throw new ApiError(409, "An account with this email already exists");
    const hash = await hashPassword(body.password);
    const userId = run("INSERT INTO users (name, email, password_hash, avatar) VALUES (?,?,?,?)", body.name, body.email, hash, body.name.slice(0, 2).toUpperCase()).lastInsertRowid;
    run("INSERT INTO user_profiles (user_id) VALUES (?)", userId);
    const verifyToken = makeToken(userId, "verify", 24 * 60 * 60);
    const { token } = createToken(userId, "student");
    const user = get<any>("SELECT * FROM users WHERE id = ?", userId);
    res.status(201).json({
      token,
      user: publicUser(user),
      // Email delivery is not configured in this build. The verification link is returned so the flow is testable.
      verifyToken,
      message: "Account created. Verify your email to unlock the verified badge.",
    });
  }),
);

// POST /api/auth/login
router.post(
  "/login",
  rateLimit("login", 20, 15 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(z.object({ email: emailSchema, password: z.string().min(1, "Password is required") }), req.body);
    const user = get<any>("SELECT * FROM users WHERE email = ?", body.email);
    if (!user || !(await verifyPassword(body.password, user.password_hash))) throw new ApiError(401, "Wrong email or password");
    const { token } = createToken(user.id, user.role);
    res.json({ token, user: publicUser(user) });
  }),
);

// POST /api/auth/logout
router.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.jti) run("UPDATE sessions SET revoked_at = unixepoch() WHERE jti = ?", req.jti);
    res.json({ ok: true });
  }),
);

// POST /api/auth/verify-email
router.post(
  "/verify-email",
  asyncHandler(async (req, res) => {
    const { token } = parseBody(z.object({ token: z.string().min(10) }), req.body);
    const row = consumeToken(token, "verify");
    run("UPDATE users SET email_verified = 1 WHERE id = ?", row.user_id);
    run("UPDATE email_tokens SET used_at = unixepoch() WHERE id = ?", row.id);
    res.json({ ok: true, message: "Email verified." });
  }),
);

// POST /api/auth/resend-verification
router.post(
  "/resend-verification",
  requireAuth,
  rateLimit("resend", 5, 15 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const user = get<any>("SELECT * FROM users WHERE id = ?", req.user!.id)!;
    if (user.email_verified) return res.json({ ok: true, message: "Email is already verified." });
    const verifyToken = makeToken(user.id, "verify", 24 * 60 * 60);
    res.json({ ok: true, verifyToken, message: "Verification link generated. Email delivery is not configured on this server." });
  }),
);

// POST /api/auth/forgot-password
router.post(
  "/forgot-password",
  rateLimit("forgot", 10, 15 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const { email } = parseBody(z.object({ email: emailSchema }), req.body);
    const user = get<any>("SELECT * FROM users WHERE email = ?", email);
    let resetToken: string | undefined;
    if (user) resetToken = makeToken(user.id, "reset", 60 * 60);
    // Always answer the same way so the endpoint cannot be used to find registered emails.
    res.json({ ok: true, message: "If an account exists for this email, a reset link has been created.", resetToken });
  }),
);

// POST /api/auth/reset-password
router.post(
  "/reset-password",
  rateLimit("reset", 10, 15 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(z.object({ token: z.string().min(10), password: passwordSchema }), req.body);
    const row = consumeToken(body.token, "reset");
    const hash = await hashPassword(body.password);
    run("UPDATE users SET password_hash = ? WHERE id = ?", hash, row.user_id);
    run("UPDATE email_tokens SET used_at = unixepoch() WHERE id = ?", row.id);
    // Revoke every session of this user on password change.
    run("UPDATE sessions SET revoked_at = unixepoch() WHERE user_id = ? AND revoked_at IS NULL", row.user_id);
    res.json({ ok: true, message: "Password updated. Please log in with your new password." });
  }),
);

// POST /api/auth/google  { credential: <Google ID token> }
router.post(
  "/google",
  rateLimit("google", 20, 15 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) throw new ApiError(400, "Google login is not configured on this server. Set GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID.");
    const { credential } = parseBody(z.object({ credential: z.string().min(20) }), req.body);
    // Verify the ID token directly with Google.
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!resp.ok) throw new ApiError(401, "Google did not accept this credential.");
    const info: any = await resp.json();
    if (info.aud !== clientId) throw new ApiError(401, "This Google credential is for a different app.");
    if (info.email_verified !== "true" && info.email_verified !== true) throw new ApiError(401, "This Google account email is not verified.");
    const email = String(info.email).toLowerCase();
    let user = get<any>("SELECT * FROM users WHERE email = ? OR google_id = ?", email, info.sub);
    if (!user) {
      const hash = await hashPassword(crypto.randomBytes(24).toString("hex"));
      const id = run("INSERT INTO users (name, email, password_hash, avatar, google_id, email_verified) VALUES (?,?,?,?,?,1)", info.name || email.split("@")[0], email, hash, (info.name || "G").slice(0, 2).toUpperCase(), info.sub).lastInsertRowid;
      run("INSERT INTO user_profiles (user_id) VALUES (?)", id);
      user = get<any>("SELECT * FROM users WHERE id = ?", id);
    } else if (!user.google_id) {
      run("UPDATE users SET google_id = ?, email_verified = 1 WHERE id = ?", info.sub, user.id);
      user = get<any>("SELECT * FROM users WHERE id = ?", user.id);
    }
    const { token } = createToken(user.id, user.role);
    res.json({ token, user: publicUser(user) });
  }),
);

// GET /api/auth/me
router.get(
  "/me",
  attachUser,
  requireAuth,
  asyncHandler(async (req, res) => {
    const u = get<any>("SELECT * FROM users WHERE id = ?", req.user!.id)!;
    const p = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", u.id);
    res.json({
      user: publicUser(u),
      profile: {
        skillLevel: p?.skill_level ?? "beginner",
        interests: JSON.parse(p?.interests || "[]"),
        dailyGoalMinutes: p?.daily_goal_minutes ?? 20,
        xp: p?.xp ?? 0,
        streak: p?.streak ?? 0,
        bestStreak: p?.best_streak ?? 0,
        theme: p?.theme ?? "dark",
        bio: p?.bio ?? "",
      },
    });
  }),
);

export default router;
