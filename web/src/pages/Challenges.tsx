import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Code2, Cpu, FolderOpen, Lightbulb, Play, RotateCcw, Swords, Trophy, XCircle } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageLoader, Spinner } from "../components/ui";
import { CodeBlock } from "../components/CodeBlock";
import { cn, DIFFICULTY_STYLES } from "../lib/utils";

interface ChallengeSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  type: "quiz" | "code" | "circuit";
  xp: number;
  completed: boolean;
  score: number | null;
  completedAt?: number | null;
}

interface PublicQuestion {
  id: number;
  type: string;
  prompt: string;
  code?: string;
  options?: string[];
  pairs?: [string, string][];
  points?: number;
}

interface FeedbackItem {
  ok: boolean;
  label: string;
  hint?: string;
}

interface ReviewItem {
  id: number;
  prompt: string;
  type: string;
  code?: string;
  options?: string[];
  pairs?: [string, string][];
  yourAnswer: any;
  correct: boolean;
  correctAnswer?: any;
  explanation?: string;
}

const TYPE_META: Record<string, { icon: React.ComponentType<any>; label: string; color: string }> = {
  quiz: { icon: Lightbulb, label: "Quiz", color: "text-electric-300" },
  code: { icon: Code2, label: "Code", color: "text-emerald-700" },
  circuit: { icon: Cpu, label: "Circuit", color: "text-violet-300" },
};

