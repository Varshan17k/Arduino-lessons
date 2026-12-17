/**
 * Seed script: creates accounts, the full curriculum (7 courses), lesson quizzes, the quiz bank,
 * projects (with project quizzes), the component knowledge base, achievements and challenges.
 * Idempotent: existing rows (matched by slug/email/code) are kept; missing rows are inserted.
 * Run: bun run seed   (from the repo root)
 */
import { db, get, run, tx } from "./db";
import { hashPassword } from "./auth";
import { courses, learningPaths } from "./data/curriculum";
import { components, sensorModules } from "./data/components";
import type { ComponentInput, QuestionInput } from "./data/types";
import { quizzes } from "./data/quizzes";
import { projectsBeginner } from "./data/projects-beginner";
import { projectsIntermediate } from "./data/projects-intermediate";
import { projectsAdvanced } from "./data/projects-advanced";
import { achievements, challenges } from "./data/gamification";

const data = (q: QuestionInput) => JSON.stringify({ options: q.options, answer: q.answer, pairs: q.pairs, why: q.why });

function insertQuestion(quizId: number, q: QuestionInput, points = 1) {
  run(
    "INSERT INTO questions (quiz_id, type, prompt, data, code, explanation, difficulty, points) VALUES (?,?,?,?,?,?,?,?)",
    quizId,
    q.type,
    q.prompt,
    data(q),
    q.code || "",
    q.explanation || "",
    q.difficulty || "Beginner",
    q.points ?? points,
  );
}

function upsertQuiz(input: { slug: string; title: string; description: string; category: string; difficulty: string; timeLimit?: number; lessonId?: number | null; questions: QuestionInput[] }): number {
  const existing = get<{ id: number }>("SELECT id FROM quizzes WHERE slug = ?", input.slug);
  let id: number;
  if (existing) {
    id = existing.id;
    run("UPDATE quizzes SET title=?, description=?, category=?, difficulty=?, time_limit=?, lesson_id=? WHERE id=?", input.title, input.description, input.category, input.difficulty, input.timeLimit ?? 0, input.lessonId ?? null, id);
  } else {
    id = run(
      "INSERT INTO quizzes (slug, title, description, category, difficulty, time_limit, lesson_id) VALUES (?,?,?,?,?,?,?)",
      input.slug,
      input.title,
      input.description,
      input.category,
      input.difficulty,
      input.timeLimit ?? 0,
      input.lessonId ?? null,
    ).lastInsertRowid;
  }
  const count = get<{ n: number }>("SELECT COUNT(*) AS n FROM questions WHERE quiz_id = ?", id)!.n;
  if (count === 0) input.questions.forEach((q, i) => insertQuestion(id, q, 1));
  return id;
}

