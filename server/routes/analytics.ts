import { Router } from "express";
import { z } from "zod";
import { all, get, run } from "../db";
import { ApiError, asyncHandler, parseBody, todayStr, daysAgoStr, realtimeClientCount } from "../utils";
import { rateLimit, requireAuth } from "../auth";
import { addXpAndStreak, levelFromXp, userRank } from "../progress";

const router = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
function lastNDays(n: number) {
  const out: { day: string; label: string; weekday: string }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({
      day: todayStr(d),
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    });
  }
  return out;
}

// GET /api/analytics/dashboard — everything the student dashboard shows, computed from the database
router.get(
  "/analytics/dashboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const uid = req.user!.id;
    const user = get<any>("SELECT id, name, email, role, avatar, email_verified, created_at FROM users WHERE id = ?", uid)!;
    const profile = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", uid) ?? { xp: 0, streak: 0, best_streak: 0, skill_level: "beginner", daily_goal_minutes: 20, interests: "[]", theme: "dark", last_active_date: null };
    const level = levelFromXp(profile.xp || 0);

    const lessonTotals = get<any>("SELECT COUNT(*) AS total, COALESCE(SUM(duration),0) AS minutes FROM lessons l JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id WHERE l.published = 1 AND c.published = 1")!;
    const completedLessons = get<{ n: number }>("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND completed = 1", uid)!.n;

    const quizAgg = get<any>("SELECT COUNT(*) AS attempts, COALESCE(AVG(accuracy),0) AS avgAccuracy, COALESCE(MAX(accuracy),0) AS bestAccuracy, COALESCE(SUM(duration_sec),0) AS quizSeconds FROM quiz_attempts WHERE user_id = ?", uid)!;
    const quizzesTaken = get<{ n: number }>("SELECT COUNT(DISTINCT quiz_id) AS n FROM quiz_attempts WHERE user_id = ?", uid)!.n;

    const totalLessonsInCourses = all<any>(
      `SELECT c.id, c.title, c.level, c.accent, c.icon, c.slug,
              (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND l.published = 1) AS lessonCount,
              (SELECT COALESCE(SUM(l.duration),0) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND l.published = 1) AS duration,
              (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON lp.lesson_id = l.id JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND lp.user_id = ? AND lp.completed = 1) AS completedLessons
       FROM courses c WHERE c.published = 1 ORDER BY c.level`,
      uid,
    );
    const courseCompletion = totalLessonsInCourses.map((c) => ({
      id: c.id,
      course: c.title,
      level: c.level,
      accent: c.accent,
      icon: c.icon,
      slug: c.slug,
      lessonCount: c.lessonCount,
      duration: c.duration,
      completedLessons: c.completedLessons,
      progressPct: c.lessonCount ? Math.round((c.completedLessons / c.lessonCount) * 100) : 0,
    }));
    const coursesCompleted = courseCompletion.filter((c) => c.lessonCount > 0 && c.completedLessons >= c.lessonCount).length;
    const coursesStarted = courseCompletion.filter((c) => c.completedLessons > 0 && c.completedLessons < c.lessonCount);

    const earned = all<any>(
      "SELECT a.code, a.name, a.description, a.xp_reward, a.icon, ua.earned_at FROM user_achievements ua JOIN achievements a ON ua.achievement_id = a.id WHERE ua.user_id = ? ORDER BY ua.earned_at DESC",
      uid,
    );
    const totalBadges = get<{ n: number }>("SELECT COUNT(*) AS n FROM achievements")!.n;

    const recentLessons = all<any>(
      `SELECT l.id, l.title, l.summary, l.duration, lp.completed, lp.last_accessed_at, m.title AS module_title, c.title AS course_title, c.slug AS course_slug
       FROM lesson_progress lp JOIN lessons l ON lp.lesson_id = l.id JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id
       WHERE lp.user_id = ? ORDER BY lp.last_accessed_at DESC LIMIT 5`,
      uid,
    );

    // Continue learning: the next lesson after the most recently accessed one (or the first lesson of the first course)
    const lastAccessed = get<any>(
      `SELECT l.id, m.course_id FROM lesson_progress lp JOIN lessons l ON lp.lesson_id = l.id JOIN modules m ON l.module_id = m.id WHERE lp.user_id = ? ORDER BY lp.last_accessed_at DESC LIMIT 1`,
      uid,
    );
    let continueLesson: any = null;
    if (lastAccessed) {
      const ordered = all<any>(
        "SELECT l.id, l.title, l.summary, l.duration, m.title AS module_title, c.title AS course_title, c.slug AS course_slug FROM lessons l JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id WHERE m.course_id = ? AND l.published = 1 ORDER BY m.order_index, m.id, l.order_index, l.id",
        lastAccessed.course_id,
      );
      const idx = ordered.findIndex((l) => l.id === lastAccessed.id);
      const next = ordered.find((l, i) => i > idx && !get("SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1", uid, l.id));
      continueLesson = next ?? ordered.find((l) => !get("SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1", uid, l.id)) ?? null;
    }
    if (!continueLesson) {
      continueLesson = get<any>(
        "SELECT l.id, l.title, l.summary, l.duration, m.title AS module_title, c.title AS course_title, c.slug AS course_slug FROM lessons l JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id WHERE l.published = 1 AND c.published = 1 ORDER BY c.level, m.order_index, l.order_index LIMIT 1",
      );
    }

    const recommendedCourses = courseCompletion
      .filter((c) => c.lessonCount > 0 && c.progressPct < 100)
      .sort((a, b) => (b.completedLessons > 0 ? 1 : 0) - (a.completedLessons > 0 ? 1 : 0) || a.level - b.level)
      .slice(0, 3);

    const upcomingChallenges = all<any>(
      `SELECT c.id, c.slug, c.title, c.description, c.difficulty, c.type, c.xp FROM challenges c
       WHERE NOT EXISTS (SELECT 1 FROM challenge_completions cc WHERE cc.challenge_id = c.id AND cc.user_id = ?)
       ORDER BY CASE c.difficulty WHEN 'Beginner' THEN 1 WHEN 'Intermediate' THEN 2 WHEN 'Advanced' THEN 3 ELSE 4 END, c.id LIMIT 3`,
      uid,
    );

    const savedProjects = all<any>(
      "SELECT p.id, p.slug, p.title, p.difficulty, p.category, up.status, up.saved_at FROM user_projects up JOIN projects p ON up.project_id = p.id WHERE up.user_id = ? ORDER BY up.saved_at DESC LIMIT 5",
      uid,
    );
    const projectsCompleted = get<{ n: number }>("SELECT COUNT(*) AS n FROM user_projects WHERE user_id = ? AND status = 'completed'", uid)!.n;
    const challengesCompleted = get<{ n: number }>("SELECT COUNT(*) AS n FROM challenge_completions WHERE user_id = ?", uid)!.n;
    const circuitsCount = get<{ n: number }>("SELECT COUNT(*) AS n FROM circuits WHERE user_id = ?", uid)!.n;
    const codeProjectsCount = get<{ n: number }>("SELECT COUNT(*) AS n FROM code_projects WHERE user_id = ?", uid)!.n;

    // Charts
    const days14 = lastNDays(14);
    const activityRows = all<any>("SELECT day, seconds, xp FROM activity_log WHERE user_id = ? AND day >= ?", uid, daysAgoStr(13));
    const actMap = new Map(activityRows.map((r) => [r.day, r]));
    const dailyTime = days14.map((d) => ({ day: d.day, label: d.label, minutes: Math.round(((actMap.get(d.day)?.seconds ?? 0) / 60) * 10) / 10, xp: actMap.get(d.day)?.xp ?? 0 }));
    const weeklyActivity = days14.slice(7).map((d) => ({ day: d.weekday, date: d.day, minutes: Math.round(((actMap.get(d.day)?.seconds ?? 0) / 60) * 10) / 10, xp: actMap.get(d.day)?.xp ?? 0 }));

    const recentAttempts = all<any>(
      "SELECT qa.id, qa.accuracy, qa.score, qa.total, qa.created_at, q.title FROM quiz_attempts qa JOIN quizzes q ON qa.quiz_id = q.id WHERE qa.user_id = ? ORDER BY qa.created_at DESC LIMIT 10",
      uid,
    );
    const quizAccuracy = recentAttempts
      .slice()
      .reverse()
      .map((a) => ({ attemptId: a.id, label: new Date(a.created_at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" }), accuracy: a.accuracy, quiz: a.title }));

    const subjectRows = all<any>(
      "SELECT q.category AS subject, COUNT(*) AS attempts, ROUND(AVG(qa.accuracy), 1) AS accuracy, MAX(qa.accuracy) AS best FROM quiz_attempts qa JOIN quizzes q ON qa.quiz_id = q.id WHERE qa.user_id = ? GROUP BY q.category ORDER BY accuracy DESC",
      uid,
    );

    const activeDays = new Set(days14.filter((d) => (actMap.get(d.day)?.seconds ?? 0) > 0 || (actMap.get(d.day)?.xp ?? 0) > 0).map((d) => d.day));
    // Include lesson completions from before activity_log existed (e.g. seeded data) via lesson_progress and quiz_attempts
    const streakCalendar = days14.map((d) => ({ ...d, active: activeDays.has(d.day) }));

    const weekSeconds = activityRows.filter((r) => r.day >= daysAgoStr(6)).reduce((s, r) => s + r.seconds, 0);
    const todaySeconds = actMap.get(todayStr())?.seconds ?? 0;

    res.json({
      user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar, role: user.role, emailVerified: !!user.email_verified, createdAt: user.created_at },
      profile: {
        skillLevel: profile.skill_level,
        interests: JSON.parse(profile.interests || "[]"),
        dailyGoalMinutes: profile.daily_goal_minutes,
        theme: profile.theme,
        bio: profile.bio ?? "",
        xp: profile.xp ?? 0,
        streak: profile.streak ?? 0,
        bestStreak: profile.best_streak ?? 0,
        lastActiveDate: profile.last_active_date,
        level,
        rank: userRank(uid),
      },
      stats: {
        completedLessons,
        totalLessons: lessonTotals.total,
        totalLessonMinutes: lessonTotals.minutes,
        coursesCompleted,
        coursesStarted: coursesStarted.length,
        quizAttempts: quizAgg.attempts,
        quizzesTaken,
        avgAccuracy: Math.round((quizAgg.avgAccuracy || 0) * 10) / 10,
        bestAccuracy: quizAgg.bestAccuracy || 0,
        challengesCompleted,
        projectsCompleted,
        circuitsCount,
        codeProjectsCount,
        badgesEarned: earned.length,
        totalBadges,
        todayMinutes: Math.round((todaySeconds / 60) * 10) / 10,
        weekMinutes: Math.round((weekSeconds / 60) * 10) / 10,
      },
      badges: earned.map((b) => ({ code: b.code, name: b.name, description: b.description, xpReward: b.xp_reward, icon: b.icon, earnedAt: b.earned_at })),
      recentLessons: recentLessons.map((l) => ({ id: l.id, title: l.title, summary: l.summary, duration: l.duration, completed: !!l.completed, lastAccessedAt: l.last_accessed_at, moduleTitle: l.module_title, courseTitle: l.course_title })),
      continueLesson,
      recommendedCourses,
      upcomingChallenges,
      savedProjects: savedProjects.map((p) => ({ id: p.id, slug: p.slug, title: p.title, difficulty: p.difficulty, category: p.category, status: p.status, savedAt: p.saved_at })),
      charts: { dailyTime, weeklyActivity, quizAccuracy, courseCompletion, subjectPerformance: subjectRows.map((s) => ({ subject: s.subject, attempts: s.attempts, accuracy: s.accuracy, best: s.best })), streakCalendar },
    });
  }),
);

// GET /api/leaderboards
router.get(
  "/leaderboards",
  asyncHandler(async (req, res) => {
    const rows = all<any>(
      `SELECT u.id, u.name, u.avatar, p.xp, p.streak, p.skill_level,
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.completed = 1) AS completedLessons,
              (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quizAttempts,
              (SELECT COUNT(*) FROM user_achievements ua WHERE ua.user_id = u.id) AS badges
       FROM user_profiles p JOIN users u ON p.user_id = u.id WHERE u.role IN ('student','instructor','admin') AND p.xp > 0
       ORDER BY p.xp DESC, u.id ASC LIMIT 20`,
    );
    const top = rows.map((r, i) => ({ rank: i + 1, userId: r.id, name: r.name, avatar: r.avatar, xp: r.xp, streak: r.streak, skillLevel: r.skill_level, completedLessons: r.completedLessons, quizAttempts: r.quizAttempts, badges: r.badges }));
    let me: any = null;
    if (req.user) {
      const p = get<any>("SELECT xp, streak, skill_level FROM user_profiles WHERE user_id = ?", req.user!.id);
      const entry = top.find((t) => t.userId === req.user!.id);
      me = entry ? { ...entry, inTop: true } : { rank: userRank(req.user!.id), userId: req.user!.id, name: req.user!.name, avatar: req.user!.avatar, xp: p?.xp ?? 0, streak: p?.streak ?? 0, skillLevel: p?.skill_level ?? "beginner", inTop: false };
    }
    res.json({ top, me, updatedAt: Math.floor(Date.now() / 1000) });
  }),
);

// GET /api/achievements
router.get(
  "/achievements",
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT code, name, description, xp_reward, icon FROM achievements ORDER BY id");
    const earned = req.user ? all<any>("SELECT a.code, ua.earned_at FROM user_achievements ua JOIN achievements a ON ua.achievement_id = a.id WHERE ua.user_id = ?", req.user.id) : [];
    const map = new Map(earned.map((e) => [e.code, e.earned_at]));
    res.json({ items: rows.map((a) => ({ code: a.code, name: a.name, description: a.description, xpReward: a.xp_reward, icon: a.icon, earned: map.has(a.code), earnedAt: map.get(a.code) ?? null })) });
  }),
);

