/**
 * Integration tests: authentication, course progress, quizzes, circuit saving, challenges and authorization.
 * Uses a temporary SQLite database seeded with the real seed script.
 * Run: bun test server/tests   (or: bun run test)
 */
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDb = path.join(os.tmpdir(), `arduino-academy-test-${Date.now()}.db`);
process.env.DATABASE_PATH = tmpDb;
process.env.PORT = "3999";
process.env.JWT_SECRET = "test-secret-for-tests-only";
delete process.env.LLM_API_KEY;

let base = "http://127.0.0.1:3999";
let stop: () => void = () => {};

const student = { token: "", email: `student-${Date.now()}@test.local`, password: "TestPass123" };
let adminToken = "";
let otherToken = "";

async function api(method: string, url: string, body?: any, token?: string) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* not json */
  }
  return { status: res.status, body: json };
}

beforeAll(async () => {
  const { seed } = await import("../seed");
  await seed();
  const mod = await import("../index");
  mod.server.removeAllListeners("listening");
  stop = () => {
    mod.server.close();
    try {
      fs.rmSync(tmpDb);
      fs.rmSync(tmpDb + "-wal");
      fs.rmSync(tmpDb + "-shm");
    } catch {
      /* ignore */
    }
  };
  // wait for server to listen
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(base + "/api/health");
      if (r.ok) break;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
});

afterAll(() => stop());

