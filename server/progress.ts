import { all, get, run, tx } from "./db";
import { broadcast, todayStr, daysAgoStr } from "./utils";

export function levelFromXp(xp: number) {
  // Level n needs 100 * n * (n - 1) / 2 XP in total: L1=0, L2=100, L3=300, L4=600, L5=1000 ...
  let level = 1;
  while (xp >= 100 * ((level + 1) * level) / 2) level++;
  const currentFloor = (100 * (level - 1) * level) / 2;
  const nextAt = (100 * level * (level + 1)) / 2;
  return { level, currentFloor, nextAt, progress: Math.min(1, (xp - currentFloor) / (nextAt - currentFloor)) };
}

export function skillFromXp(xp: number) {
  if (xp >= 1500) return "expert";
  if (xp >= 700) return "advanced";
  if (xp >= 250) return "intermediate";
  return "beginner";
}

/** Adds XP and updates the daily streak. Does not evaluate achievements (see evaluateAchievements). */
export function addXpAndStreak(userId: number, xp: number, seconds = 0) {
  const today = todayStr();
  const yesterday = daysAgoStr(1);
  tx(() => {
    const profile = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", userId);
    if (!profile) {
      run("INSERT INTO user_profiles (user_id) VALUES (?)", userId);
    }
    const p = get<any>("SELECT * FROM user_profiles WHERE user_id = ?", userId);
    let streak = p.streak || 0;
    if (p.last_active_date !== today) {
      streak = p.last_active_date === yesterday ? streak + 1 : 1;
      run("UPDATE user_profiles SET streak = ?, best_streak = MAX(best_streak, ?), last_active_date = ? WHERE user_id = ?", streak, streak, today, userId);
    }
    if (xp > 0) {
      run("UPDATE user_profiles SET xp = xp + ? WHERE user_id = ?", xp, userId);
      run("UPDATE user_profiles SET skill_level = ? WHERE user_id = ? AND skill_level IN ('beginner','intermediate','advanced','expert')", skillFromXp((p.xp || 0) + xp), userId);
    }
    run(
      "INSERT INTO activity_log (user_id, day, seconds, xp) VALUES (?,?,?,?) ON CONFLICT(user_id, day) DO UPDATE SET seconds = seconds + excluded.seconds, xp = xp + excluded.xp",
      userId,
      today,
      Math.max(0, Math.round(seconds)),
      Math.max(0, Math.round(xp)),
    );
  });
  if (xp > 0) broadcast("leaderboard", { changed: true });
}

export function awardAchievement(userId: number, code: string): { code: string; name: string; xp_reward: number; icon: string } | null {
  const a = get<any>("SELECT * FROM achievements WHERE code = ?", code);
  if (!a) return null;
  const existing = get("SELECT id FROM user_achievements WHERE user_id = ? AND achievement_id = ?", userId, a.id);
  if (existing) return null;
  run("INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)", userId, a.id);
  if (a.xp_reward > 0) {
    const p = get<any>("SELECT xp FROM user_profiles WHERE user_id = ?", userId);
    run("UPDATE user_profiles SET xp = xp + ? WHERE user_id = ?", a.xp_reward, userId);
    run(
      "INSERT INTO activity_log (user_id, day, seconds, xp) VALUES (?,?,0,?) ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp",
      userId,
      todayStr(),
      a.xp_reward,
    );
  }
  return a;
}

/** Checks every achievement condition for this user and awards the new ones. Returns newly earned achievements. */
export function evaluateAchievements(userId: number) {
  const earned: { code: string; name: string; xp_reward: number; icon: string }[] = [];
  const tryAward = (code: string) => {
    const a = awardAchievement(userId, code);
    if (a) earned.push({ code: a.code, name: a.name, xp_reward: a.xp_reward, icon: a.icon });
  };

  const completedLessons = get<{ n: number }>("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND completed = 1", userId)!.n;
  if (completedLessons >= 1) tryAward("first-lesson");
  if (completedLessons >= 10) tryAward("lessons-10");
  if (completedLessons >= 25) tryAward("lessons-25");

  // Any fully completed course?
  const fullCourse = get<any>(
    `SELECT c.id FROM courses c
     WHERE c.published = 1
       AND (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND l.published = 1) > 0
       AND (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND l.published = 1)
         = (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON lp.lesson_id = l.id JOIN modules m ON l.module_id = m.id WHERE m.course_id = c.id AND lp.user_id = ? AND lp.completed = 1)
     LIMIT 1`,
    userId,
  );
  if (fullCourse) tryAward("course-complete");

  const attempts = get<{ n: number }>("SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id = ?", userId)!.n;
  if (attempts >= 1) tryAward("first-quiz");
  const perfect = get<any>("SELECT id FROM quiz_attempts WHERE user_id = ? AND accuracy >= 99.999 AND total > 0 LIMIT 1", userId);
  if (perfect) tryAward("quiz-perfect");
  const mastered = get<{ n: number }>("SELECT COUNT(*) AS n FROM (SELECT quiz_id FROM quiz_attempts WHERE user_id = ? GROUP BY quiz_id HAVING MAX(accuracy) >= 80) t", userId)!.n;
  if (mastered >= 10) tryAward("quiz-master");

  const circuits = get<{ n: number }>("SELECT COUNT(*) AS n FROM circuits WHERE user_id = ?", userId)!.n;
  if (circuits >= 1) tryAward("circuit-first");

  const completedProjects = get<{ n: number }>("SELECT COUNT(*) AS n FROM user_projects WHERE user_id = ? AND status = 'completed'", userId)!.n;
  if (completedProjects >= 1) tryAward("first-project");
  if (completedProjects >= 5) tryAward("projects-5");

  const profile = get<any>("SELECT streak, best_streak FROM user_profiles WHERE user_id = ?", userId);
  const streak = Math.max(profile?.streak || 0, profile?.best_streak || 0);
  // best_streak is kept, so a past 7-day streak still counts (achievements are permanent)
  if (streak >= 3) tryAward("streak-3");
  if (streak >= 7) tryAward("streak-7");

  const code = get<{ n: number }>("SELECT COUNT(*) AS n FROM code_projects WHERE user_id = ?", userId)!.n;
  if (code >= 1) tryAward("first-code");

  const ch = get<{ n: number }>("SELECT COUNT(*) AS n FROM challenge_completions WHERE user_id = ?", userId)!.n;
  if (ch >= 5) tryAward("challenges-5");

  const solved = get<any>("SELECT id FROM troubleshooting_history WHERE user_id = ? AND status = 'resolved' LIMIT 1", userId);
  if (solved) tryAward("problem-solver");

  if (earned.length > 0) broadcast("leaderboard", { changed: true });
  return earned;
}

export function xpForQuiz(accuracyPct: number, totalPoints: number) {
  // 2 XP per earned point; a completed attempt gets at least 5 XP for participation above 50% accuracy.
  const earned = Math.round((accuracyPct / 100) * totalPoints * 2);
  return accuracyPct >= 50 ? Math.max(5, earned) : earned;
}

export function userRank(userId: number) {
  const row = get<any>(
    `SELECT rank FROM (SELECT user_id, RANK() OVER (ORDER BY xp DESC, user_id ASC) AS rank FROM user_profiles) WHERE user_id = ?`,
    userId,
  );
  return row?.rank ?? null;
}

export function streakDays(userId: number) {
  const rows = all<{ day: string }>("SELECT day FROM activity_log WHERE user_id = ? ORDER BY day DESC LIMIT 60", userId);
  return rows.map((r) => r.day);
}
