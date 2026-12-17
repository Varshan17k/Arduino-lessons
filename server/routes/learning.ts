import { Router } from "express";
import { z } from "zod";
import { all, get, parseJson, run } from "../db";
import { ApiError, asyncHandler, intParam, paginate, parseBody } from "../utils";
import { requireAuth } from "../auth";
import { addXpAndStreak, evaluateAchievements } from "../progress";

const router = Router();
const LESSON_XP = 10;

function findCourse(idOrSlug: string) {
  const n = Number(idOrSlug);
  const course = Number.isInteger(n) && n > 0 ? get<any>("SELECT * FROM courses WHERE id = ?", n) : get<any>("SELECT * FROM courses WHERE slug = ?", idOrSlug);
  if (!course) throw new ApiError(404, "Course not found");
  return course;
}

function courseStats(courseId: number, userId?: number) {
  const row = get<any>(
    `SELECT COUNT(DISTINCT l.id) AS lessonCount, COALESCE(SUM(l.duration), 0) AS duration,
            (SELECT COUNT(*) FROM modules m WHERE m.course_id = ?) AS moduleCount
     FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = ? AND l.published = 1`,
    courseId,
    courseId,
  );
  let completedLessons = 0;
  if (userId) {
    completedLessons = get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM lesson_progress lp JOIN lessons l ON lp.lesson_id = l.id JOIN modules m ON l.module_id = m.id
       WHERE m.course_id = ? AND l.published = 1 AND lp.user_id = ? AND lp.completed = 1`,
      courseId,
      userId,
    )!.n;
  }
  return {
    moduleCount: row.moduleCount ?? 0,
    lessonCount: row.lessonCount ?? 0,
    duration: row.duration ?? 0,
    completedLessons,
    progressPct: row.lessonCount > 0 ? Math.round((completedLessons / row.lessonCount) * 100) : 0,
  };
}

// GET /api/courses
router.get(
  "/courses",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 12, 50);
    const search = String(req.query.search ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const difficulty = String(req.query.difficulty ?? "").trim();
    const where: string[] = ["published = 1"];
    const params: any[] = [];
    if (search) {
      where.push("(title LIKE ? OR description LIKE ? OR category LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category) {
      where.push("category = ?");
      params.push(category);
    }
    if (difficulty) {
      where.push("difficulty = ?");
      params.push(difficulty);
    }
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM courses WHERE ${where.join(" AND ")}`, ...params)!.n;
    const rows = all<any>(`SELECT * FROM courses WHERE ${where.join(" AND ")} ORDER BY level ASC, id ASC LIMIT ? OFFSET ?`, ...params, limit, offset);
    const items = rows.map((c) => {
      const stats = courseStats(c.id, req.user?.id);
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        category: c.category,
        difficulty: c.difficulty,
        level: c.level,
        pathKey: c.path_key,
        accent: c.accent,
        icon: c.icon,
        published: !!c.published,
        ...stats,
      };
    });
    const categories = all<{ category: string }>("SELECT DISTINCT category FROM courses WHERE published = 1 ORDER BY category").map((r) => r.category);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit), categories });
  }),
);