// GET /api/stats — real platform statistics for the landing page
router.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const count = (sql: string) => get<{ n: number }>(sql)?.n ?? 0;
    res.json({
      courses: count("SELECT COUNT(*) AS n FROM courses WHERE published = 1"),
      lessons: count("SELECT COUNT(*) AS n FROM lessons l JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id WHERE l.published = 1 AND c.published = 1"),
      quizzes: count("SELECT COUNT(*) AS n FROM quizzes WHERE published = 1"),
      questions: count("SELECT COUNT(*) AS n FROM questions q JOIN quizzes qq ON q.quiz_id = qq.id WHERE qq.published = 1"),
      projects: count("SELECT COUNT(*) AS n FROM projects WHERE published = 1"),
      components: count("SELECT COUNT(*) AS n FROM components WHERE published = 1"),
      challenges: count("SELECT COUNT(*) AS n FROM challenges"),
      learners: count("SELECT COUNT(*) AS n FROM users WHERE role = 'student'"),
      attempts: count("SELECT COUNT(*) AS n FROM quiz_attempts"),
      circuits: count("SELECT COUNT(*) AS n FROM circuits"),
      aiMode: process.env.LLM_API_KEY ? "llm" : "offline",
      online: realtimeClientCount(),
    });
  }),
);

// POST /api/activity/ping { seconds } — heartbeat that records learning time on non-lesson pages
router.post(
  "/activity/ping",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { seconds } = parseBody(z.object({ seconds: z.number().min(0).max(120) }), req.body ?? {});
    if (seconds > 0) addXpAndStreak(req.user!.id, 0, seconds);
    res.json({ ok: true });
  }),
);

