import { Router } from "express";
import { z } from "zod";
import { all, get, parseJson, run, tx } from "../db";
import { ApiError, asyncHandler, parseBody } from "../utils";
import { requireAuth } from "../auth";
import { gradeAnswer, publicQuestion, shuffleStable, type StoredQuestion } from "../grade";
import { addXpAndStreak, evaluateAchievements } from "../progress";
import { challengeConnectionMet, simulateCircuit, validateCircuit, type CircuitData } from "../../shared/circuit";
import type { QuestionInput } from "../data/types";

const router = Router();

const circuitSchema = z.object({
  components: z.array(z.object({ id: z.string().max(64), type: z.string().max(40), x: z.number(), y: z.number(), rotation: z.number().optional().default(0), label: z.string().max(60).optional(), props: z.record(z.string().max(200)).optional() })).max(80),
  wires: z.array(z.object({ id: z.string().max(64), from: z.object({ comp: z.string().max(64), pin: z.string().max(32) }), to: z.object({ comp: z.string().max(64), pin: z.string().max(32) }), color: z.string().max(20) })).max(250),
});

function findChallenge(slug: string) {
  const c = get<any>("SELECT * FROM challenges WHERE slug = ?", slug);
  if (!c) throw new ApiError(404, "Challenge not found");
  return c;
}

function toStored(input: QuestionInput, idx: number): StoredQuestion {
  return {
    id: idx + 1,
    quiz_id: 0,
    type: input.type,
    prompt: input.prompt,
    data: JSON.stringify({ options: input.options, answer: input.answer, pairs: input.pairs, why: input.why }),
    code: input.code || "",
    explanation: input.explanation || "",
    difficulty: input.difficulty || "Beginner",
    points: input.points ?? 1,
  };
}

// GET /api/challenges
router.get(
  "/challenges",
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT * FROM challenges ORDER BY id");
    const items = rows.map((c) => {
      const done = req.user ? get<any>("SELECT score, completed_at FROM challenge_completions WHERE user_id = ? AND challenge_id = ?", req.user.id, c.id) : null;
      return { id: c.id, slug: c.slug, title: c.title, description: c.description, difficulty: c.difficulty, type: c.type, xp: c.xp, completed: !!done, score: done?.score ?? null, completedAt: done?.completed_at ?? null };
    });
    res.json({ items });
  }),
);

// GET /api/challenges/:slug
router.get(
  "/challenges/:slug",
  asyncHandler(async (req, res) => {
    const c = findChallenge(req.params.slug);
    const data = parseJson<any>(c.data, {});
    const out: any = { id: c.id, slug: c.slug, title: c.title, description: c.description, difficulty: c.difficulty, type: c.type, xp: c.xp, data: {} };
    if (c.type === "quiz") {
      out.data = { questions: (data.questions ?? []).map((q: QuestionInput, i: number) => publicQuestion(toStored(q, i))) };
    } else if (c.type === "code") {
      out.data = { task: data.task, starter: data.starter, note: data.note ?? "" };
    } else if (c.type === "circuit") {
      out.data = { task: data.task, requiredTypes: data.requiredTypes ?? [], checks: (data.checks ?? []).map((k: any) => ({ label: k.label, note: k.note ?? "" })), requireSimulation: data.requireSimulation ?? null };
    }
    const done = req.user ? get<any>("SELECT score, completed_at FROM challenge_completions WHERE user_id = ? AND challenge_id = ?", req.user!.id, c.id) : null;
    res.json({ challenge: out, completed: !!done, score: done?.score ?? null });
  }),
);