// GET /api/courses/:id  (id or slug) — with modules and lessons
router.get(
  "/courses/:id",
  asyncHandler(async (req, res) => {
    const c = findCourse(req.params.id);
    if (!c.published && req.user?.role !== "admin" && req.user?.role !== "instructor") throw new ApiError(404, "Course not found");
    const modules = all<any>("SELECT * FROM modules WHERE course_id = ? ORDER BY order_index, id", c.id);
    const outModules = modules.map((m) => {
      const lessons = all<any>("SELECT id, title, summary, duration, order_index, published FROM lessons WHERE module_id = ? ORDER BY order_index, id", m.id);
      return {
        id: m.id,
        title: m.title,
        orderIndex: m.order_index,
        lessons: lessons.map((l) => {
          const prog = req.user ? get<any>("SELECT completed, last_accessed_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", req.user.id, l.id) : null;
          const quiz = get<{ id: number; n: number }>("SELECT q.id, (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id) AS n FROM quizzes q WHERE q.lesson_id = ?", l.id);
          return {
            id: l.id,
            title: l.title,
            summary: l.summary,
            duration: l.duration,
            orderIndex: l.order_index,
            published: !!l.published,
            completed: !!prog?.completed,
            lastAccessedAt: prog?.last_accessed_at ?? null,
            quiz: quiz && quiz.n > 0 ? { id: quiz.id, questionCount: quiz.n } : null,
          };
        }),
      };
    });
    res.json({
      course: {
        id: c.id,
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        category: c.category,
        difficulty: c.difficulty,
        level: c.level,
        pathKey: c.path_key,
        accent: c.accent,
        icon: c.icon,
        published: !!c.published,
        ...courseStats(c.id, req.user?.id),
      },
      modules: outModules,
    });
  }),
);

// GET /api/courses/:id/modules
router.get(
  "/courses/:id/modules",
  asyncHandler(async (req, res) => {
    const c = findCourse(req.params.id);
    const modules = all<any>("SELECT * FROM modules WHERE course_id = ? ORDER BY order_index, id", c.id).map((m) => ({
      id: m.id,
      courseId: m.course_id,
      title: m.title,
      orderIndex: m.order_index,
      lessonCount: get<{ n: number }>("SELECT COUNT(*) AS n FROM lessons WHERE module_id = ? AND published = 1", m.id)!.n,
    }));
    res.json({ courseId: c.id, modules });
  }),
);

// GET /api/lessons/:id
router.get(
  "/lessons/:id",
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const l = get<any>("SELECT * FROM lessons WHERE id = ?", id);
    if (!l) throw new ApiError(404, "Lesson not found");
    const mod = get<any>("SELECT * FROM modules WHERE id = ?", l.module_id)!;
    const course = get<any>("SELECT * FROM courses WHERE id = ?", mod.course_id)!;
    if (!l.published && req.user?.role !== "admin" && req.user?.role !== "instructor") throw new ApiError(404, "Lesson not found");

    // Ordered lesson list of the whole course, to compute prev/next
    const ordered = all<any>(
      "SELECT l.id, l.title, m.id AS module_id, m.title AS module_title, m.order_index AS m_order, l.order_index AS l_order FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = ? AND l.published = 1 ORDER BY m.order_index, m.id, l.order_index, l.id",
      course.id,
    );
    const idx = ordered.findIndex((x) => x.id === l.id);
    const prev = idx > 0 ? ordered[idx - 1] : null;
    const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;

    const quiz = get<any>("SELECT id, title, time_limit, difficulty FROM quizzes WHERE lesson_id = ?", l.id);
    const questionCount = quiz ? get<{ n: number }>("SELECT COUNT(*) AS n FROM questions WHERE quiz_id = ?", quiz.id)!.n : 0;
    let progress: any = null;
    if (req.user) {
      run(
        "INSERT INTO lesson_progress (user_id, lesson_id, last_accessed_at) VALUES (?,?,unixepoch()) ON CONFLICT(user_id, lesson_id) DO UPDATE SET last_accessed_at = unixepoch()",
        req.user.id,
        id,
      );
      progress = get<any>("SELECT completed, completed_at, time_spent_sec FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", req.user.id, id);
    }

    const content = parseJson<any>(l.content, {});
    res.json({
      lesson: {
        id: l.id,
        title: l.title,
        summary: l.summary,
        duration: l.duration,
        orderIndex: l.order_index,
        videoUrl: l.video_url || null,
        content,
        module: { id: mod.id, title: mod.title },
        course: { id: course.id, slug: course.slug, title: course.title, accent: course.accent, level: course.level },
        quiz: quiz && questionCount > 0 ? { id: quiz.id, title: quiz.title, timeLimit: quiz.time_limit, questionCount } : null,
        position: { index: idx + 1, total: ordered.length },
        prev: prev ? { id: prev.id, title: prev.title } : null,
        next: next ? { id: next.id, title: next.title } : null,
      },
      progress: { completed: !!progress?.completed, completedAt: progress?.completed_at ?? null },
    });
  }),
);

