import { Router } from "express";
import { z } from "zod";
import { all, get, run, tx } from "../db";
import { ApiError, asyncHandler, intParam, paginate, parseBody } from "../utils";
import { requireAuth } from "../auth";
import { gradeAnswer, publicQuestion, type StoredQuestion } from "../grade";
import { addXpAndStreak, evaluateAchievements, xpForQuiz } from "../progress";

const router = Router();

function findQuiz(idOrSlug: string, allowUnpublished = false) {
  // Friendly alias used by the frontend for the skill assessment.
  if (idOrSlug === "assessment") idOrSlug = "skill-assessment";
  const n = Number(idOrSlug);
  const quiz = Number.isInteger(n) && n > 0 ? get<any>("SELECT * FROM quizzes WHERE id = ?", n) : get<any>("SELECT * FROM quizzes WHERE slug = ?", idOrSlug);
  if (!quiz || (!quiz.published && !allowUnpublished)) throw new ApiError(404, "Quiz not found");
  return quiz;
}

// GET /api/quizzes
router.get(
  "/quizzes",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 12, 60);
    const search = String(req.query.search ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const difficulty = String(req.query.difficulty ?? "").trim();
    const lessonId = req.query.lessonId ? Number(req.query.lessonId) : null;
    const where: string[] = ["q.published = 1"];
    const params: any[] = [];
    if (search) {
      where.push("(q.title LIKE ? OR q.description LIKE ? OR q.category LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category) {
      where.push("q.category = ?");
      params.push(category);
    }
    if (difficulty) {
      where.push("q.difficulty = ?");
      params.push(difficulty);
    }
    if (lessonId) {
      where.push("q.lesson_id = ?");
      params.push(lessonId);
    }
    if (req.query.hideLessonQuizzes === "1") where.push("q.lesson_id IS NULL");
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM quizzes q WHERE ${where.join(" AND ")}`, ...params)!.n;
    const rows = all<any>(
      `SELECT q.*, (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id) AS questionCount,
              (SELECT COALESCE(SUM(points),0) FROM questions qq WHERE qq.quiz_id = q.id) AS totalPoints
       FROM quizzes q WHERE ${where.join(" AND ")} ORDER BY (q.lesson_id IS NOT NULL), q.id LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset,
    );
    const items = rows
      .filter((q) => q.questionCount > 0)
      .map((q) => {
        let best: any = null;
        let attempts = 0;
        if (req.user) {
          best = get<any>("SELECT MAX(accuracy) AS best FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?", req.user.id, q.id);
          attempts = get<{ n: number }>("SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?", req.user.id, q.id)!.n;
        }
        return {
          id: q.id,
          slug: q.slug,
          title: q.title,
          description: q.description,
          category: q.category,
          difficulty: q.difficulty,
          timeLimit: q.time_limit,
          lessonId: q.lesson_id,
          questionCount: q.questionCount,
          totalPoints: q.totalPoints,
          bestAccuracy: best?.best ?? null,
          attempts,
        };
      });
    const categories = all<{ category: string }>("SELECT DISTINCT category FROM quizzes WHERE published = 1 ORDER BY category").map((r) => r.category);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit), categories });
  }),
);

// GET /api/quizzes/:id  — quiz with public questions (answers stripped)
router.get(
  "/quizzes/:id",
  asyncHandler(async (req, res) => {
    const quiz = findQuiz(req.params.id, req.user?.role === "admin" || req.user?.role === "instructor");
    let questions = all<StoredQuestion & { order_index?: number }>("SELECT * FROM questions WHERE quiz_id = ? ORDER BY id", quiz.id);
    if (typeof req.query.only === "string" && req.query.only.trim()) {
      const ids = req.query.only.split(",").map(Number).filter((n) => Number.isInteger(n));
      questions = questions.filter((q) => ids.includes(q.id));
    } else if (req.query.shuffle === "1") {
      questions = [...questions].sort(() => Math.random() - 0.5);
    }
    if (typeof req.query.count === "string") {
      const count = Math.max(1, Math.min(questions.length, Number(req.query.count) || questions.length));
      questions = [...questions].sort(() => Math.random() - 0.5).slice(0, count);
    }
    res.json({
      quiz: {
        id: quiz.id,
        slug: quiz.slug,
        title: quiz.title,
        description: quiz.description,
        category: quiz.category,
        difficulty: quiz.difficulty,
        timeLimit: quiz.time_limit,
        lessonId: quiz.lesson_id,
        questionCount: questions.length,
      },
      questions: questions.map(publicQuestion),
    });
  }),
);

function buildReview(q: StoredQuestion, submitted: unknown) {
  const graded = gradeAnswer(q, submitted);
  let data: any = {};
  try {
    data = JSON.parse(q.data || "{}");
  } catch {
    data = {};
  }
  return {
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    code: q.code || undefined,
    options: data.options ?? undefined,
    pairs: q.type === "match" ? data.pairs ?? undefined : undefined,
    why: data.why ?? undefined,
    yourAnswer: submitted ?? null,
    correct: graded.correct,
    correctAnswer: graded.correctAnswer,
    earned: graded.earned,
    points: graded.points,
    explanation: q.explanation,
  };
}

