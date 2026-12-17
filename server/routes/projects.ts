import { Router } from "express";
import { z } from "zod";
import { all, get, parseJson, run } from "../db";
import { ApiError, asyncHandler, intParam, paginate, parseBody } from "../utils";
import { requireAuth } from "../auth";
import { addXpAndStreak, evaluateAchievements } from "../progress";

const router = Router();
const PROJECT_XP = 50;

function findProject(idOrSlug: string) {
  const n = Number(idOrSlug);
  const p = Number.isInteger(n) && n > 0 ? get<any>("SELECT * FROM projects WHERE id = ?", n) : get<any>("SELECT * FROM projects WHERE slug = ?", idOrSlug);
  if (!p) throw new ApiError(404, "Project not found");
  return p;
}

// GET /api/projects
router.get(
  "/projects",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 12, 60);
    const search = String(req.query.search ?? "").trim();
    const difficulty = String(req.query.difficulty ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const where = ["published = 1"];
    const params: any[] = [];
    if (search) {
      where.push("(title LIKE ? OR description LIKE ? OR category LIKE ? OR data LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (difficulty) {
      where.push("difficulty = ?");
      params.push(difficulty);
    }
    if (category) {
      where.push("category = ?");
      params.push(category);
    }
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM projects WHERE ${where.join(" AND ")}`, ...params)!.n;
    const rows = all<any>(`SELECT * FROM projects WHERE ${where.join(" AND ")} ORDER BY CASE difficulty WHEN 'Beginner' THEN 1 WHEN 'Intermediate' THEN 2 ELSE 3 END, id LIMIT ? OFFSET ?`, ...params, limit, offset);
    const items = rows.map((p) => {
      const d = parseJson<any>(p.data, {});
      const saved = req.user ? get<any>("SELECT status, saved_at FROM user_projects WHERE user_id = ? AND project_id = ?", req.user.id, p.id) : null;
      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        description: p.description,
        difficulty: p.difficulty,
        category: p.category,
        componentCount: (d.components ?? []).length,
        stepCount: (d.steps ?? []).length,
        status: saved?.status ?? null,
      };
    });
    const categories = all<{ category: string }>("SELECT DISTINCT category FROM projects WHERE published = 1 ORDER BY category").map((r) => r.category);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit), categories });
  }),
);

// GET /api/projects/saved/mine
router.get(
  "/projects/saved/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = all<any>(
      `SELECT p.id, p.slug, p.title, p.description, p.difficulty, p.category, up.status, up.saved_at
       FROM user_projects up JOIN projects p ON up.project_id = p.id WHERE up.user_id = ? ORDER BY up.saved_at DESC`,
      req.user!.id,
    );
    res.json({ items: rows.map((r) => ({ id: r.id, slug: r.slug, title: r.title, description: r.description, difficulty: r.difficulty, category: r.category, status: r.status, savedAt: r.saved_at })) });
  }),
);

// GET /api/projects/:id
router.get(
  "/projects/:id",
  asyncHandler(async (req, res) => {
    const p = findProject(req.params.id);
    const saved = req.user ? get<any>("SELECT status, saved_at FROM user_projects WHERE user_id = ? AND project_id = ?", req.user.id, p.id) : null;
    const quiz = get<any>("SELECT id, title, time_limit FROM quizzes WHERE slug = ?", `project-${p.slug}`);
    const questionCount = quiz ? get<{ n: number }>("SELECT COUNT(*) AS n FROM questions WHERE quiz_id = ?", quiz.id)!.n : 0;
    const projectData = parseJson<any>(p.data, {});
    delete projectData.quiz; // served separately as a graded quiz without answers
    res.json({
      project: {
        id: p.id,
        slug: p.slug,
        title: p.title,
        description: p.description,
        difficulty: p.difficulty,
        category: p.category,
        data: projectData,
        quiz: quiz && questionCount > 0 ? { id: quiz.id, title: quiz.title, timeLimit: quiz.time_limit, questionCount } : null,
      },
      status: saved?.status ?? null,
    });
  }),
);

// POST /api/projects/save  { projectId, status, seconds }
router.post(
  "/projects/save",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = parseBody(
      z.object({
        projectId: z.number().int().positive(),
        status: z.enum(["saved", "in_progress", "completed"]).default("saved"),
        seconds: z.number().min(0).max(8 * 3600).optional(),
      }),
      req.body,
    );
    const project = get<any>("SELECT * FROM projects WHERE id = ?", body.projectId);
    if (!project) throw new ApiError(404, "Project not found");
    const existing = get<any>("SELECT * FROM user_projects WHERE user_id = ? AND project_id = ?", req.user!.id, body.projectId);
    let xpAwarded = 0;
    if (existing) {
      if (body.status === "completed" && existing.status !== "completed") xpAwarded = PROJECT_XP;
      run("UPDATE user_projects SET status = ?, saved_at = unixepoch() WHERE id = ?", body.status, existing.id);
    } else {
      if (body.status === "completed") xpAwarded = PROJECT_XP;
      run("INSERT INTO user_projects (user_id, project_id, status) VALUES (?,?,?)", req.user!.id, body.projectId, body.status);
    }
    if (xpAwarded > 0 || body.seconds) addXpAndStreak(req.user!.id, xpAwarded, Math.min(body.seconds ?? 0, 3600));
    const newAchievements = evaluateAchievements(req.user!.id);
    res.json({ ok: true, projectId: body.projectId, status: body.status, xpAwarded, newAchievements });
  }),
);

// DELETE /api/projects/:id/save
router.delete(
  "/projects/:id/save",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    run("DELETE FROM user_projects WHERE user_id = ? AND project_id = ?", req.user!.id, id);
    res.json({ ok: true });
  }),
);

export default router;