export async function seed() {
  console.log("Seeding Arduino Academy database...");
  const now = Math.floor(Date.now() / 1000);

  // ---------- users ----------
  const users: { name: string; email: string; pass: string; role: string; avatar: string }[] = [
    { name: "Platform Admin", email: "admin@arduino.academy", pass: "Admin1234!", role: "admin", avatar: "AD" },
    { name: "Course Instructor", email: "instructor@arduino.academy", pass: "Teach1234!", role: "instructor", avatar: "IN" },
    { name: "Demo Student", email: "student@arduino.academy", pass: "Learn1234!", role: "student", avatar: "DS" },
  ];
  for (const u of users) {
    const existing = get("SELECT id FROM users WHERE email = ?", u.email);
    if (!existing) {
      const hash = await hashPassword(u.pass);
      const id = run("INSERT INTO users (name, email, password_hash, role, avatar, email_verified, created_at) VALUES (?,?,?,?,?,1,?)", u.name, u.email, hash, u.role, u.avatar, now).lastInsertRowid;
      run("INSERT OR IGNORE INTO user_profiles (user_id, skill_level, interests) VALUES (?,?,?)", id, "beginner", JSON.stringify(["Arduino", "Sensors"]));
    }
  }
  const adminId = get<{ id: number }>("SELECT id FROM users WHERE email = ?", "admin@arduino.academy")!.id;
  const instructorId = get<{ id: number }>("SELECT id FROM users WHERE email = ?", "instructor@arduino.academy")!.id;

  // ---------- curriculum ----------
  let lessonCount = 0;
  let quizCount = 0;
  let modulesCreated = 0;
  for (const course of courses) {
    let courseId: number;
    const existing = get<{ id: number }>("SELECT id FROM courses WHERE slug = ?", course.slug);
    const courseFields = [course.title, course.subtitle, course.description, course.category, course.difficulty, course.level, course.pathKey, course.accent, course.icon, 1, instructorId] as const;
    if (existing) {
      courseId = existing.id;
      run("UPDATE courses SET title=?, subtitle=?, description=?, category=?, difficulty=?, level=?, path_key=?, accent=?, icon=?, published=?, created_by=? WHERE id=?", ...courseFields, courseId);
    } else {
      courseId = run(
        "INSERT INTO courses (title, subtitle, description, category, difficulty, level, path_key, accent, icon, published, created_by, slug) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        ...courseFields,
        course.slug,
      ).lastInsertRowid;
    }

    let moduleOrder = 0;
    for (const mod of course.modules) {
      moduleOrder++;
      let moduleId: number;
      const exMod = get<{ id: number }>("SELECT id FROM modules WHERE course_id = ? AND title = ?", courseId, mod.title);
      if (exMod) {
        moduleId = exMod.id;
        run("UPDATE modules SET order_index = ? WHERE id = ?", moduleOrder, moduleId);
      } else {
        moduleId = run("INSERT INTO modules (course_id, title, order_index) VALUES (?,?,?)", courseId, mod.title, moduleOrder).lastInsertRowid;
        modulesCreated++;
      }

      let lessonOrder = 0;
      for (const lesson of mod.lessons) {
        lessonOrder++;
        lessonCount++;
        const content = JSON.stringify({
          sections: lesson.sections,
          code: lesson.code,
          expectedOutput: lesson.expectedOutput,
          activity: lesson.activity,
          simulated: lesson.simulated,
        });
        const summary = lesson.summary;
        const duration = lesson.duration;
        let lessonId: number;
        const exLesson = get<{ id: number }>("SELECT id FROM lessons WHERE module_id = ? AND title = ?", moduleId, lesson.title);
        if (exLesson) {
          lessonId = exLesson.id;
          run("UPDATE lessons SET summary=?, content=?, duration=?, order_index=? WHERE id=?", summary, content, duration, lessonOrder, lessonId);
        } else {
          lessonId = run(
            "INSERT INTO lessons (module_id, title, summary, content, duration, order_index, published) VALUES (?,?,?,?,?,?,1)",
            moduleId,
            lesson.title,
            summary,
            content,
            duration,
            lessonOrder,
          ).lastInsertRowid;
        }
        if (lesson.quiz && lesson.quiz.length > 0) {
          upsertQuiz({
            slug: `lesson-${course.slug}-${lessonId}`,
            title: `${lesson.title} — Quick Check`,
            description: `Check your understanding of "${lesson.title}".`,
            category: course.category === "Arduino" ? "Arduino basics" : course.category === "Electronics" ? "Components" : course.category,
            difficulty: course.difficulty,
            lessonId,
            questions: lesson.quiz,
          });
          quizCount++;
        }
      }
    }
  }
  console.log(`  courses: ${courses.length}, modules created: ${modulesCreated}, lessons: ${lessonCount}, lesson quizzes: ${quizCount}`);

  // ---------- quiz bank ----------
  for (const q of quizzes) {
    upsertQuiz({ slug: q.slug, title: q.title, description: q.description, category: q.category, difficulty: q.difficulty, timeLimit: q.timeLimit, questions: q.questions });
  }
  console.log(`  quiz bank: ${quizzes.length} quizzes`);

  // ---------- skill assessment: one random question from each bank topic ----------
  const assessmentQuestions: QuestionInput[] = [];
  const seenTypes = new Set<string>();
  for (const q of quizzes) {
    const pick = q.questions.find((x) => x.type === "mcq" || x.type === "tf" || x.type === "multi") ?? q.questions[0];
    if (pick && !seenTypes.has(pick.prompt)) {
      seenTypes.add(pick.prompt);
      assessmentQuestions.push({ ...pick, points: 1 });
    }
  }
  upsertQuiz({
    slug: "skill-assessment",
    title: "Arduino & Electronics Skill Assessment",
    description: "A timed assessment with one question from each topic, so you can see which subjects need work and where to start.",
    category: "Skill Assessment",
    difficulty: "Beginner",
    timeLimit: 600,
    lessonId: null,
    questions: assessmentQuestions,
  });
  console.log(`  skill assessment: ${assessmentQuestions.length} questions`);

  // ---------- component knowledge base ----------
  const kbEntries: { slug: string; name: string; category: string; partNumber: string; description: string; datasheetUrl: string; data: any }[] = [];
  for (const c of components) {
    const stored = {
      kind: "component",
      ...c,
      tags: [c.name, c.partNumber, c.category, c.interface, ...(c.boards ?? [])],
    };
    kbEntries.push({ slug: c.slug, name: c.name, category: c.category, partNumber: c.partNumber, description: c.description, datasheetUrl: c.datasheetUrl, data: stored });
  }
  for (const s of sensorModules) {
    const stored = {
      kind: "module",
      ...s,
      tags: [s.name, s.partNumber, s.category, s.interface, ...(s.boards ?? [])],
    };
    kbEntries.push({ slug: s.slug, name: s.name, category: s.category, partNumber: s.partNumber, description: s.description, datasheetUrl: s.datasheetUrl, data: stored });
  }
  for (const k of kbEntries) {
    const ex = get<{ id: number }>("SELECT id FROM components WHERE slug = ?", k.slug);
    const json = JSON.stringify(k.data);
    if (ex) run("UPDATE components SET name=?, category=?, part_number=?, description=?, datasheet_url=?, data=? WHERE id=?", k.name, k.category, k.partNumber, k.description, k.datasheetUrl, json, ex.id);
    else run("INSERT INTO components (slug, name, category, part_number, description, datasheet_url, data) VALUES (?,?,?,?,?,?,?)", k.slug, k.name, k.category, k.partNumber, k.description, k.datasheetUrl, json);
  }
  console.log(`  component KB: ${kbEntries.length} entries`);

  // ---------- projects ----------
  const projects = [...projectsBeginner, ...projectsIntermediate, ...projectsAdvanced];
  for (const p of projects) {
    const ex = get<{ id: number }>("SELECT id FROM projects WHERE slug = ?", p.slug);
    const json = JSON.stringify(p.data);
    let projectId: number;
    if (ex) {
      projectId = ex.id;
      run("UPDATE projects SET title=?, description=?, difficulty=?, category=?, data=?, published=1 WHERE id=?", p.title, p.description, p.difficulty, p.category, json, projectId);
    } else {
      projectId = run("INSERT INTO projects (slug, title, description, difficulty, category, data, published) VALUES (?,?,?,?,?,?,1)", p.slug, p.title, p.description, p.difficulty, p.category, json).lastInsertRowid;
    }
    if (p.data.quiz && p.data.quiz.length > 0) {
      upsertQuiz({
        slug: `project-${p.slug}`,
        title: `${p.title} — Project Quiz`,
        description: `Test your understanding of the ${p.title} project.`,
        category: p.difficulty === "Advanced" ? "IoT" : p.difficulty === "Intermediate" ? "Circuit design" : "Arduino basics",
        difficulty: p.difficulty,
        questions: p.data.quiz,
      });
    }
  }
  console.log(`  projects: ${projects.length}`);

  // ---------- achievements & challenges ----------
  for (const a of achievements) {
    const ex = get<{ id: number }>("SELECT id FROM achievements WHERE code = ?", a.code);
    if (ex) run("UPDATE achievements SET name=?, description=?, xp_reward=?, icon=? WHERE id=?", a.name, a.description, a.xp, a.icon, ex.id);
    else run("INSERT INTO achievements (code, name, description, xp_reward, icon) VALUES (?,?,?,?,?)", a.code, a.name, a.description, a.xp, a.icon);
  }
  for (const c of challenges) {
    const ex = get<{ id: number }>("SELECT id FROM challenges WHERE slug = ?", c.slug);
    const json = JSON.stringify(c.data);
    if (ex) run("UPDATE challenges SET title=?, description=?, difficulty=?, type=?, xp=?, data=? WHERE id=?", c.title, c.description, c.difficulty, c.type, c.xp, json, ex.id);
    else run("INSERT INTO challenges (slug, title, description, difficulty, type, xp, data) VALUES (?,?,?,?,?,?,?)", c.slug, c.title, c.description, c.difficulty, c.type, c.xp, json);
  }
  console.log(`  achievements: ${achievements.length}, challenges: ${challenges.length}`);

  // ---------- settings ----------
  run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", "platform_name", "Arduino Academy");
  run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", "learning_paths", JSON.stringify(learningPaths));
  run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", "ai_mode", process.env.LLM_API_KEY ? "llm" : "offline");

  console.log("Seed complete.");
  console.log("Accounts:");
  console.log("  admin@arduino.academy / Admin1234!      (admin)");
  console.log("  instructor@arduino.academy / Teach1234! (instructor)");
  console.log("  student@arduino.academy / Learn1234!    (student)");
}

if (import.meta.main) {
  seed()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error("Seed failed:", e);
      process.exit(1);
    });
}
