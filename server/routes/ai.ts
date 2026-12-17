import { Router } from "express";
import { z } from "zod";
import { all, get, parseJson, run } from "../db";
import { ApiError, asyncHandler, intParam, parseBody } from "../utils";
import { rateLimit, requireAuth } from "../auth";
import { aiAsk, aiMode, explainCode, quickCodeHints } from "../ai";
import { analyzeTroubleshooting, findCategory, troubleshootingCategories } from "../data/troubleshooting";
import { awardAchievement, evaluateAchievements } from "../progress";

const router = Router();

// ---------------- AI assistant ----------------
// POST /api/ai/ask  { message, history?: [{role, content}] }
router.post(
  "/ai/ask",
  requireAuth,
  rateLimit("ai-ask", 30, 10 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(
      z.object({
        message: z.string().trim().min(2, "Type a question first").max(3000, "Question is too long (max 3000 characters)"),
        history: z
          .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
          .max(12)
          .optional(),
      }),
      req.body,
    );
    const result = await aiAsk(body.message, body.history ?? []);
    res.json({ ...result, mode: result.mode, configuredMode: aiMode() });
  }),
);

// POST /api/ai/explain-code  { code, line? }
router.post(
  "/ai/explain-code",
  requireAuth,
  rateLimit("ai-code", 80, 10 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(
      z.object({
        code: z.string().min(1, "No code to explain").max(20000),
        line: z.number().int().min(1).max(5000).optional(),
      }),
      req.body,
    );
    const result = await explainCode(body.code, body.line);
    res.json(result);
  }),
);

// ---------------- Troubleshooting centre ----------------
// GET /api/troubleshooting/categories
router.get(
  "/troubleshooting/categories",
  asyncHandler(async (_req, res) => {
    res.json({
      categories: troubleshootingCategories.map((c) => ({
        id: c.id,
        label: c.label,
        icon: c.icon,
        description: c.description,
        questions: c.questions.map((q) => ({ id: q.id, question: q.question, type: q.type, options: q.options, help: q.help })),
      })),
    });
  }),
);

// POST /api/troubleshooting/analyze
router.post(
  "/troubleshooting/analyze",
  requireAuth,
  rateLimit("troubleshoot", 40, 10 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(
      z.object({
        category: z.string().min(2).max(60),
        description: z.string().max(4000).optional().default(""),
        answers: z.record(z.union([z.string().max(120), z.boolean()])).optional().default({}),
        code: z.string().max(20000).optional().default(""),
        screenshotName: z.string().max(200).optional().default(""),
        circuitNotes: z.string().max(2000).optional().default(""),
      }),
      req.body,
    );
    const base = analyzeTroubleshooting(body.category, body.answers, body.description);
    if (!base) throw new ApiError(404, "Unknown troubleshooting category");
    const codeHints = quickCodeHints(body.code);
    const analysis: any = {
      ...base,
      codeHints,
      providedEvidence: {
        description: !!body.description.trim(),
        answers: Object.keys(body.answers).length,
        code: !!body.code.trim(),
        screenshotName: body.screenshotName || null,
        circuitNotes: body.circuitNotes || null,
      },
      evidenceNote:
        "This analysis uses only the answers and text you provided. It is rule-based guidance, not a hardware inspection. Screenshot and circuit images are saved as file names only — the server does not read images.",
    };
    if (codeHints.length > 0) analysis.likelyCauses = [...analysis.likelyCauses, { id: "code-hints", title: "Things noticed in your code", why: "Static checks on the pasted code.", steps: codeHints }];
    if (body.screenshotName) analysis.generalSteps = [...analysis.generalSteps, `Screenshot "${body.screenshotName}" noted. Read the exact error text from it and paste it into the AI assistant for line-by-line help.`];
    const id = run(
      "INSERT INTO troubleshooting_history (user_id, problem_category, description, answers, analysis, status) VALUES (?,?,?,?,?, 'open')",
      req.user!.id,
      body.category,
      body.description,
      JSON.stringify({ ...body.answers, _code: body.code ? body.code.slice(0, 4000) : "", _screenshotName: body.screenshotName || "", _circuitNotes: body.circuitNotes || "" }),
      JSON.stringify(analysis),
    ).lastInsertRowid;
    res.status(201).json({ id, analysis });
  }),
);

// GET /api/troubleshooting/history
router.get(
  "/troubleshooting/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT id, problem_category, description, status, created_at, resolved_at FROM troubleshooting_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", req.user!.id);
    const labelOf = (id: string) => troubleshootingCategories.find((c) => c.id === id)?.label ?? id;
    res.json({
      items: rows.map((r) => ({ id: r.id, category: r.problem_category, categoryLabel: labelOf(r.problem_category), description: r.description, status: r.status, createdAt: r.created_at, resolvedAt: r.resolved_at })),
    });
  }),
);

// GET /api/troubleshooting/history/:id
router.get(
  "/troubleshooting/history/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const row = get<any>("SELECT * FROM troubleshooting_history WHERE id = ?", id);
    if (!row) throw new ApiError(404, "Case not found");
    if (row.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to view this case");
    res.json({ id: row.id, category: row.problem_category, description: row.description, answers: parseJson(row.answers, {}), analysis: parseJson(row.analysis, {}), status: row.status, createdAt: row.created_at, resolvedAt: row.resolved_at });
  }),
);

// PATCH /api/troubleshooting/history/:id  { status }
router.patch(
  "/troubleshooting/history/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const row = get<any>("SELECT * FROM troubleshooting_history WHERE id = ?", id);
    if (!row) throw new ApiError(404, "Case not found");
    if (row.user_id !== req.user!.id) throw new ApiError(403, "You do not have permission to update this case");
    const { status } = parseBody(z.object({ status: z.enum(["open", "resolved", "unresolved"]) }), req.body);
    run("UPDATE troubleshooting_history SET status = ?, resolved_at = ? WHERE id = ?", status, status === "resolved" ? Math.floor(Date.now() / 1000) : null, id);
    const newAchievements: any[] = [];
    if (status === "resolved") {
      const a = awardAchievement(req.user!.id, "problem-solver");
      if (a) newAchievements.push(a);
    }
    newAchievements.push(...evaluateAchievements(req.user!.id));
    res.json({ ok: true, id, status, newAchievements });
  }),
);

// DELETE /api/troubleshooting/history/:id
router.delete(
  "/troubleshooting/history/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const row = get<any>("SELECT user_id FROM troubleshooting_history WHERE id = ?", id);
    if (!row) throw new ApiError(404, "Case not found");
    if (row.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to delete this case");
    run("DELETE FROM troubleshooting_history WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

export { findCategory };
export default router;
