import { Router, type Request } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { all, get, parseJson, run } from "../db";
import { ApiError, asyncHandler, intParam, paginate, parseBody } from "../utils";
import { requireRole } from "../auth";
import { broadcast } from "../utils";

const router = Router();

// Every admin route needs a staff role. Instructors manage content; admins also manage users, settings and moderation.
router.use("/admin", requireRole("admin", "instructor"));
const adminOnly = requireRole("admin");
const contentEditor = requireRole("admin", "instructor");

function assertCanEditContent(req: Request) {
  if (req.user?.role !== "admin" && req.user?.role !== "instructor") throw new ApiError(403, "You do not have permission for this action");
}

// ---------------- Overview ----------------
router.get(
  "/admin/stats",
  asyncHandler(async (_req, res) => {
    const count = (sql: string) => get<{ n: number }>(sql)?.n ?? 0;
    res.json({
      users: count("SELECT COUNT(*) AS n FROM users"),
      students: count("SELECT COUNT(*) AS n FROM users WHERE role = 'student'"),
      instructors: count("SELECT COUNT(*) AS n FROM users WHERE role = 'instructor'"),
      admins: count("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"),
      courses: count("SELECT COUNT(*) AS n FROM courses"),
      publishedCourses: count("SELECT COUNT(*) AS n FROM courses WHERE published = 1"),
      modules: count("SELECT COUNT(*) AS n FROM modules"),
      lessons: count("SELECT COUNT(*) AS n FROM lessons"),
      publishedLessons: count("SELECT COUNT(*) AS n FROM lessons WHERE published = 1"),
      quizzes: count("SELECT COUNT(*) AS n FROM quizzes"),
      questions: count("SELECT COUNT(*) AS n FROM questions"),
      attempts: count("SELECT COUNT(*) AS n FROM quiz_attempts"),
      avgAccuracy: Math.round((get<{ v: number }>("SELECT COALESCE(AVG(accuracy),0) AS v FROM quiz_attempts")?.v ?? 0) * 10) / 10,
      projects: count("SELECT COUNT(*) AS n FROM projects"),
      components: count("SELECT COUNT(*) AS n FROM components"),
      challenges: count("SELECT COUNT(*) AS n FROM challenges"),
      challengeCompletions: count("SELECT COUNT(*) AS n FROM challenge_completions"),
      circuits: count("SELECT COUNT(*) AS n FROM circuits"),
      codeProjects: count("SELECT COUNT(*) AS n FROM code_projects"),
      testimonialsPending: count("SELECT COUNT(*) AS n FROM testimonials WHERE approved = 0"),
      troubleshootingCases: count("SELECT COUNT(*) AS n FROM troubleshooting_history"),
      dailyActive: all<any>("SELECT day, COUNT(DISTINCT user_id) AS users, SUM(seconds) AS seconds FROM activity_log WHERE day >= date('now', '-13 day') GROUP BY day ORDER BY day"),
      topQuizzes: all<any>("SELECT q.title, COUNT(*) AS attempts, ROUND(AVG(qa.accuracy),1) AS avgAccuracy FROM quiz_attempts qa JOIN quizzes q ON qa.quiz_id = q.id GROUP BY qa.quiz_id ORDER BY attempts DESC LIMIT 5"),
    });
  }),
);

// ---------------- Users ----------------
router.get(
  "/admin/users",
  adminOnly,
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 20, 100);
    const search = String(req.query.search ?? "").trim();
    const role = String(req.query.role ?? "").trim();
    const where: string[] = ["1=1"];
    const params: any[] = [];
    if (search) {
      where.push("(u.name LIKE ? OR u.email LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }
    if (role) {
      where.push("u.role = ?");
      params.push(role);
    }
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM users u WHERE ${where.join(" AND ")}`, ...params)!.n;
    const rows = all<any>(
      `SELECT u.id, u.name, u.email, u.role, u.avatar, u.email_verified, u.created_at,
              COALESCE(p.xp,0) AS xp, COALESCE(p.streak,0) AS streak, COALESCE(p.skill_level,'beginner') AS skill_level, p.last_active_date,
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.completed = 1) AS completedLessons,
              (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quizAttempts
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE ${where.join(" AND ")} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset,
    );
    res.json({ items: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, emailVerified: !!u.email_verified, createdAt: u.created_at, xp: u.xp, streak: u.streak, skillLevel: u.skill_level, lastActiveDate: u.last_active_date, completedLessons: u.completedLessons, quizAttempts: u.quizAttempts })), page, limit, total, pages: Math.ceil(total / limit) });
  }),
);

