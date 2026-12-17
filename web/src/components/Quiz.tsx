import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Award, CheckCircle2, ChevronRight, Clock, RotateCcw, XCircle } from "lucide-react";
import { cn } from "../lib/utils";
import { Badge, Button, Progress } from "./ui";

export interface QuizQuestion {
  id: number;
  type: string;
  prompt: string;
  code?: string;
  options?: string[];
  points?: number;
  left?: string[];
  right?: string[];
}

export interface ReviewItem {
  id: number;
  type: string;
  prompt: string;
  code?: string;
  options?: string[];
  pairs?: [string, string][];
  why?: string[];
  yourAnswer: any;
  correct: boolean;
  correctAnswer: any;
  earned: number;
  points: number;
  explanation: string;
}

const MCQ_TYPES = ["mcq", "output", "error", "identify", "pin", "troubleshoot"];
const TYPE_LABEL: Record<string, string> = {
  mcq: "Multiple choice",
  multi: "Select all that apply",
  tf: "True or false",
  fill: "Fill in the blank",
  match: "Match the pairs",
  identify: "Identify the component",
  output: "Predict the output",
  error: "Find the error",
  pin: "Pin identification",
  troubleshoot: "Troubleshoot",
};

export function defaultAnswer(q: QuizQuestion): any {
  if (q.type === "multi") return [];
  if (q.type === "tf") return null;
  if (q.type === "fill") return "";
  if (q.type === "match") return (q.left ?? []).map(() => "");
  return null;
}