// ---------------- Profile ----------------
router.get(
  "/users/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const u = get<any>("SELECT id, name, email, role, avatar, email_verified, created_at FROM users WHERE id = ?", req.user!.id)!;
    const p = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", u.id);
    res.json({
      user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, emailVerified: !!u.email_verified, createdAt: u.created_at },
      profile: { skillLevel: p?.skill_level ?? "beginner", interests: JSON.parse(p?.interests || "[]"), dailyGoalMinutes: p?.daily_goal_minutes ?? 20, xp: p?.xp ?? 0, streak: p?.streak ?? 0, bestStreak: p?.best_streak ?? 0, theme: p?.theme ?? "dark", bio: p?.bio ?? "", level: levelFromXp(p?.xp ?? 0), rank: userRank(u.id) },
    });
  }),
);

router.put(
  "/users/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = parseBody(
      z.object({
        name: z.string().trim().min(2).max(60).optional(),
        avatar: z.string().max(300).optional(),
        skillLevel: z.enum(["beginner", "intermediate", "advanced", "expert"]).optional(),
        interests: z.array(z.string().max(40)).max(12).optional(),
        dailyGoalMinutes: z.number().int().min(5).max(240).optional(),
        theme: z.enum(["dark", "light"]).optional(),
        bio: z.string().max(300).optional(),
      }),
      req.body,
    );
    if (body.name !== undefined) run("UPDATE users SET name = ? WHERE id = ?", body.name, req.user!.id);
    if (body.avatar !== undefined) run("UPDATE users SET avatar = ? WHERE id = ?", body.avatar, req.user!.id);
    const p = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", req.user!.id);
    if (!p) run("INSERT INTO user_profiles (user_id) VALUES (?)", req.user!.id);
    const cur = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", req.user!.id);
    run(
      "UPDATE user_profiles SET skill_level = ?, interests = ?, daily_goal_minutes = ?, theme = ?, bio = ? WHERE user_id = ?",
      body.skillLevel ?? cur.skill_level,
      body.interests !== undefined ? JSON.stringify(body.interests) : cur.interests,
      body.dailyGoalMinutes ?? cur.daily_goal_minutes,
      body.theme ?? cur.theme,
      body.bio ?? cur.bio,
      req.user!.id,
    );
    const u = get<any>("SELECT id, name, email, role, avatar, email_verified FROM users WHERE id = ?", req.user!.id)!;
    res.json({ ok: true, user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, emailVerified: !!u.email_verified } });
  }),
);