router.patch(
  "/admin/users/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const { role } = parseBody(z.object({ role: z.enum(["student", "instructor", "admin"]) }), req.body);
    const target = get<any>("SELECT id, role FROM users WHERE id = ?", id);
    if (!target) throw new ApiError(404, "User not found");
    if (id === req.user!.id && role !== "admin") throw new ApiError(400, "You cannot remove your own admin role");
    run("UPDATE users SET role = ? WHERE id = ?", role, id);
    res.json({ ok: true, id, role });
  }),
);

router.delete(
  "/admin/users/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (id === req.user!.id) throw new ApiError(400, "You cannot delete your own account here");
    const target = get<any>("SELECT id FROM users WHERE id = ?", id);
    if (!target) throw new ApiError(404, "User not found");
    run("DELETE FROM users WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// GET /admin/students/progress
router.get(
  "/admin/students/progress",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 20, 100);
    const total = get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'student'")!.n;
    const rows = all<any>(
      `SELECT u.id, u.name, u.email, u.avatar,
              COALESCE(p.xp,0) AS xp, COALESCE(p.streak,0) AS streak, COALESCE(p.skill_level,'beginner') AS skillLevel, p.last_active_date AS lastActive,
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.completed = 1) AS completedLessons,
              (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quizAttempts,
              (SELECT COALESCE(ROUND(AVG(qa.accuracy),1),0) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS avgAccuracy,
              (SELECT COUNT(*) FROM user_projects up WHERE up.user_id = u.id AND up.status = 'completed') AS projectsCompleted,
              (SELECT COUNT(*) FROM circuits c WHERE c.user_id = u.id) AS circuits,
              (SELECT COUNT(*) FROM challenge_completions cc WHERE cc.user_id = u.id) AS challengesCompleted
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE u.role = 'student' ORDER BY p.xp DESC NULLS LAST, u.id LIMIT ? OFFSET ?`,
      limit,
      offset,
    );
    res.json({ items: rows, page, limit, total, pages: Math.ceil(total / limit) });
  }),
);

// ---------------- Courses ----------------
const courseSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers and hyphens").max(80).optional(),
  title: z.string().trim().min(3).max(120),
  subtitle: z.string().max(160).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().max(60).optional(),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  level: z.number().int().min(1).max(20).optional(),
  pathKey: z.string().max(40).optional(),
  accent: z.string().max(20).optional(),
  icon: z.string().max(40).optional(),
  published: z.boolean().optional(),
});

router.get(
  "/admin/courses",
  asyncHandler(async (_req, res) => {
    const rows = all<any>(
      `SELECT c.*, (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id) AS moduleCount,
              (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id) AS lessonCount
       FROM courses c ORDER BY c.level, c.id`,
    );
    res.json({ items: rows.map((c) => ({ id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle, description: c.description, category: c.category, difficulty: c.difficulty, level: c.level, pathKey: c.path_key, accent: c.accent, icon: c.icon, published: !!c.published, moduleCount: c.moduleCount, lessonCount: c.lessonCount })) });
  }),
);