// POST /api/challenges/:slug/submit
router.post(
  "/challenges/:slug/submit",
  requireAuth,
  asyncHandler(async (req, res) => {
    const c = findChallenge(req.params.slug);
    const data = parseJson<any>(c.data, {});
    const already = get<any>("SELECT * FROM challenge_completions WHERE user_id = ? AND challenge_id = ?", req.user!.id, c.id);
    let passed = false;
    let score = 0;
    let feedback: { ok: boolean; label: string; hint?: string }[] = [];
    let review: any[] | undefined;

    if (c.type === "quiz") {
      const body = parseBody(z.object({ answers: z.array(z.object({ questionId: z.number().int(), answer: z.any() })).min(1) }), req.body);
      const questions: QuestionInput[] = data.questions ?? [];
      const map = new Map(body.answers.map((a) => [a.questionId, a.answer]));
      let correct = 0;
      const rows: StoredQuestion[] = questions.map((q, i) => toStored(q, i));
      review = rows.map((q) => {
        const submitted = map.has(q.id) ? map.get(q.id) : null;
        const g = gradeAnswer(q, submitted);
        if (g.correct) correct++;
        let d: any = {};
        try {
          d = JSON.parse(q.data);
        } catch {}
        return { id: q.id, prompt: q.prompt, type: q.type, code: q.code || undefined, options: d.options, pairs: d.pairs, yourAnswer: submitted, correct: g.correct, correctAnswer: g.correctAnswer, explanation: q.explanation };
      });
      score = questions.length ? Math.round((correct / questions.length) * 100) : 0;
      passed = score >= 70;
      feedback.push({ ok: passed, label: `${correct} of ${questions.length} correct (${score}%). Pass mark: 70%.`, hint: passed ? undefined : "Review the explanations below and try again." });
    } else if (c.type === "code") {
      const body = parseBody(z.object({ code: z.string().max(30000) }), req.body);
      const code = body.code || "";
      if (code.trim().length < 20) throw new ApiError(400, "Write the complete sketch before submitting");
      const checks: any[] = data.checks ?? [];
      for (const chk of checks) {
        let ok = false;
        if (chk.kind === "contains") ok = code.includes(chk.value);
        else if (chk.kind === "notContains") ok = !code.includes(chk.value);
        else if (chk.kind === "regex") ok = new RegExp(chk.value, "m").test(code);
        else if (chk.kind === "notRegex") ok = !new RegExp(chk.value, "m").test(code);
        feedback.push({ ok, label: ok ? `Check passed: ${chk.kind === "contains" ? "contains" : chk.kind === "notContains" ? "does not contain" : chk.kind === "notRegex" ? "no longer matches" : "matches"} \`${String(chk.value).slice(0, 60)}\`` : `Check failed for pattern \`${String(chk.value).slice(0, 60)}\``, hint: ok ? undefined : chk.hint });
      }
      passed = feedback.length > 0 && feedback.every((f) => f.ok);
      score = feedback.length ? Math.round((feedback.filter((f) => f.ok).length / feedback.length) * 100) : 0;
    } else if (c.type === "circuit") {
      const body = parseBody(z.object({ circuit_data: circuitSchema }), req.body);
      const input = body.circuit_data as CircuitData;
      const issues = validateCircuit(input);
      const errors = issues.filter((i) => i.level === "error");
      feedback.push({ ok: errors.length === 0, label: errors.length === 0 ? "Validation passed with no errors." : `Validation found ${errors.length} error(s): ${errors.map((e) => e.message).join(" ")}`, hint: errors.length ? "Open the Circuit Lab, load this circuit and read the Issues panel." : undefined });
      const missing = (data.requiredTypes ?? []).filter((t: string) => !input.components.some((comp) => comp.type === t));
      feedback.push({ ok: missing.length === 0, label: missing.length === 0 ? "All required components are placed." : `Missing component(s): ${missing.join(", ")}`, hint: missing.length ? "Add the missing parts from the component palette." : undefined });
      for (const chk of data.checks ?? []) {
        const ok = challengeConnectionMet(input, chk as any);
        feedback.push({ ok, label: chk.label, hint: ok ? undefined : chk.note || "Check this connection in the Circuit Lab." });
      }
      if (data.requireSimulation?.ledLit) {
        const state: any = { pinStates: {}, pressed: {} };
        for (const comp of input.components) {
          if (comp.type === "arduino-uno" || comp.type === "esp32") {
            // Drive every digital pin HIGH so any valid pin choice lights the LED.
            const pins = comp.type === "arduino-uno" ? ["D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13"] : ["D2", "D4", "D5", "D13", "D14", "D15", "D18", "D19", "D23", "D25", "D26", "D27", "D33"];
            for (const p of pins) state.pinStates[`${comp.id}:${p}`] = { mode: "HIGH", duty: 255 };
          }
        }
        const sim = simulateCircuit(input, state);
        const lit = sim.leds.some((l) => l.on && l.currentMa > 0.3);
        feedback.push({ ok: lit, label: lit ? "Simulation: an LED lights up." : "Simulation: no LED lights up.", hint: lit ? undefined : "The simulation drives Arduino digital pins HIGH and 5V. Check: 5V (or a digital pin) → resistor → LED anode, LED cathode → GND. The LED must not be reversed." });
      }
      passed = feedback.length > 0 && feedback.every((f) => f.ok);
      score = feedback.length ? Math.round((feedback.filter((f) => f.ok).length / feedback.length) * 100) : 0;
    } else {
      throw new ApiError(400, "Unknown challenge type");
    }

    let xpAwarded = 0;
    const newAchievements: any[] = [];
    if (passed) {
      if (!already) {
        run("INSERT INTO challenge_completions (user_id, challenge_id, score) VALUES (?,?,?)", req.user!.id, c.id, score);
        xpAwarded = c.xp;
      } else {
        run("UPDATE challenge_completions SET score = MAX(score, ?) WHERE id = ?", score, already.id);
      }
      addXpAndStreak(req.user!.id, xpAwarded, 120);
      newAchievements.push(...evaluateAchievements(req.user!.id));
    }

    res.json({ passed, score, xp: c.xp, xpAwarded, firstCompletion: passed && !already, feedback, review, newAchievements });
  }),
);

export default router;