export function isAnswered(q: QuizQuestion, a: any): boolean {
  if (a === null || a === undefined) return false;
  if (q.type === "multi") return Array.isArray(a) && a.length > 0;
  if (q.type === "match") return Array.isArray(a) && a.length === (q.left ?? []).length && a.every((x: string) => x !== "" && x !== null && x !== undefined);
  if (q.type === "fill") return String(a).trim().length > 0;
  return true;
}

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function QuestionInput({ q, value, onChange, disabled, reveal }: { q: QuizQuestion; value: any; onChange: (v: any) => void; disabled?: boolean; reveal?: { correctAnswer: any; yourAnswer: any } }) {
  if (MCQ_TYPES.includes(q.type)) {
    const correctIdx = reveal && typeof reveal.correctAnswer === "number" ? reveal.correctAnswer : null;
    return (
      <div className="grid gap-2">
        {(q.options ?? []).map((opt, i) => {
          const selected = value === i;
          const isCorrect = reveal && correctIdx === i;
          const isWrong = reveal && selected && correctIdx !== i;
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onChange(i)}
              className={cn(
                "flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition",
                selected ? "border-electric-400 bg-electric-500/10 text-body" : "border-line bg-raised/40 text-body/90 hover:border-electric-400/50",
                isCorrect && "border-emerald-400 bg-emerald-500/10",
                isWrong && "border-rose-400 bg-rose-500/10",
                disabled && "cursor-default",
              )}
            >
              <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold", selected ? "border-electric-400 text-electric-300" : "border-line text-muted", isCorrect && "border-emerald-400 text-emerald-700", isWrong && "border-rose-400 text-rose-700")}>
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1">{opt}</span>
              {isCorrect && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
              {isWrong && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "multi") {
    const arr: number[] = Array.isArray(value) ? value : [];
    const expected: number[] = reveal && Array.isArray(reveal.correctAnswer) ? reveal.correctAnswer : [];
    return (
      <div className="grid gap-2">
        {(q.options ?? []).map((opt, i) => {
          const selected = arr.includes(i);
          const isCorrect = reveal && expected.includes(i);
          const isWrong = reveal && selected && !expected.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onChange(selected ? arr.filter((x) => x !== i) : [...arr, i])}
              className={cn(
                "flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition",
                selected ? "border-electric-400 bg-electric-500/10" : "border-line bg-raised/40 hover:border-electric-400/50",
                isCorrect && "border-emerald-400 bg-emerald-500/10",
                isWrong && "border-rose-400 bg-rose-500/10",
              )}
            >
              <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold", selected ? "border-electric-400 bg-electric-500/30 text-white" : "border-line text-muted")}>{selected ? "✓" : ""}</span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "tf") {
    const correct = reveal ? reveal.correctAnswer : null;
    return (
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map((v) => {
          const selected = value === v;
          const isCorrect = reveal && correct === v;
          const isWrong = reveal && selected && correct !== v;
          return (
            <button
              key={String(v)}
              type="button"
              disabled={disabled}
              onClick={() => onChange(v)}
              className={cn("rounded-xl border px-4 py-3 text-sm font-semibold transition", selected ? "border-electric-400 bg-electric-500/10 text-body" : "border-line bg-raised/40 text-muted hover:border-electric-400/50", isCorrect && "border-emerald-400 bg-emerald-500/10 text-emerald-700", isWrong && "border-rose-400 bg-rose-500/10 text-rose-700")}
            >
              {v ? "True" : "False"}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "fill") {
    return (
      <div>
        <input
          className="input font-mono"
          disabled={disabled}
          placeholder="Type your answer"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
        {reveal && (
          <p className="mt-2 text-xs text-muted">
            Correct answer: <span className="font-mono text-emerald-700">{Array.isArray(reveal.correctAnswer) ? reveal.correctAnswer[0] : String(reveal.correctAnswer)}</span>
          </p>
        )}
      </div>
    );
  }
  if (q.type === "match") {
    const left = q.left ?? [];
    const right = q.right ?? [];
    const arr: string[] = Array.isArray(value) ? value : left.map(() => "");
    const pairs = reveal?.correctAnswer as string[] | undefined;
    return (
      <div className="space-y-2">
        {left.map((l, i) => {
          const ok = reveal && pairs && arr[i] === pairs[i];
          const bad = reveal && !ok;
          return (
            <div key={i} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-raised/40 px-3.5 py-2.5 text-sm font-medium">{l}</div>
              <select
                className={cn("input", ok && "border-emerald-400", bad && "border-rose-400")}
                disabled={disabled}
                value={arr[i] ?? ""}
                onChange={(e) => {
                  const next = [...left.map((_, k) => arr[k] ?? "")];
                  next[i] = e.target.value;
                  onChange(next);
                }}
              >
                <option value="">Choose the match…</option>
                {right.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {reveal && !ok && pairs && <div className="text-xs text-emerald-700 sm:col-span-2">Correct: {pairs[i]}</div>}
            </div>
          );
        })}
      </div>
    );
  }
  return <div className="text-sm text-muted">Unsupported question type: {q.type}</div>;
}

export function QuizRunner({
  questions,
  timeLimitSec,
  timed,
  onSubmit,
  submitting,
  submitLabel = "Submit answers",
}: {
  questions: QuizQuestion[];
  timeLimitSec?: number;
  timed?: boolean;
  onSubmit: (answers: { questionId: number; answer: any }[], durationSec: number) => void | Promise<void>;
  submitting?: boolean;
  submitLabel?: string;
}) {
  const [answers, setAnswers] = useState<Record<number, any>>(() => Object.fromEntries(questions.map((q) => [q.id, defaultAnswer(q)])));
  const [remaining, setRemaining] = useState(timeLimitSec || 0);
  const startedAt = useRef(Date.now());
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const answeredCount = useMemo(() => questions.filter((q) => isAnswered(q, answers[q.id])).length, [answers, questions]);

  const doSubmit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const durationSec = Math.round((Date.now() - startedAt.current) / 1000);
    onSubmit(
      questions.map((q) => ({ questionId: q.id, answer: answersRef.current[q.id] })),
      durationSec,
    );
  };

  useEffect(() => {
    if (!timed || !timeLimitSec) return;
    const t = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(t);
          doSubmit();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timed, timeLimitSec]);

  const unanswered = questions.length - answeredCount;

  return (
    <div className="space-y-5">
      {timed && timeLimitSec ? (
        <div className={cn("sticky top-[72px] z-20 flex items-center justify-between rounded-2xl border px-4 py-3 backdrop-blur-xl", remaining < 30 ? "border-rose-400/50 bg-rose-500/10" : "border-line bg-panel/85")}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Clock className={cn("h-4 w-4", remaining < 30 ? "text-rose-400" : "text-electric-400")} /> Time left
          </div>
          <div className={cn("font-mono text-lg font-bold", remaining < 30 ? "text-rose-700" : "text-body")}>{fmtTime(remaining)}</div>
        </div>
      ) : null}

      {questions.map((q, idx) => (
        <motion.div key={q.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(idx * 0.03, 0.3) }} className="card p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-electric-500/15 px-1.5 text-xs font-bold text-electric-300">Q{idx + 1}</span>
            <Badge className="border-line bg-raised text-muted">{TYPE_LABEL[q.type] ?? q.type}</Badge>
            {isAnswered(q, answers[q.id]) && <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">answered</Badge>}
          </div>
          <p className="mb-3 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-body">{q.prompt}</p>
          {q.code && (
            <pre className="mb-3 overflow-x-auto rounded-xl border border-line bg-raised p-3 font-mono text-xs leading-5 text-body">
              <code>{q.code}</code>
            </pre>
          )}
          <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} disabled={submitting} />
        </motion.div>
      ))}

      <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-line bg-panel/90 p-4 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
            <span>
              {answeredCount} of {questions.length} answered
            </span>
            {unanswered > 0 && <span className="text-amber-700">{unanswered} unanswered</span>}
          </div>
          <Progress value={(answeredCount / Math.max(1, questions.length)) * 100} />
        </div>
        <Button size="lg" loading={submitting} onClick={doSubmit} disabled={answeredCount === 0}>
          {submitLabel} <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function answerText(q: { type: string; options?: string[]; left?: string[]; correctAnswer?: any }, value: any, isCorrectAnswer = false): string {
  if (value === null || value === undefined) return "— no answer —";
  if (MCQ_TYPES.includes(q.type)) {
    const idx = isCorrectAnswer ? value : value;
    return typeof idx === "number" && q.options ? q.options[idx] ?? `Option ${idx}` : String(idx);
  }
  if (q.type === "multi" && Array.isArray(value)) return value.map((i: number) => q.options?.[i] ?? i).join(", ") || "—";
  if (q.type === "tf") return value ? "True" : "False";
  if (q.type === "match" && Array.isArray(value)) return value.join(", ");
  return String(value);
}

export function QuizReport({
  review,
  attempt,
  newAchievements,
  onRetryWrong,
  onRetry,
  extraActions,
}: {
  review: ReviewItem[];
  attempt?: { score: number; total: number; accuracy: number; quizTitle?: string; xpAwarded?: number; durationSec?: number };
  newAchievements?: { code: string; name: string; xp_reward?: number; xpReward?: number; icon?: string }[];
  onRetryWrong?: () => void;
  onRetry?: () => void;
  extraActions?: React.ReactNode;
}) {
  const correctCount = review.filter((r) => r.correct).length;
  const accuracy = attempt?.accuracy ?? (review.length ? Math.round((correctCount / review.length) * 100) : 0);
  const wrongCount = review.length - correctCount;
  const verdict = accuracy >= 90 ? "Outstanding!" : accuracy >= 75 ? "Great work!" : accuracy >= 50 ? "Good effort — review the explanations below." : "Keep practising — read each explanation carefully.";

  return (
    <div className="space-y-5">
      <div className={cn("card overflow-hidden p-0")}>
        <div className="bg-gradient-to-br from-electric-500/20 via-violet-500/10 to-transparent p-6">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90">
                <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="10" className="text-raised" />
                <circle cx="60" cy="60" r="52" fill="none" stroke="url(#grad)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(accuracy / 100) * 326.7} 326.7`} />
                <defs>
                  <linearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <div className="text-3xl font-extrabold">{Math.round(accuracy)}%</div>
                <div className="text-[11px] uppercase tracking-wide text-muted">accuracy</div>
              </div>
            </div>
            <div className="flex-1 text-center sm:text-left">
              {attempt?.quizTitle && <div className="mb-1 text-xs font-bold uppercase tracking-wider text-electric-400">Performance report</div>}
              <h2 className="text-2xl font-extrabold">{verdict}</h2>
              <p className="mt-1 text-sm text-muted">
                {attempt ? `${attempt.score} of ${attempt.total} points` : `${correctCount} of ${review.length} correct`} · {correctCount} correct · {wrongCount} to review
                {attempt?.xpAwarded ? ` · +${attempt.xpAwarded} XP` : ""}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                {wrongCount > 0 && onRetryWrong && (
                  <Button size="sm" onClick={onRetryWrong}>
                    <RotateCcw className="h-3.5 w-3.5" /> Retry the {wrongCount} incorrect
                  </Button>
                )}
                {onRetry && (
                  <Button size="sm" variant="secondary" onClick={onRetry}>
                    <RotateCcw className="h-3.5 w-3.5" /> Try the whole quiz again
                  </Button>
                )}
                {extraActions}
              </div>
            </div>
          </div>
        </div>
        {newAchievements && newAchievements.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-amber-500/5 px-6 py-3 text-sm">
            <Award className="h-4 w-4 text-amber-400" />
            <span className="font-semibold text-amber-700">New badge{newAchievements.length > 1 ? "s" : ""}:</span>
            {newAchievements.map((a) => (
              <Badge key={a.code} className="border-amber-400/40 bg-amber-500/10 text-amber-700">
                {a.name} {a.xp_reward || a.xpReward ? `(+${a.xp_reward || a.xpReward} XP)` : ""}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {review.map((r, idx) => {
          const why: string[] | undefined = r.why;
          const qq = { type: r.type, options: r.options, left: r.pairs?.map((p) => p[0]) };
          return (
            <div key={`${r.id}-${idx}`} className={cn("card p-5", r.correct ? "border-emerald-400/25" : "border-rose-400/25")}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-raised px-1.5 text-xs font-bold text-muted">Q{idx + 1}</span>
                <Badge className={r.correct ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-rose-400/30 bg-rose-500/10 text-rose-700"}>
                  {r.correct ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Correct · +{r.earned} pt
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Incorrect
                    </>
                  )}
                </Badge>
                <Badge className="border-line bg-raised text-muted">{TYPE_LABEL[r.type] ?? r.type}</Badge>
              </div>
              <p className="mb-2 whitespace-pre-wrap text-[15px] font-medium leading-relaxed">{r.prompt}</p>
              {r.code && (
                <pre className="mb-3 overflow-x-auto rounded-xl border border-line bg-raised p-3 font-mono text-xs leading-5 text-body">
                  <code>{r.code}</code>
                </pre>
              )}
              <div className="mb-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className={cn("rounded-xl border px-3 py-2", r.correct ? "border-emerald-400/30 bg-emerald-500/5" : "border-rose-400/30 bg-rose-500/5")}>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Your answer</div>
                  <div>{answerText(qq, r.yourAnswer)}</div>
                </div>
                {!r.correct && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/5 px-3 py-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Correct answer</div>
                    <div>{answerText(qq, r.correctAnswer, true)}</div>
                  </div>
                )}
              </div>
              {!r.correct && r.type === "match" && r.pairs && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {r.pairs.map((p, i) => (
                    <Badge key={i} className="border-line bg-raised text-muted">
                      {p[0]} → {p[1]}
                    </Badge>
                  ))}
                </div>
              )}
              <div className="rounded-xl border border-line bg-raised/50 p-3.5 text-sm">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-electric-300">
                  <AlertCircle className="h-3.5 w-3.5" /> Explanation
                </div>
                <p className="text-body/90">{r.explanation}</p>
                {!r.correct && why && why.length > 0 && r.options && (
                  <ul className="mt-2 space-y-1 text-xs text-muted">
                    {why.map((w, i) => (
                      <li key={i} className={cn(i === r.correctAnswer && "text-emerald-700")}>
                        <span className="font-semibold">{String.fromCharCode(65 + i)}.</span> {w}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