// POST /api/quizzes/:id/submit
router.post(
  "/quizzes/:id/submit",
  requireAuth,
  asyncHandler(async (req, res) => {
    const quiz = findQuiz(req.params.id);
    const body = parseBody(
      z.object({
        answers: z.array(z.object({ questionId: z.number().int(), answer: z.any() })).min(1, "No answers submitted"),
        durationSec: z.number().min(0).max(24 * 3600).optional(),
        mode: z.enum(["practice", "exam", "retry"]).optional(),
      }),
      req.body,
    );
    const questions = all<StoredQuestion>("SELECT * FROM questions WHERE quiz_id = ? ORDER BY id", quiz.id);
    if (questions.length === 0) throw new ApiError(400, "This quiz has no questions yet");
    const qmap = new Map(questions.map((q) => [q.id, q]));
    const answerMap = new Map<number, unknown>();
    for (const a of body.answers) {
      if (!qmap.has(a.questionId)) throw new ApiError(400, "An answer refers to a question that is not part of this quiz");
      answerMap.set(a.questionId, a.answer);
    }

    let score = 0;
    let total = 0;
    const review: any[] = [];
    for (const q of questions) {
      // Only questions that were part of the attempt (e.g. a retry subset) count towards the total.
      if (typeof req.query.full !== "string" && body.answers.length < questions.length && !answerMap.has(q.id)) continue;
      const submitted = answerMap.has(q.id) ? answerMap.get(q.id) : null;
      const r = buildReview(q, submitted);
      total += q.points;
      score += r.earned;
      review.push(r);
    }
    const accuracy = total > 0 ? Math.round((score / total) * 10000) / 100 : 0;
    const durationSec = Math.round(body.durationSec ?? 0);
    const mode = body.mode ?? "practice";
    const attemptId = tx(() => {
      return run(
        "INSERT INTO quiz_attempts (user_id, quiz_id, score, total, accuracy, duration_sec, mode, answers) VALUES (?,?,?,?,?,?,?,?)",
        req.user!.id,
        quiz.id,
        score,
        total,
        accuracy,
        durationSec,
        mode,
        JSON.stringify(review.map((r) => ({ questionId: r.id, answer: r.yourAnswer, correct: r.correct, earned: r.earned }))),
      ).lastInsertRowid;
    });
    const xp = xpForQuiz(accuracy, total);
    addXpAndStreak(req.user!.id, xp, Math.min(durationSec, 3600));
    const newAchievements = evaluateAchievements(req.user!.id);

    res.status(201).json({
      attempt: { id: attemptId, quizId: quiz.id, quizTitle: quiz.title, score, total, accuracy, durationSec, mode, createdAt: Math.floor(Date.now() / 1000), xpAwarded: xp },
      review,
      wrongQuestionIds: review.filter((r) => !r.correct).map((r) => r.id),
      newAchievements,
    });
  }),
);

// GET /api/quizzes/:id/attempts — the current user's attempts for one quiz
router.get(
  "/quizzes/:id/attempts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const quiz = findQuiz(req.params.id, true);
    const attempts = all<any>("SELECT id, score, total, accuracy, duration_sec, mode, created_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ? ORDER BY created_at DESC LIMIT 50", req.user!.id, quiz.id).map((a) => ({
      id: a.id,
      score: a.score,
      total: a.total,
      accuracy: a.accuracy,
      durationSec: a.duration_sec,
      mode: a.mode,
      createdAt: a.created_at,
    }));
    res.json({ quizId: quiz.id, attempts });
  }),
);

// GET /api/quiz-attempts/:id — full review of one attempt (owner or admin)
router.get(
  "/quiz-attempts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const attempt = get<any>("SELECT * FROM quiz_attempts WHERE id = ?", id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    if (attempt.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to view this attempt");
    const quiz = get<any>("SELECT id, title, category, difficulty FROM quizzes WHERE id = ?", attempt.quiz_id);
    const stored: { questionId: number; answer: unknown; correct: boolean; earned: number }[] = JSON.parse(attempt.answers || "[]");
    const review = stored
      .map((s) => {
        const q = get<StoredQuestion>("SELECT * FROM questions WHERE id = ?", s.questionId);
        if (!q) return null;
        return buildReview(q, s.answer);
      })
      .filter(Boolean);
    res.json({
      attempt: {
        id: attempt.id,
        quizId: attempt.quiz_id,
        quizTitle: quiz?.title ?? "Deleted quiz",
        category: quiz?.category ?? "",
        score: attempt.score,
        total: attempt.total,
        accuracy: attempt.accuracy,
        durationSec: attempt.duration_sec,
        mode: attempt.mode,
        createdAt: attempt.created_at,
      },
      review,
    });
  }),
);

export default router;