router.post(
  "/admin/courses",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(courseSchema, req.body);
    if (!b.slug) throw new ApiError(400, "Slug is required");
    if (get("SELECT id FROM courses WHERE slug = ?", b.slug)) throw new ApiError(409, "A course with this slug already exists");
    const id = run(
      "INSERT INTO courses (slug, title, subtitle, description, category, difficulty, level, path_key, accent, icon, published, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      b.slug,
      b.title,
      b.subtitle ?? "",
      b.description ?? "",
      b.category ?? "Arduino",
      b.difficulty ?? "Beginner",
      b.level ?? 1,
      b.pathKey ?? "",
      b.accent ?? "blue",
      b.icon ?? "Cpu",
      b.published === false ? 0 : 1,
      req.user!.id,
    ).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/courses/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const c = get<any>("SELECT * FROM courses WHERE id = ?", id);
    if (!c) throw new ApiError(404, "Course not found");
    const b = parseBody(courseSchema.partial(), req.body);
    run(
      "UPDATE courses SET title=?, subtitle=?, description=?, category=?, difficulty=?, level=?, path_key=?, accent=?, icon=?, published=? WHERE id=?",
      b.title ?? c.title,
      b.subtitle ?? c.subtitle,
      b.description ?? c.description,
      b.category ?? c.category,
      b.difficulty ?? c.difficulty,
      b.level ?? c.level,
      b.pathKey ?? c.path_key,
      b.accent ?? c.accent,
      b.icon ?? c.icon,
      b.published === undefined ? c.published : b.published ? 1 : 0,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/courses/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM courses WHERE id = ?", id)) throw new ApiError(404, "Course not found");
    run("DELETE FROM courses WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Modules ----------------
router.get(
  "/admin/modules",
  asyncHandler(async (req, res) => {
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;
    const where = courseId ? "WHERE m.course_id = ?" : "WHERE 1=1";
    const params = courseId ? [courseId] : [];
    const rows = all<any>(
      `SELECT m.id, m.course_id, m.title, m.order_index, (SELECT COUNT(*) FROM lessons l WHERE l.module_id = m.id) AS lessonCount FROM modules m ${where} ORDER BY m.course_id, m.order_index, m.id`,
      ...params,
    );
    res.json({ items: rows.map((m) => ({ id: m.id, courseId: m.course_id, title: m.title, orderIndex: m.order_index, lessonCount: m.lessonCount })) });
  }),
);

router.post(
  "/admin/modules",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(z.object({ courseId: z.number().int().positive(), title: z.string().trim().min(2).max(120), orderIndex: z.number().int().min(0).optional() }), req.body);
    if (!get("SELECT id FROM courses WHERE id = ?", b.courseId)) throw new ApiError(404, "Course not found");
    const next = (get<{ m: number }>("SELECT COALESCE(MAX(order_index),0) AS m FROM modules WHERE course_id = ?", b.courseId)?.m ?? 0) + 1;
    const id = run("INSERT INTO modules (course_id, title, order_index) VALUES (?,?,?)", b.courseId, b.title, b.orderIndex ?? next).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/modules/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const m = get<any>("SELECT * FROM modules WHERE id = ?", id);
    if (!m) throw new ApiError(404, "Module not found");
    const b = parseBody(z.object({ title: z.string().trim().min(2).max(120).optional(), orderIndex: z.number().int().min(0).optional() }), req.body);
    run("UPDATE modules SET title = ?, order_index = ? WHERE id = ?", b.title ?? m.title, b.orderIndex ?? m.order_index, id);
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/modules/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM modules WHERE id = ?", id)) throw new ApiError(404, "Module not found");
    run("DELETE FROM modules WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Lessons ----------------
router.get(
  "/admin/lessons",
  asyncHandler(async (req, res) => {
    const moduleId = req.query.moduleId ? Number(req.query.moduleId) : null;
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;
    const where: string[] = ["1=1"];
    const params: any[] = [];
    if (moduleId) { where.push("l.module_id = ?"); params.push(moduleId); }
    if (courseId) { where.push("m.course_id = ?"); params.push(courseId); }
    const rows = all<any>(
      `SELECT l.id, l.module_id, l.title, l.summary, l.duration, l.order_index, l.published, m.course_id FROM lessons l JOIN modules m ON l.module_id = m.id WHERE ${where.join(" AND ")} ORDER BY m.course_id, l.module_id, l.order_index, l.id`,
      ...params,
    );
    res.json({ items: rows.map((l) => ({ id: l.id, moduleId: l.module_id, courseId: l.course_id, title: l.title, summary: l.summary, duration: l.duration, orderIndex: l.order_index, published: !!l.published })) });
  }),
);

const lessonSchema = z.object({
  moduleId: z.number().int().positive().optional(),
  title: z.string().trim().min(2).max(160),
  summary: z.string().max(400).optional(),
  content: z.union([z.string().max(200000), z.record(z.any())]).optional(),
  duration: z.number().int().min(1).max(600).optional(),
  orderIndex: z.number().int().min(0).optional(),
  videoUrl: z.string().max(500).optional(),
  published: z.boolean().optional(),
});

router.post(
  "/admin/lessons",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(lessonSchema, req.body);
    if (!b.moduleId) throw new ApiError(400, "moduleId is required");
    if (!get("SELECT id FROM modules WHERE id = ?", b.moduleId)) throw new ApiError(404, "Module not found");
    const next = (get<{ m: number }>("SELECT COALESCE(MAX(order_index),0) AS m FROM lessons WHERE module_id = ?", b.moduleId)?.m ?? 0) + 1;
    const content = typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? { sections: [] });
    if (typeof b.content !== "string") JSON.parse(content);
    const id = run(
      "INSERT INTO lessons (module_id, title, summary, content, duration, order_index, video_url, published) VALUES (?,?,?,?,?,?,?,?)",
      b.moduleId,
      b.title,
      b.summary ?? "",
      content,
      b.duration ?? 10,
      b.orderIndex ?? next,
      b.videoUrl ?? "",
      b.published === false ? 0 : 1,
    ).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/lessons/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const l = get<any>("SELECT * FROM lessons WHERE id = ?", id);
    if (!l) throw new ApiError(404, "Lesson not found");
    const b = parseBody(lessonSchema.partial(), req.body);
    let content = l.content;
    if (b.content !== undefined) {
      content = typeof b.content === "string" ? b.content : JSON.stringify(b.content);
      try {
        JSON.parse(content);
      } catch {
        throw new ApiError(400, "Lesson content must be valid JSON");
      }
    }
    run(
      "UPDATE lessons SET title=?, summary=?, content=?, duration=?, order_index=?, video_url=?, published=? WHERE id=?",
      b.title ?? l.title,
      b.summary ?? l.summary,
      content,
      b.duration ?? l.duration,
      b.orderIndex ?? l.order_index,
      b.videoUrl ?? l.video_url,
      b.published === undefined ? l.published : b.published ? 1 : 0,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/lessons/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM lessons WHERE id = ?", id)) throw new ApiError(404, "Lesson not found");
    run("DELETE FROM lessons WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Quizzes and questions ----------------
router.get(
  "/admin/quizzes",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 30, 100);
    const search = String(req.query.search ?? "").trim();
    const where = search ? "(q.title LIKE ? OR q.category LIKE ?)" : "1=1";
    const params = search ? [`%${search}%`, `%${search}%`] : [];
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM quizzes q WHERE ${where}`, ...params)!.n;
    const rows = all<any>(
      `SELECT q.*, (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id) AS questionCount FROM quizzes q WHERE ${where} ORDER BY q.id DESC LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset,
    );
    res.json({ items: rows.map((q) => ({ id: q.id, slug: q.slug, title: q.title, description: q.description, category: q.category, difficulty: q.difficulty, timeLimit: q.time_limit, lessonId: q.lesson_id, published: !!q.published, questionCount: q.questionCount })), page, limit, total, pages: Math.ceil(total / limit) });
  }),
);

const quizSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(100),
  title: z.string().trim().min(3).max(160),
  description: z.string().max(1000).optional(),
  category: z.string().max(60).optional(),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced", "Expert"]).optional(),
  timeLimit: z.number().int().min(0).max(7200).optional(),
  lessonId: z.number().int().positive().nullable().optional(),
  published: z.boolean().optional(),
});

router.post(
  "/admin/quizzes",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(quizSchema, req.body);
    if (get("SELECT id FROM quizzes WHERE slug = ?", b.slug)) throw new ApiError(409, "A quiz with this slug already exists");
    const id = run(
      "INSERT INTO quizzes (slug, title, description, category, difficulty, time_limit, lesson_id, published) VALUES (?,?,?,?,?,?,?,?)",
      b.slug,
      b.title,
      b.description ?? "",
      b.category ?? "Electronics basics",
      b.difficulty ?? "Beginner",
      b.timeLimit ?? 0,
      b.lessonId ?? null,
      b.published === false ? 0 : 1,
    ).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/quizzes/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const q = get<any>("SELECT * FROM quizzes WHERE id = ?", id);
    if (!q) throw new ApiError(404, "Quiz not found");
    const b = parseBody(quizSchema.partial(), req.body);
    run(
      "UPDATE quizzes SET title=?, description=?, category=?, difficulty=?, time_limit=?, published=? WHERE id=?",
      b.title ?? q.title,
      b.description ?? q.description,
      b.category ?? q.category,
      b.difficulty ?? q.difficulty,
      b.timeLimit ?? q.time_limit,
      b.published === undefined ? q.published : b.published ? 1 : 0,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/quizzes/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM quizzes WHERE id = ?", id)) throw new ApiError(404, "Quiz not found");
    run("DELETE FROM quizzes WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

router.get(
  "/admin/quizzes/:id/questions",
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM quizzes WHERE id = ?", id)) throw new ApiError(404, "Quiz not found");
    const rows = all<any>("SELECT * FROM questions WHERE quiz_id = ? ORDER BY id", id);
    res.json({ items: rows.map((q) => ({ id: q.id, quizId: q.quiz_id, type: q.type, prompt: q.prompt, data: parseJson(q.data, {}), code: q.code, explanation: q.explanation, difficulty: q.difficulty, points: q.points })) });
  }),
);

const questionSchema = z.object({
  quizId: z.number().int().positive(),
  type: z.enum(["mcq", "multi", "tf", "fill", "match", "identify", "output", "error", "pin", "troubleshoot"]),
  prompt: z.string().trim().min(3).max(1000),
  options: z.array(z.string().max(300)).max(8).optional(),
  answer: z.union([z.number().int(), z.array(z.number().int()), z.boolean(), z.string().max(200), z.array(z.string().max(200))]).optional(),
  pairs: z.array(z.tuple([z.string().max(200), z.string().max(200)])).max(8).optional(),
  code: z.string().max(4000).optional(),
  explanation: z.string().max(2000).optional(),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced", "Expert"]).optional(),
  points: z.number().int().min(1).max(20).optional(),
});

function validateQuestionPayload(b: z.infer<typeof questionSchema>) {
  if (["mcq", "output", "error", "identify", "pin", "troubleshoot"].includes(b.type)) {
    if (!b.options || b.options.length < 2) throw new ApiError(400, "This question type needs at least 2 options");
    if (typeof b.answer !== "number" || b.answer < 0 || b.answer >= b.options.length) throw new ApiError(400, "The answer must be the index of one of the options");
  }
  if (b.type === "multi") {
    if (!b.options || b.options.length < 2) throw new ApiError(400, "Multiple-select needs at least 2 options");
    if (!Array.isArray(b.answer) || b.answer.length === 0 || !b.answer.every((i) => typeof i === "number" && i >= 0 && i < b.options!.length)) throw new ApiError(400, "The answer must be a non-empty list of valid option indices");
  }
  if (b.type === "tf" && typeof b.answer !== "boolean") throw new ApiError(400, "True/false questions need a boolean answer");
  if (b.type === "fill" && !(typeof b.answer === "string" && b.answer.trim()) && !(Array.isArray(b.answer) && b.answer.length)) throw new ApiError(400, "Fill-in-the-blank needs an accepted answer text");
  if (b.type === "match") {
    if (!b.pairs || b.pairs.length < 2) throw new ApiError(400, "Matching questions need at least 2 pairs");
  }
}

router.post(
  "/admin/questions",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(questionSchema, req.body);
    if (!get("SELECT id FROM quizzes WHERE id = ?", b.quizId)) throw new ApiError(404, "Quiz not found");
    validateQuestionPayload(b);
    const data = JSON.stringify({ options: b.options, answer: b.answer, pairs: b.pairs });
    const id = run(
      "INSERT INTO questions (quiz_id, type, prompt, data, code, explanation, difficulty, points) VALUES (?,?,?,?,?,?,?,?)",
      b.quizId,
      b.type,
      b.prompt,
      data,
      b.code ?? "",
      b.explanation ?? "",
      b.difficulty ?? "Beginner",
      b.points ?? 1,
    ).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/questions/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const q = get<any>("SELECT * FROM questions WHERE id = ?", id);
    if (!q) throw new ApiError(404, "Question not found");
    const cur = parseJson<any>(q.data, {});
    const b = parseBody(questionSchema.partial(), req.body);
    const merged = {
      quizId: b.quizId ?? q.quiz_id,
      type: (b.type ?? q.type) as any,
      prompt: b.prompt ?? q.prompt,
      options: b.options ?? cur.options,
      answer: b.answer !== undefined ? b.answer : cur.answer,
      pairs: b.pairs ?? cur.pairs,
      code: b.code ?? q.code,
      explanation: b.explanation ?? q.explanation,
      difficulty: b.difficulty ?? q.difficulty,
      points: b.points ?? q.points,
    };
    validateQuestionPayload(merged);
    run(
      "UPDATE questions SET type=?, prompt=?, data=?, code=?, explanation=?, difficulty=?, points=? WHERE id=?",
      merged.type,
      merged.prompt,
      JSON.stringify({ options: merged.options, answer: merged.answer, pairs: merged.pairs }),
      merged.code,
      merged.explanation,
      merged.difficulty,
      merged.points,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/questions/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM questions WHERE id = ?", id)) throw new ApiError(404, "Question not found");
    run("DELETE FROM questions WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Projects ----------------
const projectSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(100),
  title: z.string().trim().min(3).max(160),
  description: z.string().max(1000).optional(),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  category: z.string().max(60).optional(),
  data: z.record(z.any()),
  published: z.boolean().optional(),
});

router.get(
  "/admin/projects",
  asyncHandler(async (_req, res) => {
    const rows = all<any>("SELECT id, slug, title, description, difficulty, category, published FROM projects ORDER BY id");
    res.json({ items: rows.map((p) => ({ ...p, published: !!p.published })) });
  }),
);

router.post(
  "/admin/projects",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(projectSchema, req.body);
    if (get("SELECT id FROM projects WHERE slug = ?", b.slug)) throw new ApiError(409, "A project with this slug already exists");
    const id = run("INSERT INTO projects (slug, title, description, difficulty, category, data, published) VALUES (?,?,?,?,?,?,?)", b.slug, b.title, b.description ?? "", b.difficulty ?? "Beginner", b.category ?? "General", JSON.stringify(b.data), b.published === false ? 0 : 1).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/projects/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const p = get<any>("SELECT * FROM projects WHERE id = ?", id);
    if (!p) throw new ApiError(404, "Project not found");
    const b = parseBody(projectSchema.partial(), req.body);
    run(
      "UPDATE projects SET title=?, description=?, difficulty=?, category=?, data=?, published=? WHERE id=?",
      b.title ?? p.title,
      b.description ?? p.description,
      b.difficulty ?? p.difficulty,
      b.category ?? p.category,
      b.data !== undefined ? JSON.stringify(b.data) : p.data,
      b.published === undefined ? p.published : b.published ? 1 : 0,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/projects/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM projects WHERE id = ?", id)) throw new ApiError(404, "Project not found");
    run("DELETE FROM projects WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Components ----------------
const componentSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(100),
  name: z.string().trim().min(2).max(120),
  category: z.string().max(60).optional(),
  partNumber: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  datasheetUrl: z.string().max(500).optional(),
  data: z.record(z.any()).optional(),
  published: z.boolean().optional(),
});

router.get(
  "/admin/components",
  asyncHandler(async (_req, res) => {
    const rows = all<any>("SELECT id, slug, name, category, part_number, description, datasheet_url, published FROM components ORDER BY name");
    res.json({ items: rows.map((c) => ({ id: c.id, slug: c.slug, name: c.name, category: c.category, partNumber: c.part_number, description: c.description, datasheetUrl: c.datasheet_url, published: !!c.published })) });
  }),
);

router.post(
  "/admin/components",
  contentEditor,
  asyncHandler(async (req, res) => {
    const b = parseBody(componentSchema, req.body);
    if (get("SELECT id FROM components WHERE slug = ?", b.slug)) throw new ApiError(409, "A component with this slug already exists");
    const id = run("INSERT INTO components (slug, name, category, part_number, description, datasheet_url, data, published) VALUES (?,?,?,?,?,?,?,?)", b.slug, b.name, b.category ?? "General", b.partNumber ?? "", b.description ?? "", b.datasheetUrl ?? "", JSON.stringify({ kind: "component", ...(b.data ?? {}) }), b.published === false ? 0 : 1).lastInsertRowid;
    res.status(201).json({ ok: true, id });
  }),
);

router.put(
  "/admin/components/:id",
  contentEditor,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const c = get<any>("SELECT * FROM components WHERE id = ?", id);
    if (!c) throw new ApiError(404, "Component not found");
    const b = parseBody(componentSchema.partial(), req.body);
    run(
      "UPDATE components SET name=?, category=?, part_number=?, description=?, datasheet_url=?, data=?, published=? WHERE id=?",
      b.name ?? c.name,
      b.category ?? c.category,
      b.partNumber ?? c.part_number,
      b.description ?? c.description,
      b.datasheetUrl ?? c.datasheet_url,
      b.data !== undefined ? JSON.stringify({ kind: "component", ...b.data }) : c.data,
      b.published === undefined ? c.published : b.published ? 1 : 0,
      id,
    );
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/admin/components/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    if (!get("SELECT id FROM components WHERE id = ?", id)) throw new ApiError(404, "Component not found");
    run("DELETE FROM components WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Testimonials ----------------
router.get(
  "/admin/testimonials",
  asyncHandler(async (_req, res) => {
    const rows = all<any>("SELECT t.id, t.rating, t.text, t.approved, t.created_at, u.name, u.email FROM testimonials t JOIN users u ON t.user_id = u.id ORDER BY t.approved ASC, t.created_at DESC");
    res.json({ items: rows.map((r) => ({ id: r.id, rating: r.rating, text: r.text, approved: !!r.approved, createdAt: r.created_at, name: r.name, email: r.email })) });
  }),
);

router.patch(
  "/admin/testimonials/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const { approved } = parseBody(z.object({ approved: z.boolean() }), req.body);
    if (!get("SELECT id FROM testimonials WHERE id = ?", id)) throw new ApiError(404, "Testimonial not found");
    run("UPDATE testimonials SET approved = ? WHERE id = ?", approved ? 1 : 0, id);
    broadcast("landing", { testimonialsChanged: true });
    res.json({ ok: true });
  }),
);

router.delete(
  "/admin/testimonials/:id",
  adminOnly,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    run("DELETE FROM testimonials WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Settings ----------------
router.get(
  "/admin/settings",
  adminOnly,
  asyncHandler(async (_req, res) => {
    const rows = all<any>("SELECT key, value FROM settings");
    const out: Record<string, any> = {};
    for (const r of rows) out[r.key] = parseJson(r.value, r.value);
    res.json({ settings: out, aiMode: process.env.LLM_API_KEY ? "llm" : "offline", emailConfigured: false, storage: "local (server/uploads)" });
  }),
);

router.put(
  "/admin/settings",
  adminOnly,
  asyncHandler(async (req, res) => {
    const b = parseBody(z.object({ key: z.string().min(2).max(60), value: z.any() }), req.body);
    if (b.key === "ai_mode") throw new ApiError(400, "ai_mode is controlled by the LLM_API_KEY environment variable");
    run("INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", b.key, typeof b.value === "string" ? b.value : JSON.stringify(b.value));
    res.json({ ok: true });
  }),
);

// ---------------- Image upload (diagrams, thumbnails) ----------------
const UPLOAD_DIR = path.join(import.meta.dir, "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

router.post(
  "/admin/upload",
  contentEditor,
  (req, res, next) => {
    const ct = (req.headers["content-type"] || "").split(";")[0].trim();
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(ct)) return res.status(415).json({ error: "Only PNG, JPEG, WebP and GIF images are accepted" });
    next();
  },
  // 2 MB limit enforced by express.raw in index.ts for image content types
  asyncHandler(async (req, res) => {
    const buf = req.body as Buffer;
    if (!Buffer.isBuffer(buf) || buf.length === 0) throw new ApiError(400, "Empty upload");
    if (buf.length > 2 * 1024 * 1024) throw new ApiError(413, "Image is larger than 2 MB");
    const ct = (req.headers["content-type"] || "").split(";")[0].trim();
    const magicOk =
      (ct === "image/png" && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
      (ct === "image/jpeg" && buf[0] === 0xff && buf[1] === 0xd8) ||
      (ct === "image/gif" && buf.subarray(0, 4).toString("ascii") === "GIF8") ||
      (ct === "image/webp" && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP");
    if (!magicOk) throw new ApiError(400, "The file content does not match its image type");
    const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" }[ct]!;
    const filename = `${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
    res.status(201).json({ ok: true, url: `/uploads/${filename}` });
  }),
);

export default router;
