import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Award, CheckCircle2, ChevronRight, Clock, ExternalLink, FlaskConical, Lightbulb, ListChecks, Terminal, Video } from "lucide-react";
import { api, ApiError, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, ErrorState, PageLoader } from "../components/ui";
import { QuizReport, QuizRunner, type ReviewItem } from "../components/Quiz";
import { CodeBlock } from "../components/CodeBlock";
import { Markdown } from "../components/Markdown";
import { cn, fmtMinutes } from "../lib/utils";
import { accent } from "../lib/utils";

export default function LessonPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const [data, setData] = useState<any>(null);
  const [courseOutline, setCourseOutline] = useState<any>(null);
  const [error, setError] = useState("");
  const [completing, setCompleting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const secondsRef = useRef(0);
  const lessonIdRef = useRef<number | null>(null);

  // quiz state
  const [quizQuestions, setQuizQuestions] = useState<any[] | null>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [result, setResult] = useState<{ attempt: any; review: ReviewItem[]; wrongQuestionIds: number[]; newAchievements: any[] } | null>(null);
  const [onlyIds, setOnlyIds] = useState<number[] | null>(null);

  const load = () => {
    setError("");
    setData(null);
    setResult(null);
    setQuizQuestions(null);
    setQuizOpen(false);
    setOnlyIds(null);
    api(`/lessons/${id}`)
      .then((d) => {
        setData(d);
        setCompleted(d.progress.completed);
        lessonIdRef.current = d.lesson.id;
        secondsRef.current = 0;
        // Access time ping: flush time spent every 30 s
        api(`/lessons/${d.lesson.id}/access`, { body: { seconds: 1 } }).catch(() => {});
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, [id]);

  // fetch the course outline for the sidebar once we know the course id
  useEffect(() => {
    if (!data?.lesson?.course?.id) return;
    api(`/courses/${data.lesson.course.id}`)
      .then(setCourseOutline)
      .catch(() => setCourseOutline(null));
  }, [data?.lesson?.course?.id]);

  // time tracking on lesson page
  useEffect(() => {
    if (!data || !user) return;
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") secondsRef.current += 5;
    }, 5000);
    const flush = setInterval(() => {
      const secs = secondsRef.current;
      if (secs >= 15 && lessonIdRef.current) {
        secondsRef.current = 0;
        api(`/lessons/${lessonIdRef.current}/access`, { body: { seconds: secs } }).catch(() => {});
      }
    }, 30000);
    const onUnload = () => {
      const secs = secondsRef.current;
      if (secs >= 15 && lessonIdRef.current) {
        const token = localStorage.getItem("aa_token");
        if (token) {
          fetch(`/api/lessons/${lessonIdRef.current}/access`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ seconds: secs }) }).catch(() => {});
        }
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      clearInterval(tick);
      clearInterval(flush);
      window.removeEventListener("beforeunload", onUnload);
      onUnload();
    };
  }, [data?.lesson?.id, user?.id]);

  const complete = async () => {
    if (!user) {
      toast.info("Log in to save your progress.");
      nav("/login", { state: { from: `/lessons/${id}` } });
      return;
    }
    setCompleting(true);
    try {
      const r = await api(`/lessons/${data.lesson.id}/complete`, { body: { seconds: Math.min(secondsRef.current, 600) } });
      secondsRef.current = 0;
      setCompleted(true);
      if (r.xpAwarded > 0) toast.success(`Lesson completed! +${r.xpAwarded} XP`);
      else toast.success("Lesson marked as completed");
      for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      if (courseOutline) {
        api(`/courses/${data.lesson.course.id}`).then(setCourseOutline).catch(() => {});
      }
      if (r.courseProgress?.progressPct === 100 && r.courseProgress?.lessonCount > 0) {
        toast.success("You completed the whole course!");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCompleting(false);
    }
  };

  const openQuiz = async (retryIds?: number[]) => {
    if (!user) {
      toast.info("Log in to take the lesson quiz and save your score.");
      nav("/login", { state: { from: `/lessons/${id}` } });
      return;
    }
    setQuizLoading(true);
    setResult(null);
    try {
      const qs = retryIds && retryIds.length ? `?only=${retryIds.join(",")}` : "";
      const r = await api(`/quizzes/${data.lesson.quiz.id}${qs}`);
      setQuizQuestions(r.questions);
      setOnlyIds(retryIds && retryIds.length ? retryIds : null);
      setQuizOpen(true);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setQuizLoading(false);
    }
  };

  const submitQuiz = async (answers: { questionId: number; answer: any }[], durationSec: number) => {
    setQuizSubmitting(true);
    try {
      const r = await api(`/quizzes/${data.lesson.quiz.id}/submit`, { body: { answers, durationSec, mode: onlyIds ? "retry" : "practice" } });
      setResult(r);
      for (const a of r.newAchievements || []) toast.success(`Badge earned: ${a.name}`);
      const acc = r.attempt.accuracy;
      if (acc >= 70 && !completed) {
        await complete();
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setQuizSubmitting(false);
    }
  };

  const outlineLessons = useMemo(() => (courseOutline ? courseOutline.modules.flatMap((m: any) => m.lessons.map((l: any) => ({ ...l, moduleTitle: m.title }))) : []), [courseOutline]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const l = data.lesson;
  const c = l.content || {};
  const sections: { heading: string; body: string }[] = c.sections || [];
  const acc = accent(l.course.accent);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to={`/courses/${l.course.id}`} className="inline-flex items-center gap-1.5 hover:text-body">
          <ArrowLeft className="h-4 w-4" /> {l.course.title}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span>{l.module.title}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <div className="mb-6">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300">
                Lesson {l.position.index} of {l.position.total}
              </Badge>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Clock className="h-3.5 w-3.5" /> {l.duration} min
              </span>
              {completed && (
                <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </Badge>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{l.title}</h1>
            {l.summary && <p className="mt-2 text-base text-muted">{l.summary}</p>}
          </div>

          {l.videoUrl && (
            <Card className="mb-6 p-0">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm font-semibold">
                <Video className="h-4 w-4 text-electric-400" /> Lesson video
              </div>
              <video src={l.videoUrl} controls className="aspect-video w-full rounded-b-2xl bg-black" />
            </Card>
          )}

          {c.simulated && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-electric-400/30 bg-electric-500/10 px-4 py-3 text-sm text-sky-100">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-electric-300" />
              <div>
                <span className="font-semibold">Try it in the simulator: </span>
                {c.simulated}
                <Link to="/circuit-lab" className="ml-1.5 font-semibold text-electric-300 underline underline-offset-4">
                  Open Circuit Lab
                </Link>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {sections.map((s, i) => (
              <section key={i} className="mb-5">
                <h2 className="mb-2 text-lg font-bold text-body">{s.heading}</h2>
                <Markdown text={s.body} />
              </section>
            ))}
          </div>

          {c.code?.source && (
            <div className="mb-6">
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
                <Terminal className="h-5 w-5 text-electric-400" /> Example code
              </h2>
              <CodeBlock code={c.code.source} lines={c.code.lines} filename={`${l.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.ino`} />
            </div>
          )}

          {c.expectedOutput && (
            <Card className="mb-5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-electric-300">
                <Terminal className="h-4 w-4" /> Expected output
              </h3>
              <Markdown text={c.expectedOutput} />
            </Card>
          )}

          {c.activity && (
            <Card className="mb-6 border-violet-400/30 bg-violet-500/5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-violet-300">
                <FlaskConical className="h-4 w-4" /> Practical activity
              </h3>
              <Markdown text={c.activity} />
              <p className="mt-2 text-xs text-muted">Tip: build the circuit in the Circuit Lab to check your wiring before you use real hardware.</p>
            </Card>
          )}

          {/* COMPLETE */}
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-line bg-panel/70 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-semibold">{completed ? "You completed this lesson" : "Finished reading?"}</div>
              <div className="text-sm text-muted">
                {user ? (completed ? "Your progress is saved. Continue to the next lesson or try the quiz." : "Mark it complete to earn 10 XP and update your progress.") : "Log in to save your progress and earn XP."}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              {completed ? (
                <Badge className="h-10 border-emerald-400/30 bg-emerald-500/10 px-3 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Completed
                </Badge>
              ) : (
                <Button onClick={complete} loading={completing}>
                  <CheckCircle2 className="h-4 w-4" /> Mark as complete
                </Button>
              )}
            </div>
          </div>

          {/* LESSON QUIZ */}
          {l.quiz && (
            <section className="mb-8">
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
                <ListChecks className="h-5 w-5 text-electric-400" /> Lesson quiz
              </h2>
              {!quizOpen && !result && (
                <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold">{l.quiz.title}</div>
                    <div className="text-sm text-muted">
                      {l.quiz.questionCount} question{l.quiz.questionCount === 1 ? "" : "s"} · instant feedback with explanations. Score 70% or more and the lesson is marked complete.
                    </div>
                  </div>
                  <Button onClick={() => openQuiz()} loading={quizLoading} className="shrink-0">
                    Start quiz <ArrowRight className="h-4 w-4" />
                  </Button>
                </Card>
              )}
              {quizOpen && quizQuestions && !result && (
                <QuizRunner questions={quizQuestions} onSubmit={submitQuiz} submitting={quizSubmitting} submitLabel="Check my answers" />
              )}
              {result && (
                <QuizReport
                  review={result.review}
                  attempt={result.attempt}
                  newAchievements={result.newAchievements}
                  onRetryWrong={result.wrongQuestionIds.length ? () => openQuiz(result.wrongQuestionIds) : undefined}
                  onRetry={() => openQuiz()}
                />
              )}
            </section>
          )}

          {/* PREV / NEXT */}
          <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
            {l.prev ? (
              <Link to={`/lessons/${l.prev.id}`} className="group flex max-w-[48%] items-center gap-2 rounded-xl border border-line bg-raised/40 px-4 py-3 transition hover:border-electric-400/50">
                <ArrowLeft className="h-4 w-4 shrink-0 text-muted" />
                <span className="min-w-0">
                  <span className="block text-[11px] uppercase tracking-wide text-muted">Previous</span>
                  <span className="block truncate text-sm font-semibold">{l.prev.title}</span>
                </span>
              </Link>
            ) : (
              <span />
            )}
            {l.next && (
              <Link to={`/lessons/${l.next.id}`} className="group ml-auto flex max-w-[48%] items-center gap-2 rounded-xl border border-line bg-raised/40 px-4 py-3 text-right transition hover:border-electric-400/50">
                <span className="min-w-0">
                  <span className="block text-[11px] uppercase tracking-wide text-muted">Next</span>
                  <span className="block truncate text-sm font-semibold">{l.next.title}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-electric-400" />
              </Link>
            )}
          </div>
        </article>

        {/* SIDEBAR */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-line bg-panel/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className={`flex items-center gap-2 text-sm font-bold ${acc.text}`}>
                <Lightbulb className="h-4 w-4" /> Course contents
              </div>
              {courseOutline && (
                <span className="text-xs text-muted">
                  {courseOutline.course.completedLessons}/{courseOutline.course.lessonCount}
                </span>
              )}
            </div>
            {outlineLessons.length === 0 ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-8 animate-pulse rounded-lg bg-raised" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {courseOutline.modules.map((m: any) => (
                  <div key={m.id}>
                    <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">{m.title}</div>
                    <ul className="space-y-0.5">
                      {m.lessons.map((x: any) => (
                        <li key={x.id}>
                          <Link
                            to={`/lessons/${x.id}`}
                            className={cn(
                              "flex items-start gap-2 rounded-lg px-2 py-1.5 text-[13px] transition",
                              x.id === l.id ? "bg-electric-500/15 font-semibold text-electric-300" : "text-muted hover:bg-raised hover:text-body",
                            )}
                          >
                            {x.completed ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" /> : <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border border-line" />}
                            <span className="min-w-0 flex-1">{x.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            <Link to={`/courses/${l.course.id}`} className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-electric-400 hover:text-electric-300">
              <ExternalLink className="h-3.5 w-3.5" /> Open full course page
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