// POST /api/lessons/:id/complete
router.post(
  "/lessons/:id/complete",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const lesson = get<any>("SELECT * FROM lessons WHERE id = ?", id);
    if (!lesson) throw new ApiError(404, "Lesson not found");
    const body = parseBody(z.object({ seconds: z.number().min(0).max(4 * 3600).optional() }), req.body ?? {});
    const existing = get<any>("SELECT * FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", req.user!.id, id);
    let xpAwarded = 0;
    if (!existing) {
      run("INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at, time_spent_sec, last_accessed_at) VALUES (?,?,1,unixepoch(),?,unixepoch())", req.user!.id, id, body.seconds ?? 0);
      xpAwarded = LESSON_XP;
    } else if (!existing.completed) {
      run("UPDATE lesson_progress SET completed = 1, completed_at = unixepoch(), time_spent_sec = time_spent_sec + ? WHERE id = ?", body.seconds ?? 0, existing.id);
      xpAwarded = LESSON_XP;
    } else if (body.seconds) {
      run("UPDATE lesson_progress SET time_spent_sec = time_spent_sec + ? WHERE id = ?", body.seconds, existing.id);
    }
    if (xpAwarded > 0 || (body.seconds ?? 0) > 0) addXpAndStreak(req.user!.id, xpAwarded, Math.min(body.seconds ?? 0, 1800));
    const newAchievements = evaluateAchievements(req.user!.id);

    const mod = get<any>("SELECT * FROM modules WHERE id = ?", lesson.module_id)!;
    const courseId = mod.course_id;
    const stats = courseStats(courseId, req.user!.id);
    res.json({ ok: true, lessonId: id, completed: true, xpAwarded, newAchievements, courseProgress: stats });
  }),
);

// POST /api/lessons/:id/access  { seconds } — tracks time on a lesson page
router.post(
  "/lessons/:id/access",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const body = parseBody(z.object({ seconds: z.number().min(0).max(600) }), req.body ?? {});
    const lesson = get<any>("SELECT id FROM lessons WHERE id = ?", id);
    if (!lesson) throw new ApiError(404, "Lesson not found");
    if (body.seconds > 0) {
      run(
        "INSERT INTO lesson_progress (user_id, lesson_id, last_accessed_at, time_spent_sec) VALUES (?,?,unixepoch(),?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET last_accessed_at = unixepoch(), time_spent_sec = time_spent_sec + excluded.time_spent_sec",
        req.user!.id,
        id,
        Math.round(body.seconds),
      );
      addXpAndStreak(req.user!.id, 0, body.seconds);
    }
    res.json({ ok: true });
  }),
);

// GET /api/paths — learning paths with per-user progress and next recommendation
router.get(
  "/paths",
  asyncHandler(async (req, res) => {
    const setting = get<{ value: string }>("SELECT value FROM settings WHERE key = 'learning_paths'");
    const paths: any[] = parseJson(setting?.value, []);
    const out = paths.map((p) => {
      const cs = p.courseSlugs
        .map((slug: string) => get<any>("SELECT * FROM courses WHERE slug = ? AND published = 1", slug))
        .filter(Boolean)
        .map((c: any) => ({ id: c.id, slug: c.slug, title: c.title, level: c.level, accent: c.accent, icon: c.icon, ...courseStats(c.id, req.user?.id) }));
      const lessonTotal = cs.reduce((s, c) => s + c.lessonCount, 0);
      const done = cs.reduce((s, c) => s + c.completedLessons, 0);
      return { key: p.key, title: p.title, description: p.description, icon: p.icon, courses: cs, progressPct: lessonTotal ? Math.round((done / lessonTotal) * 100) : 0 };
    });
    res.json({ paths: out });
  }),
);

export { courseStats };
export default router;