// ---------- LIST ----------
export function ChallengesPage() {
  const user = useAuth((s) => s.user);
  const [data, setData] = useState<{ items: ChallengeSummary[] } | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "quiz" | "code" | "circuit" | "todo">("all");
  const load = () => {
    setError("");
    api("/challenges")
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [user?.id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const items = data.items.filter((c) => {
    if (filter === "all") return true;
    if (filter === "todo") return !c.completed;
    return c.type === filter;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader
        eyebrow="Challenge arena"
        title="Prove your skills and earn XP"
        subtitle="8 challenges across quiz, code and circuit tasks. Pass all checks to earn XP and badges."
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {(["all", "quiz", "code", "circuit", "todo"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-xl border px-4 py-1.5 text-sm font-semibold transition ${filter === f ? "border-electric-400 bg-electric-500/15 text-electric-300" : "border-line bg-raised/40 text-muted hover:text-body"}`}>
            {f === "all" ? "All" : f === "todo" ? "Not completed" : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Swords className="h-8 w-8" />} title="No challenges in this filter" description="Try another filter or come back later." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((c) => {
            const meta = TYPE_META[c.type];
            const Icon = meta.icon;
            return (
              <Link key={c.slug} to={`/challenges/${c.slug}`} className="group block h-full">
                <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-raised/70 ${meta.color}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <Badge className="border-line bg-raised/50 text-muted">{meta.label}</Badge>
                      <Badge className={DIFFICULTY_STYLES[c.difficulty] || "border-line bg-raised text-muted"}>{c.difficulty}</Badge>
                    </div>
                    {c.completed ? (
                      <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Passed {c.score}%
                      </Badge>
                    ) : (
                      <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">Not started</Badge>
                    )}
                  </div>
                  <h3 className="text-base font-bold group-hover:text-electric-300">{c.title}</h3>
                  <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted">{c.description}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <Trophy className="h-3.5 w-3.5" /> {c.xp} XP
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {c.completed ? "Retry" : "Start"} <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- PLAY ----------
export function ChallengePlayPage() {
  const { slug } = useParams();
  const user = useAuth((s) => s.user);
  const nav = useNavigate();
  const [state, setState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // quiz
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  // code
  const [code, setCode] = useState("");

  const load = () => {
    if (!slug) return;
    setLoading(true);
    setError("");
    api(`/challenges/${slug}`)
      .then((r) => {
        setState(r);
        if (r.challenge.type === "code") setCode(r.challenge.data?.starter || "");
        setResult(null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, [slug, user?.id]);

  if (loading) return <PageLoader />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!state) return null;

  const ch = state.challenge as ChallengeSummary & { data: any };
  const meta = TYPE_META[ch.type];
  const Icon = meta.icon;

  const submitQuiz = async () => {
    if (!user) {
      toast.info("Log in to submit a challenge.");
      nav("/login", { state: { from: `/challenges/${slug}` } });
      return;
    }
    const qs: PublicQuestion[] = ch.data.questions || [];
    const unanswered = qs.filter((q) => answers[q.id] === undefined || answers[q.id] === "");
    if (unanswered.length) {
      toast.error(`Answer all ${qs.length} questions first.`);
      return;
    }
    const payload = qs.map((q) => ({ questionId: q.id, answer: answers[q.id] }));
    setSubmitting(true);
    try {
      const r = await api(`/challenges/${slug}/submit`, { body: { answers: payload } });
      setResult(r);
      if (r.passed) {
        toast.success(r.xpAwarded > 0 ? `Challenge passed! +${r.xpAwarded} XP` : "Challenge passed!");
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      } else {
        toast.error(`Score ${r.score}%. Pass mark: 70%.`);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const submitCode = async () => {
    if (!user) {
      toast.info("Log in to submit a challenge.");
      nav("/login", { state: { from: `/challenges/${slug}` } });
      return;
    }
    if (code.trim().length < 20) {
      toast.error("Write the complete sketch before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      const r = await api(`/challenges/${slug}/submit`, { body: { code } });
      setResult(r);
      if (r.passed) {
        toast.success(r.xpAwarded > 0 ? `Challenge passed! +${r.xpAwarded} XP` : "Challenge passed!");
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      } else {
        toast.error(`Score ${r.score}%. Check the failed items.`);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link to="/challenges" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> Back to challenge arena
      </Link>

      <div className="mb-6 rounded-3xl border border-line bg-gradient-to-br from-electric-500/15 via-violet-500/10 to-transparent p-6 sm:p-8">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className={`flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-raised/70 ${meta.color}`}>
            <Icon className="h-4 w-4" />
          </span>
          <Badge className={DIFFICULTY_STYLES[ch.difficulty] || "border-line bg-raised text-muted"}>{ch.difficulty}</Badge>
          <Badge className="border-line bg-raised/50 text-muted">{meta.label}</Badge>
          <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">
            <Trophy className="h-3 w-3" /> {ch.xp} XP
          </Badge>
          {state.completed && <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">Passed {state.score}%</Badge>}
        </div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{ch.title}</h1>
        <p className="mt-2 text-sm text-muted">{ch.description}</p>
        {ch.type === "circuit" && ch.data.task && (
          <div className="mt-4 rounded-xl border border-line bg-panel/70 p-4 text-sm">
            <div className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">Task</div>
            <p className="text-body/90">{ch.data.task}</p>
            {ch.data.requiredTypes?.length > 0 && (
              <div className="mt-2 text-xs text-muted">
                Required parts: {ch.data.requiredTypes.join(", ")}
              </div>
            )}
            {ch.data.checks?.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {ch.data.checks.map((c: any, i: number) => (
                  <li key={i}>• {c.label}</li>
                ))}
                {ch.data.requireSimulation?.ledLit && <li>• Simulation must light an LED when the Arduino pins are driven HIGH.</li>}
              </ul>
            )}
          </div>
        )}
        {ch.type === "code" && ch.data.note && (
          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">{ch.data.note}</div>
        )}
      </div>

      {/* QUIZ */}
      {ch.type === "quiz" && !result && (
        <div className="space-y-5">
          {(ch.data.questions as PublicQuestion[]).map((q, idx) => {
            const ans = answers[q.id];
            return (
              <Card key={q.id} className="p-5">
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Question {idx + 1} of {ch.data.questions.length}</div>
                <div className="mb-3 text-base font-semibold">{q.prompt}</div>
                {q.code && <CodeBlock code={q.code} filename="sketch.ino" />}
                {q.type === "tf" ? (
                  <div className="mt-3 flex gap-2">
                    {[true, false].map((v) => (
                      <button key={String(v)} onClick={() => setAnswers((a) => ({ ...a, [q.id]: v }))} className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${ans === v ? "border-electric-400 bg-electric-500/15 text-electric-300" : "border-line bg-raised/40 text-muted hover:text-body"}`}>
                        {v ? "True" : "False"}
                      </button>
                    ))}
                  </div>
                ) : q.type === "multi" ? (
                  <div className="mt-3 space-y-2">
                    {(q.options || []).map((o, i) => {
                      const arr: number[] = Array.isArray(ans) ? ans : [];
                      const checked = arr.includes(i);
                      return (
                        <label key={i} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${checked ? "border-electric-400 bg-electric-500/10" : "border-line bg-raised/40"}`}>
                          <input
                            type="checkbox"
                            className="mt-0.5 accent-electric-400"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked ? [...arr, i] : arr.filter((x) => x !== i);
                              setAnswers((a) => ({ ...a, [q.id]: next }));
                            }}
                          />
                          <span>{o}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : q.type === "fill" ? (
                  <input className="input mt-3" placeholder="Type your answer" value={ans ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
                ) : (
                  <div className="mt-3 space-y-2">
                    {(q.options || []).map((o, i) => (
                      <button
                        key={i}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${ans === i ? "border-electric-400 bg-electric-500/15" : "border-line bg-raised/40 hover:border-electric-400/40"}`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${ans === i ? "border-electric-400 bg-electric-400 text-white" : "border-line bg-panel text-muted"}`}>
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span>{o}</span>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
          <div className="flex justify-end">
            <Button onClick={submitQuiz} loading={submitting} disabled={submitting}>
              <CheckCircle2 className="h-4 w-4" /> Submit challenge
            </Button>
          </div>
        </div>
      )}

      {/* CODE */}
      {ch.type === "code" && !result && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted">Edit the sketch and submit</h2>
              <span className="text-xs text-muted">Fix the bug, then submit. The checks are listed in the challenge description.</span>
            </div>
            <textarea
              className="input min-h-[360px] w-full font-mono text-xs leading-relaxed"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const t = e.currentTarget;
                  const s = t.selectionStart;
                  const end = t.selectionEnd;
                  const next = code.slice(0, s) + "  " + code.slice(end);
                  setCode(next);
                  requestAnimationFrame(() => {
                    t.selectionStart = t.selectionEnd = s + 2;
                  });
                }
              }}
            />
          </Card>
          <div className="flex justify-end">
            <Button onClick={submitCode} loading={submitting} disabled={submitting}>
              <CheckCircle2 className="h-4 w-4" /> Submit challenge
            </Button>
          </div>
        </div>
      )}

      {/* CIRCUIT */}
      {ch.type === "circuit" && !result && (
        <Card className="p-6">
          <div className="mb-3 text-sm text-muted">
            This circuit challenge is completed in the Circuit Lab. Build the circuit there and submit it from the lab's challenge banner.
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/circuit-lab?challenge=${ch.slug}`}>
              <Button>
                <Cpu className="h-4 w-4" /> Open Circuit Lab
              </Button>
            </Link>
            <Link to="/challenges">
              <Button variant="secondary">Back to arena</Button>
            </Link>
          </div>
          {state.completed && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Already passed with score {state.score}%.
            </div>
          )}
        </Card>
      )}

      {/* RESULT */}
      {result && (
        <Card className={`mt-6 p-6 ${result.passed ? "border-emerald-400/40" : "border-rose-400/40"}`}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className={`text-xl font-bold ${result.passed ? "text-emerald-700" : "text-rose-700"}`}>
                {result.passed ? "Challenge passed ✓" : "Not passed yet"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Score {result.score}% · Pass mark 70% · {result.firstCompletion ? "First completion! " : ""}{result.xpAwarded > 0 ? `+${result.xpAwarded} XP awarded` : "No new XP this time."}
              </p>
            </div>
            <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">
              <Trophy className="h-3 w-3" /> {ch.xp} XP
            </Badge>
          </div>
          <div className="space-y-2">
            {result.feedback?.map((f: FeedbackItem, i: number) => (
              <div key={i} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${f.ok ? "border-emerald-400/30 bg-emerald-500/5" : "border-rose-400/30 bg-rose-500/5"}`}>
                {f.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
                <div className="min-w-0">
                  <div className="font-medium">{f.label}</div>
                  {!f.ok && f.hint && <div className="mt-0.5 text-xs text-muted">Hint: {f.hint}</div>}
                </div>
              </div>
            ))}
          </div>
          {result.review?.length > 0 && (
            <div className="mt-5 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">Question review</h3>
              {result.review.map((r: ReviewItem, i: number) => (
                <div key={i} className={`rounded-xl border p-3.5 ${r.correct ? "border-emerald-400/30 bg-emerald-500/5" : "border-rose-400/30 bg-rose-500/5"}`}>
                  <div className="mb-1 flex items-start gap-2">
                    {r.correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
                    <div className="text-sm font-semibold">{r.prompt}</div>
                  </div>
                  {r.code && <CodeBlock code={r.code} filename="sketch.ino" />}
                  {!r.correct && r.correctAnswer !== undefined && (
                    <div className="mt-1.5 text-xs text-muted">
                      Correct answer: <span className="font-mono text-electric-300">{Array.isArray(r.correctAnswer) ? r.correctAnswer.join(", ") : String(r.correctAnswer)}</span>
                    </div>
                  )}
                  {r.explanation && <div className="mt-1.5 text-xs text-muted">{r.explanation}</div>}
                </div>
              ))}
            </div>
          )}
          {result.newAchievements?.length > 0 && (
            <div className="mt-4 text-sm text-emerald-700">
              Badges earned: {result.newAchievements.map((a: any) => a.name).join(", ")}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => { setResult(null); setAnswers({}); if (ch.type === "code") setCode(ch.data?.starter || ""); load(); }}>
              <RotateCcw className="h-4 w-4" /> Try again
            </Button>
            <Link to="/challenges">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" /> Back to arena
              </Button>
            </Link>
            {!result.passed && ch.type === "circuit" && (
              <Link to={`/circuit-lab?challenge=${ch.slug}`}>
                <Button variant="outline">
                  <Cpu className="h-4 w-4" /> Open Circuit Lab
                </Button>
              </Link>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
