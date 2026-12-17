import type { QuestionType } from "./data/types";

export interface StoredQuestion {
  id: number;
  quiz_id: number;
  type: QuestionType;
  prompt: string;
  data: string;
  code: string;
  explanation: string;
  difficulty: string;
  points: number;
}

export interface GradedAnswer {
  questionId: number;
  correct: boolean;
  points: number;
  earned: number;
  correctAnswer: unknown;
  explanation: string;
}

function norm(s: unknown) {
  return String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Grades one answer. `submitted` is: index (mcq/output/identify/pin/troubleshoot), number[] (multi), boolean (tf), string (fill), string[] (match, right-hand text for each left in order). */
export function gradeAnswer(q: StoredQuestion, submitted: unknown): GradedAnswer {
  let data: any = {};
  try {
    data = JSON.parse(q.data || "{}");
  } catch {
    data = {};
  }
  const base = { questionId: q.id, points: q.points, explanation: q.explanation };
  switch (q.type) {
    case "mcq":
    case "output":
    case "error":
    case "identify":
    case "pin":
    case "troubleshoot": {
      const correct = typeof submitted === "number" && submitted === data.answer;
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: data.answer };
    }
    case "multi": {
      const expected: number[] = Array.isArray(data.answer) ? data.answer : [];
      const given: number[] = Array.isArray(submitted) ? submitted : [];
      const correct = expected.length === given.length && expected.every((i) => given.includes(i));
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: expected };
    }
    case "tf": {
      const correct = typeof submitted === "boolean" && submitted === !!data.answer;
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: !!data.answer };
    }
    case "fill": {
      const accepted: string[] = Array.isArray(data.answer) ? data.answer.map(String) : [String(data.answer ?? "")];
      const correct = typeof submitted === "string" && accepted.some((a) => norm(a) === norm(submitted));
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: accepted[0] };
    }
    case "match": {
      const pairs: [string, string][] = Array.isArray(data.pairs) ? data.pairs : [];
      const given: string[] = Array.isArray(submitted) ? submitted.map(String) : [];
      // Accept either the right-hand text or its index (as number or numeric string) in the original pairs order.
      const correct =
        pairs.length > 0 &&
        given.length === pairs.length &&
        pairs.every((p, i) => {
          const g = given[i];
          if (g === undefined || g === null) return false;
          if (norm(g) === norm(p[1])) return true;
          return /^\d+$/.test(String(g).trim()) && Number(g) === i;
        });
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: pairs.map((p) => p[1]) };
    }
    default: {
      const correct = JSON.stringify(submitted) === JSON.stringify(data.answer);
      return { ...base, correct, earned: correct ? q.points : 0, correctAnswer: data.answer };
    }
  }
}

/** Returns the public (client-safe) view of a question: no answers. */
export function publicQuestion(q: StoredQuestion) {
  let data: any = {};
  try {
    data = JSON.parse(q.data || "{}");
  } catch {
    data = {};
  }
  const out: any = { id: q.id, type: q.type, prompt: q.prompt, code: q.code || undefined, difficulty: q.difficulty, points: q.points };
  if (q.type === "mcq" || q.type === "output" || q.type === "error" || q.type === "identify" || q.type === "pin" || q.type === "troubleshoot") {
    out.options = data.options ?? [];
  } else if (q.type === "multi") {
    out.options = data.options ?? [];
  } else if (q.type === "match") {
    out.left = (data.pairs ?? []).map((p: [string, string]) => p[0]);
    // Right-hand options are shuffled with a stable per-question order to avoid giving the pairs away.
    out.right = shuffleStable((data.pairs ?? []).map((p: [string, string]) => p[1]), q.id);
  }
  return out;
}

/** Deterministic shuffle so the same question always renders the same order (and cannot be predicted from the source order). */
export function shuffleStable<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