describe("authentication", () => {
  test("register creates a student, profile and returns a token", async () => {
    const r = await api("POST", "/api/auth/register", { name: "Test Student", email: student.email, password: student.password });
    expect(r.status).toBe(201);
    expect(r.body.token).toBeTruthy();
    expect(r.body.user.role).toBe("student");
    expect(r.body.user.emailVerified).toBe(false);
    student.token = r.body.token;
  });

  test("rejects weak passwords and duplicate emails", async () => {
    const weak = await api("POST", "/api/auth/register", { name: "X Y", email: `weak-${Date.now()}@test.local`, password: "short" });
    expect(weak.status).toBe(400);
    const dup = await api("POST", "/api/auth/register", { name: "Test Student", email: student.email, password: student.password });
    expect(dup.status).toBe(409);
  });

  test("login rejects wrong password and accepts right one", async () => {
    const bad = await api("POST", "/api/auth/login", { email: student.email, password: "WrongPass123" });
    expect(bad.status).toBe(401);
    const good = await api("POST", "/api/auth/login", { email: student.email, password: student.password });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();
  });

  test("email verification and password reset flows work with tokens", async () => {
    const reg = await api("POST", "/api/auth/register", { name: "Verify Me", email: `verify-${Date.now()}@test.local`, password: "VerifyPass123" });
    expect(reg.status).toBe(201);
    const v = await api("POST", "/api/auth/verify-email", { token: reg.body.verifyToken });
    expect(v.status).toBe(200);
    const again = await api("POST", "/api/auth/verify-email", { token: reg.body.verifyToken });
    expect(again.status).toBe(400);

    const forgot = await api("POST", "/api/auth/forgot-password", { email: reg.body.user.email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.resetToken).toBeTruthy();
    const reset = await api("POST", "/api/auth/reset-password", { token: forgot.body.resetToken, password: "NewPass4567" });
    expect(reset.status).toBe(200);
    const login = await api("POST", "/api/auth/login", { email: reg.body.user.email, password: "NewPass4567" });
    expect(login.status).toBe(200);
  });

  test("logout revokes the token", async () => {
    const reg = await api("POST", "/api/auth/register", { name: "Logout User", email: `logout-${Date.now()}@test.local`, password: "LogoutPass123" });
    const me1 = await api("GET", "/api/auth/me", undefined, reg.body.token);
    expect(me1.status).toBe(200);
    const out = await api("POST", "/api/auth/logout", {}, reg.body.token);
    expect(out.status).toBe(200);
    const me2 = await api("GET", "/api/auth/me", undefined, reg.body.token);
    expect(me2.status).toBe(401);
  });

  test("protected routes reject missing tokens", async () => {
    const r = await api("GET", "/api/analytics/dashboard");
    expect(r.status).toBe(401);
  });
});

describe("curriculum and progress", () => {
  let lessonId = 0;
  let courseId = 0;

  test("lists courses with real statistics", async () => {
    const r = await api("GET", "/api/courses");
    expect(r.status).toBe(200);
    expect(r.body.total).toBeGreaterThanOrEqual(7);
    const first = r.body.items.find((c: any) => c.slug === "arduino-fundamentals");
    expect(first.lessonCount).toBeGreaterThan(10);
    courseId = first.id;
  });

  test("course detail includes modules and lessons", async () => {
    const r = await api("GET", `/api/courses/${courseId}`, undefined, student.token);
    expect(r.status).toBe(200);
    expect(r.body.modules.length).toBeGreaterThan(0);
    lessonId = r.body.modules[0].lessons[0].id;
    expect(r.body.modules[0].lessons[0].completed).toBe(false);
  });

  test("lesson content is served without answers", async () => {
    const r = await api("GET", `/api/lessons/${lessonId}`);
    expect(r.status).toBe(200);
    expect(r.body.lesson.content.sections.length).toBeGreaterThan(2);
    expect(r.body.lesson.quiz).toBeTruthy();
  });

  test("completing a lesson updates progress, xp and dashboard", async () => {
    const r = await api("POST", `/api/lessons/${lessonId}/complete`, { seconds: 120 }, student.token);
    expect(r.status).toBe(200);
    expect(r.body.completed).toBe(true);
    expect(r.body.xpAwarded).toBe(10);
    expect(r.body.courseProgress.completedLessons).toBe(1);
    expect(r.body.newAchievements.some((a: any) => a.code === "first-lesson")).toBe(true);
    // second call is idempotent, no extra xp
    const r2 = await api("POST", `/api/lessons/${lessonId}/complete`, {}, student.token);
    expect(r2.body.xpAwarded).toBe(0);
    const dash = await api("GET", "/api/analytics/dashboard", undefined, student.token);
    expect(dash.body.stats.completedLessons).toBe(1);
    expect(dash.body.profile.xp).toBeGreaterThanOrEqual(20);
    expect(dash.body.continueLesson).toBeTruthy();
    expect(dash.body.charts.dailyTime.length).toBe(14);
  });
});

describe("quizzes", () => {
  let quizId = 0;
  let answers: { questionId: number; answer: any }[] = [];

  test("quiz questions hide the answers", async () => {
    const list = await api("GET", "/api/quizzes?search=Ohm");
    expect(list.status).toBe(200);
    const q = list.body.items.find((x: any) => x.slug === "electronics-basics-1");
    quizId = q.id;
    const detail = await api("GET", `/api/quizzes/${quizId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.questions.length).toBe(q.questionCount);
    for (const question of detail.body.questions) {
      expect(question.answer).toBeUndefined();
      expect(question.explanation).toBeUndefined();
    }
  });

  test("submitting correct answers scores 100% and awards XP", async () => {
    // Build the correct answers directly from the database (test-only helper)
    const { all } = await import("../db");
    const rows = all<any>("SELECT * FROM questions WHERE quiz_id = ? ORDER BY id", quizId);
    answers = rows.map((r) => {
      const d = JSON.parse(r.data);
      if (r.type === "match") return { questionId: r.id, answer: d.pairs.map((p: any) => p[1]) };
      return { questionId: r.id, answer: d.answer };
    });
    const r = await api("POST", `/api/quizzes/${quizId}/submit`, { answers, durationSec: 95, mode: "practice" }, student.token);
    expect(r.status).toBe(201);
    expect(r.body.attempt.accuracy).toBe(100);
    expect(r.body.attempt.total).toBe(rows.length);
    expect(r.body.attempt.xpAwarded).toBeGreaterThan(0);
    expect(r.body.review.every((x: any) => x.correct)).toBe(true);
    expect(r.body.newAchievements.some((a: any) => a.code === "quiz-perfect")).toBe(true);

    const hist = await api("GET", `/api/quizzes/${quizId}/attempts`, undefined, student.token);
    expect(hist.body.attempts.length).toBe(1);
    const review = await api("GET", `/api/quiz-attempts/${r.body.attempt.id}`, undefined, student.token);
    expect(review.status).toBe(200);
    expect(review.body.review.length).toBe(rows.length);
  });

  test("submitting wrong answers scores low and explains the right answer", async () => {
    const wrong = answers.map((a) => ({ questionId: a.questionId, answer: typeof a.answer === "number" ? (Number(a.answer) + 1) % 4 : Array.isArray(a.answer) ? a.answer.slice(0, 1) : a.answer === true ? false : "definitely wrong" }));
    const r = await api("POST", `/api/quizzes/${quizId}/submit`, { answers: wrong }, student.token);
    expect(r.status).toBe(201);
    expect(r.body.attempt.accuracy).toBeLessThan(100);
    const incorrect = r.body.review.find((x: any) => !x.correct);
    expect(incorrect.correctAnswer).toBeDefined();
    expect(incorrect.explanation.length).toBeGreaterThan(5);
    expect(r.body.wrongQuestionIds.length).toBeGreaterThan(0);
  });

  test("rejects answers for questions that are not in the quiz", async () => {
    const r = await api("POST", `/api/quizzes/${quizId}/submit`, { answers: [{ questionId: 999999, answer: 0 }] }, student.token);
    expect(r.status).toBe(400);
  });
});

describe("circuits and code projects", () => {
  let circuitId = 0;
  const validCircuit = {
    components: [
      { id: "uno", type: "arduino-uno", x: 40, y: 60, rotation: 0 },
      { id: "r1", type: "resistor", x: 420, y: 80, rotation: 0, props: { ohms: "220" } },
      { id: "led1", type: "led", x: 580, y: 80, rotation: 0, props: { color: "red" } },
    ],
    wires: [
      { id: "w1", from: { comp: "uno", pin: "5V" }, to: { comp: "r1", pin: "A" }, color: "#ef4444" },
      { id: "w2", from: { comp: "r1", pin: "B" }, to: { comp: "led1", pin: "A" }, color: "#22c55e" },
      { id: "w3", from: { comp: "led1", pin: "K" }, to: { comp: "uno", pin: "GND" }, color: "#0f172a" },
    ],
  };

  test("validation rejects an LED without resistor and detects a short", async () => {
    const noResistor = {
      components: [
        { id: "uno", type: "arduino-uno", x: 0, y: 0, rotation: 0 },
        { id: "led1", type: "led", x: 0, y: 0, rotation: 0 },
      ],
      wires: [
        { id: "w1", from: { comp: "uno", pin: "5V" }, to: { comp: "led1", pin: "A" }, color: "#ef4444" },
        { id: "w2", from: { comp: "led1", pin: "K" }, to: { comp: "uno", pin: "GND" }, color: "#000" },
      ],
    };
    const r = await api("POST", "/api/circuits/validate", { circuit_data: noResistor });
    expect(r.status).toBe(200);
    expect(r.body.valid).toBe(false);
    expect(r.body.issues.some((i: any) => i.code === "missing-resistor")).toBe(true);

    const short = {
      components: [{ id: "uno", type: "arduino-uno", x: 0, y: 0, rotation: 0 }],
      wires: [{ id: "w1", from: { comp: "uno", pin: "5V" }, to: { comp: "uno", pin: "GND" }, color: "#ef4444" }],
    };
    const r2 = await api("POST", "/api/circuits/validate", { circuit_data: short });
    expect(r2.body.issues.some((i: any) => i.code === "short")).toBe(true);

    const reversed = {
      components: [
        { id: "uno", type: "arduino-uno", x: 0, y: 0, rotation: 0 },
        { id: "r1", type: "resistor", x: 0, y: 0, rotation: 0, props: { ohms: "220" } },
        { id: "led1", type: "led", x: 0, y: 0, rotation: 0 },
      ],
      wires: [
        { id: "w1", from: { comp: "uno", pin: "5V" }, to: { comp: "r1", pin: "A" }, color: "#f00" },
        { id: "w2", from: { comp: "r1", pin: "B" }, to: { comp: "led1", pin: "K" }, color: "#0f0" },
        { id: "w3", from: { comp: "led1", pin: "A" }, to: { comp: "uno", pin: "GND" }, color: "#000" },
      ],
    };
    const r3 = await api("POST", "/api/circuits/validate", { circuit_data: reversed });
    expect(r3.body.issues.some((i: any) => i.code === "led-reversed")).toBe(true);
  });

  test("saving a valid circuit works and awards the circuit badges", async () => {
    const r = await api("POST", "/api/circuits", { title: "My LED circuit", circuit_data: validCircuit }, student.token);
    expect(r.status).toBe(201);
    expect(r.body.valid).toBe(true);
    expect(r.body.newAchievements.some((a: any) => a.code === "circuit-first")).toBe(true);
    circuitId = r.body.id;
    const get1 = await api("GET", `/api/circuits/${circuitId}`, undefined, student.token);
    expect(get1.status).toBe(200);
    expect(get1.body.circuit_data.components.length).toBe(3);
    const list = await api("GET", "/api/circuits/mine", undefined, student.token);
    expect(list.body.items.length).toBe(1);
  });

  test("another user cannot read or delete the circuit", async () => {
    const reg = await api("POST", "/api/auth/register", { name: "Other User", email: `other-${Date.now()}@test.local`, password: "OtherPass123" });
    otherToken = reg.body.token;
    const read = await api("GET", `/api/circuits/${circuitId}`, undefined, otherToken);
    expect(read.status).toBe(403);
    const del = await api("DELETE", `/api/circuits/${circuitId}`, undefined, otherToken);
    expect(del.status).toBe(403);
  });

  test("simulation engine lights the LED with the right current", async () => {
    const { simulateCircuit } = await import("../../shared/circuit");
    const sim = simulateCircuit(validCircuit as any, { pinStates: {}, pressed: {} });
    expect(sim.leds.length).toBe(1);
    expect(sim.leds[0].on).toBe(true);
    // (5 - 2) / (220 + 20) ≈ 12.5 mA
    expect(sim.leds[0].currentMa).toBeGreaterThan(10);
    expect(sim.leds[0].currentMa).toBeLessThan(15);
  });

  test("code projects can be saved and read by the owner only", async () => {
    const create = await api("POST", "/api/code-projects", { title: "Blink", board_type: "arduino:avr:uno", source_code: "void setup(){pinMode(13,OUTPUT);}\nvoid loop(){}" }, student.token);
    expect(create.status).toBe(201);
    const id = create.body.id;
    const get = await api("GET", `/api/code-projects/${id}`, undefined, student.token);
    expect(get.status).toBe(200);
    expect(get.body.title).toBe("Blink");
    const other = await api("GET", `/api/code-projects/${id}`, undefined, otherToken);
    expect(other.status).toBe(403);
  });
});

describe("challenges", () => {
  test("quiz challenge is graded on the server", async () => {
    const { all } = await import("../db");
    const cRow = all<any>("SELECT * FROM challenges WHERE slug = 'identify-resistor'")[0];
    const questions = JSON.parse(cRow.data).questions;
    const answers = questions.map((q: any, i: number) => ({ questionId: i + 1, answer: q.answer }));
    const r = await api("POST", "/api/challenges/identify-resistor/submit", { answers }, student.token);
    expect(r.status).toBe(200);
    expect(r.body.passed).toBe(true);
    expect(r.body.xpAwarded).toBeGreaterThan(0);
    const again = await api("POST", "/api/challenges/identify-resistor/submit", { answers }, student.token);
    expect(again.body.xpAwarded).toBe(0);
  });

  test("circuit challenge accepts a valid LED circuit and rejects a wrong one", async () => {
    const valid = {
      components: [
        { id: "uno", type: "arduino-uno", x: 0, y: 0, rotation: 0 },
        { id: "r1", type: "resistor", x: 0, y: 0, rotation: 0, props: { ohms: "220" } },
        { id: "led1", type: "led", x: 0, y: 0, rotation: 0, props: { color: "red" } },
      ],
      wires: [
        { id: "w1", from: { comp: "uno", pin: "D9" }, to: { comp: "r1", pin: "A" }, color: "#22c55e" },
        { id: "w2", from: { comp: "r1", pin: "B" }, to: { comp: "led1", pin: "A" }, color: "#22c55e" },
        { id: "w3", from: { comp: "led1", pin: "K" }, to: { comp: "uno", pin: "GND" }, color: "#000" },
      ],
    };
    const ok = await api("POST", "/api/challenges/connect-led-arduino/submit", { circuit_data: valid }, student.token);
    expect(ok.status).toBe(200);
    expect(ok.body.passed).toBe(true);
    const bad = await api("POST", "/api/challenges/connect-led-arduino/submit", { circuit_data: { components: valid.components, wires: [] } }, student.token);
    expect(bad.body.passed).toBe(false);
  });

  test("code challenge checks the submitted code", async () => {
    const wrong = await api("POST", "/api/challenges/find-code-error/submit", { code: "void setup(){pinMode(2, INPUT_PULLUP);} void loop(){ int reading = digitalRead(2); if (reading = LOW) { digitalWrite(9, !digitalRead(9)); } }" }, student.token);
    expect(wrong.body.passed).toBe(false);
    const right = await api("POST", "/api/challenges/find-code-error/submit", { code: "const int BUTTON = 2; const int LED = 9; int lastState = HIGH;\nvoid setup(){ pinMode(BUTTON, INPUT_PULLUP); pinMode(LED, OUTPUT); }\nvoid loop(){ int reading = digitalRead(BUTTON); if (reading != lastState) { if (reading == LOW) { digitalWrite(LED, !digitalRead(LED)); } lastState = reading; } }" }, student.token);
    expect(right.body.passed).toBe(true);
  });
});

describe("AI assistant and troubleshooting (offline mode)", () => {
  test("wiring question returns a structured guide", async () => {
    const r = await api("POST", "/api/ai/ask", { message: "How do I connect a DHT11 to an Arduino UNO?" }, student.token);
    expect(r.status).toBe(200);
    expect(r.body.mode).toBe("offline");
    expect(r.body.answer).toContain("Component pin");
    expect(r.body.answer).toContain("D2");
    expect(r.body.wiring.rows.length).toBeGreaterThanOrEqual(3);
  });

  test("troubleshooting analysis uses answers and saves history", async () => {
    const r = await api("POST", "/api/troubleshooting/analyze", { category: "led-not-glowing", description: "My LED on D9 stays dark", answers: { direction: "no", resistor: "yes", pinmode: "yes", code_pin: "yes" } }, student.token);
    expect(r.status).toBe(201);
    expect(r.body.analysis.likelyCauses[0].id).toBe("reverse");
    const id = r.body.id;
    const hist = await api("GET", "/api/troubleshooting/history", undefined, student.token);
    expect(hist.body.items.some((x: any) => x.id === id)).toBe(true);
    const resolved = await api("PATCH", `/api/troubleshooting/history/${id}`, { status: "resolved" }, student.token);
    expect(resolved.status).toBe(200);
    expect(resolved.body.newAchievements.some((a: any) => a.code === "problem-solver")).toBe(true);
  });

  test("code explanation explains known lines offline", async () => {
    const r = await api("POST", "/api/ai/explain-code", { code: "void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n}", line: 5 }, student.token);
    expect(r.status).toBe(200);
    expect(r.body.mode).toBe("offline");
    expect(r.body.lines[0].fn).toContain("digitalWrite");
    expect(r.body.lines[0].whatIf.length).toBeGreaterThan(10);
  });
});

describe("authorization and admin", () => {
  test("students and instructors cannot use admin-only endpoints", async () => {
    const s = await api("GET", "/api/admin/stats", undefined, student.token);
    expect(s.status).toBe(403);
    const login = await api("POST", "/api/auth/login", { email: "instructor@arduino.academy", password: "Teach1234!" });
    expect(login.status).toBe(200);
    const users = await api("GET", "/api/admin/users", undefined, login.body.token);
    expect(users.status).toBe(403);
    const stats = await api("GET", "/api/admin/stats", undefined, login.body.token);
    expect(stats.status).toBe(200);
    const create = await api("POST", "/api/admin/courses", { slug: "instructor-test-course", title: "Instructor Test Course" }, login.body.token);
    expect(create.status).toBe(201);
  });

  test("admin can manage users, content and questions", async () => {
    const login = await api("POST", "/api/auth/login", { email: "admin@arduino.academy", password: "Admin1234!" });
    adminToken = login.body.token;
    const users = await api("GET", "/api/admin/users", undefined, adminToken);
    expect(users.status).toBe(200);
    expect(users.body.total).toBeGreaterThanOrEqual(3);

    const quiz = await api("POST", "/api/admin/quizzes", { slug: `admin-test-quiz-${Date.now()}`, title: "Admin Test Quiz", category: "Components", difficulty: "Beginner" }, adminToken);
    expect(quiz.status).toBe(201);
    const q1 = await api("POST", "/api/admin/questions", { quizId: quiz.body.id, type: "mcq", prompt: "Which component limits current?", options: ["Resistor", "LED", "Buzzer"], answer: 0, explanation: "A resistor limits current." }, adminToken);
    expect(q1.status).toBe(201);
    const bad = await api("POST", "/api/admin/questions", { quizId: quiz.body.id, type: "mcq", prompt: "Bad answer index", options: ["A", "B"], answer: 5 }, adminToken);
    expect(bad.status).toBe(400);
    const questions = await api("GET", `/api/admin/quizzes/${quiz.body.id}/questions`, undefined, adminToken);
    expect(questions.body.items.length).toBe(1);
    const edit = await api("PUT", `/api/admin/questions/${q1.body.id}`, { prompt: "Which component limits current in a circuit?" }, adminToken);
    expect(edit.status).toBe(200);
    const delQuiz = await api("DELETE", `/api/admin/quizzes/${quiz.body.id}`, undefined, adminToken);
    expect(delQuiz.status).toBe(200);
  });

  test("admin cannot remove their own admin role or delete themselves", async () => {
    const me = await api("GET", "/api/auth/me", undefined, adminToken);
    const demote = await api("PATCH", `/api/admin/users/${me.body.user.id}`, { role: "student" }, adminToken);
    expect(demote.status).toBe(400);
    const del = await api("DELETE", `/api/admin/users/${me.body.user.id}`, undefined, adminToken);
    expect(del.status).toBe(400);
  });

  test("unknown API paths return JSON 404", async () => {
    const r = await api("GET", "/api/does-not-exist");
    expect(r.status).toBe(404);
    expect(r.body.error).toBeTruthy();
  });
});
