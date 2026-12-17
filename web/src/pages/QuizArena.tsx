import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Award, BrainCircuit, Clock, Filter, ListChecks, Search, Shuffle, Target, Timer, Trophy } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageLoader, Skeleton, Tabs } from "../components/ui";
import { QuizReport, QuizRunner, type ReviewItem } from "../components/Quiz";
import { DIFFICULTY_STYLES } from "../lib/utils";

export function QuizArenaPage() {
  const [params] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [mode, setMode] = useState<"practice" | "exam">(params.get("mode") === "assessment" ? "exam" : params.get("mode") === "exam" ? "exam" : "practice");
  const [assessment, setAssessment] = useState(params.get("mode") === "assessment");
  const user = useAuth((s) => s.user);

  const load = () => {
    setError("");
    const qs = new URLSearchParams();
    qs.set("hideLessonQuizzes", "1");
    qs.set("limit", "60");
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    if (difficulty) qs.set("difficulty", difficulty);
    api(`/quizzes?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, category, difficulty, user?.id]);

  const items = data?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader
        eyebrow="Quiz arena"
        title="Test your electronics knowledge"
        subtitle="Topic quizzes across 11 categories with instant feedback, full explanations, question review and retry of incorrect answers. Earn XP and badges for real results."
        actions={
          <Link to="/leaderboard">
            <Button variant="secondary" size="sm">
              <Trophy className="h-4 w-4" /> Leaderboard
            </Button>
          </Link>
        }
      />

      <Card className="mb-6 border-electric-400/30 bg-gradient-to-br from-electric-500/10 via-violet-500/5 to-transparent">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-electric-300">
              <Target className="h-3.5 w-3.5" /> Skill assessment
            </div>
            <h2 className="text-lg font-bold">Not sure where to start?</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">Take a timed assessment: 10 random questions across the quiz bank, with a full performance report by topic. Use the result to choose your starting course.</p>
          </div>
          <Link to={user ? "/quizzes/assessment" : "/login"} state={{ from: "/quizzes/assessment" }} className="shrink-0">
            <Button>
              <Award className="h-4 w-4" /> Take a Skill Assessment
            </Button>
          </Link>
        </div>
      </Card>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          tabs={[
            { id: "practice", label: "Practice mode", icon: <BrainCircuit className="h-4 w-4" /> },
            { id: "exam", label: "Exam mode (timed)", icon: <Timer className="h-4 w-4" /> },
          ]}
          active={mode}
          onChange={(m) => {
            setMode(m as any);
            if (m === "practice") setAssessment(false);
          }}
        />
        <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-2xl">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="Search quizzes…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="input w-auto py-2" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {(data?.categories ?? []).map((c: string) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select className="input w-auto py-2" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="">All levels</option>
            {["Beginner", "Intermediate", "Advanced", "Expert"].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mb-4 text-xs text-muted">
        {mode === "practice" ? "Practice mode: no timer, instant feedback after you submit, retry the questions you missed." : "Exam mode: the quiz timer runs and the quiz submits automatically when time is up."}
      </p>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={<ListChecks className="h-8 w-8" />} title="No quizzes match your filters" description="Try a different keyword or clear the filters." action={<Button variant="secondary" onClick={() => { setSearch(""); setCategory(""); setDifficulty(""); }}>Clear filters</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((q: any) => (
            <Card key={q.id} className="flex h-full flex-col">
              <div className="mb-2 flex items-center justify-between gap-2">
                <Badge className="border-line bg-raised text-muted">{q.category}</Badge>
                <Badge className={DIFFICULTY_STYLES[q.difficulty] || "border-line bg-raised text-muted"}>{q.difficulty}</Badge>
              </div>
              <h3 className="text-base font-bold">{q.title}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted">{q.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="h-3.5 w-3.5" /> {q.questionCount} questions
                </span>
                <span className="inline-flex items-center gap-1">
                  <Award className="h-3.5 w-3.5" /> {q.totalPoints} points
                </span>
                {q.timeLimit > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {Math.round(q.timeLimit / 60)} min
                  </span>
                )}
              </div>
              {user && q.attempts > 0 && (
                <div className="mt-2 text-xs text-muted">
                  Your best: <span className="font-semibold text-emerald-700">{q.bestAccuracy}%</span> · {q.attempts} attempt{q.attempts === 1 ? "" : "s"}
                </div>
              )}
              <Link to={`/quizzes/${q.id}?mode=${mode}`} className="mt-4">
                <Button className="w-full" variant={q.attempts > 0 ? "secondary" : "primary"}>
                  {q.attempts > 0 ? "Try again" : "Start quiz"}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function QuizPlayPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const userReady = useAuth((s) => s.ready);
  const mode = params.get("mode") === "exam" ? "exam" : "practice";
  const count = params.get("count");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ attempt: any; review: ReviewItem[]; wrongQuestionIds: number[]; newAchievements: any[] } | null>(null);
  const [only, setOnly] = useState<number[] | null>(null);
  const [key, setKey] = useState(0);

  const load = (retryIds?: number[], c?: string | null) => {
    setError("");
    setResult(null);
    const qs = new URLSearchParams();
    if (retryIds && retryIds.length) qs.set("only", retryIds.join(","));
    else if (id === "assessment") qs.set("count", "10");
    else if (c) qs.set("count", c);
    if (mode === "exam" || id === "assessment") qs.set("shuffle", "1");
    setOnly(retryIds && retryIds.length ? retryIds : null);
    api(`/quizzes/${id}${qs.toString() ? `?${qs.toString()}` : ""}`)
      .then((d) => {
        setData(d);
        setKey((k) => k + 1);
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    if (userReady) load(undefined, count);
  }, [id, mode, count, userReady]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={() => load()} /></div>;
  if (!data) return <PageLoader />;

  const quiz = data.quiz;
  const timed = (mode === "exam" || id === "assessment") && quiz.timeLimit > 0;
  const timeLimit = timed ? (id === "assessment" ? 10 * 60 : quiz.timeLimit) : undefined;

  const submit = async (answers: { questionId: number; answer: any }[], durationSec: number) => {
    if (!user) {
      toast.info("Log in to submit the quiz and save your score.");
      nav("/login", { state: { from: `/quizzes/${id}?mode=${mode}` } });
      return;
    }
    setSubmitting(true);
    try {
      const r = await api(`/quizzes/${quiz.id}/submit`, { body: { answers, durationSec, mode: only ? "retry" : mode } });
      setResult(r);
      for (const a of r.newAchievements || []) toast.success(`Badge earned: ${a.name}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/quizzes" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> Quiz arena
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300">{id === "assessment" ? "Skill assessment" : mode === "exam" ? "Exam mode" : "Practice mode"}</Badge>
            {only && <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">Retry: {only.length} missed question{only.length === 1 ? "" : "s"}</Badge>}
            <Badge className={DIFFICULTY_STYLES[quiz.difficulty] || "border-line bg-raised text-muted"}>{quiz.difficulty}</Badge>
            <span className="text-xs text-muted">{quiz.category}</span>
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{quiz.title}</h1>
          {quiz.description && <p className="mt-1 text-sm text-muted">{quiz.description}</p>}
        </div>
        {!result && <div className="text-sm text-muted">{data.questions.length} questions</div>}
      </div>

      {!result && !user && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
          <span>You are not logged in. You can see the questions, but you must log in to submit and save your score.</span>
          <Link to="/login" state={{ from: `/quizzes/${id}?mode=${mode}` }}>
            <Button size="sm" variant="secondary">Log in</Button>
          </Link>
        </div>
      )}

      {result ? (
        <QuizReport
          review={result.review}
          attempt={result.attempt}
          newAchievements={result.newAchievements}
          onRetryWrong={result.wrongQuestionIds.length ? () => load(result.wrongQuestionIds) : undefined}
          onRetry={() => load(undefined, count)}
          extraActions={
            <>
              {result.attempt?.id && (
                <Link to={`/quiz-attempts/${result.attempt.id}`}>
                  <Button size="sm" variant="secondary">
                    Open saved report
                  </Button>
                </Link>
              )}
              <Link to="/quizzes">
                <Button size="sm" variant="secondary">
                  Back to quiz arena
                </Button>
              </Link>
            </>
          }
        />
      ) : (
        <>
          {(mode === "exam" || id === "assessment") && !quiz.timeLimit && id !== "assessment" && (
            <div className="mb-4 rounded-xl border border-line bg-raised/40 px-4 py-2.5 text-xs text-muted">
              <Shuffle className="mr-1 inline h-3.5 w-3.5" /> This quiz has no fixed time limit, so the exam timer is not used. Questions are still shuffled.
            </div>
          )}
          <QuizRunner key={key} questions={data.questions} timed={timed} timeLimitSec={timeLimit} onSubmit={submit} submitting={submitting} submitLabel={only ? "Resubmit missed questions" : "Submit quiz"} />
        </>
      )}
    </div>
  );
}

export function AttemptReviewPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    api(`/quiz-attempts/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{data.attempt.quizTitle}</h1>
        <span className="text-xs text-muted">Attempt from {new Date(data.attempt.createdAt * 1000).toLocaleString()}</span>
      </div>
      <QuizReport
        review={data.review}
        attempt={data.attempt}
        extraActions={
          <Link to={`/quizzes/${data.attempt.quizId}?mode=practice`}>
            <Button size="sm">Retake this quiz</Button>
          </Link>
        }
      />
    </div>
  );
}