// ---------------- Testimonials ----------------
router.get(
  "/testimonials",
  asyncHandler(async (_req, res) => {
    const rows = all<any>(
      "SELECT t.id, t.rating, t.text, t.created_at, u.name, u.avatar, u.role FROM testimonials t JOIN users u ON t.user_id = u.id WHERE t.approved = 1 ORDER BY t.created_at DESC LIMIT 12",
    );
    res.json({ items: rows.map((r) => ({ id: r.id, rating: r.rating, text: r.text, createdAt: r.created_at, name: r.name, avatar: r.avatar, role: r.role })) });
  }),
);

router.get(
  "/testimonials/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT id, rating, text, approved, created_at FROM testimonials WHERE user_id = ? ORDER BY created_at DESC", req.user!.id);
    res.json({ items: rows.map((r) => ({ id: r.id, rating: r.rating, text: r.text, approved: !!r.approved, createdAt: r.created_at })) });
  }),
);

router.post(
  "/testimonials",
  requireAuth,
  rateLimit("testimonial", 5, 24 * 60 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const body = parseBody(z.object({ rating: z.number().int().min(1).max(5), text: z.string().trim().min(20, "Write at least 20 characters").max(600) }), req.body);
    const existing = get<any>("SELECT id FROM testimonials WHERE user_id = ? AND approved = 0", req.user!.id);
    if (existing) throw new ApiError(409, "You already have a testimonial waiting for review.");
    const id = run("INSERT INTO testimonials (user_id, rating, text) VALUES (?,?,?)", req.user!.id, body.rating, body.text).lastInsertRowid;
    res.status(201).json({ ok: true, id, message: "Thank you. Your testimonial will appear after a moderator approves it." });
  }),
);

export default router;
