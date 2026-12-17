import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Clock, Filter, Layers, Play, Search } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, Icon, PageHeader, PageLoader, Progress, Skeleton } from "../components/ui";
import { accent, DIFFICULTY_STYLES, fmtMinutes } from "../lib/utils";

export function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("search") || "");
  const [category, setCategory] = useState(params.get("category") || "");
  const [difficulty, setDifficulty] = useState(params.get("difficulty") || "");
  const user = useAuth((s) => s.user);

  const load = () => {
    setError("");
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    if (difficulty) qs.set("difficulty", difficulty);
    qs.set("limit", "50");
    api(`/courses?${qs.toString()}`)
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
      <PageHeader eyebrow="Curriculum" title="Courses" subtitle="Seven levels: electronics fundamentals, components, Arduino, sensors, microcontrollers, ESP32 and IoT, and advanced electronics. Progress is saved to your account." />

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Search courses…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Filter className="h-3.5 w-3.5" /> Filter
          </span>
          <select className="input w-auto py-2" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {(data?.categories ?? []).map((c: string) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select className="input w-auto py-2" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="">All difficulties</option>
            {["Beginner", "Intermediate", "Advanced", "Expert"].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-60" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No courses match your filters" description="Try a different search word or clear the filters." action={<Button variant="secondary" onClick={() => { setSearch(""); setCategory(""); setDifficulty(""); }}>Clear filters</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((c: any, i: number) => {
            const acc = accent(c.accent);
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.25) }}>
                <Link to={`/courses/${c.id}`} className="group block h-full">
                  <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${acc.gradient} ${acc.text} ring-1 ${acc.ring}`}>
                        <Icon name={c.icon} className="h-6 w-6" />
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Badge className="border-line bg-raised text-muted">Level {c.level}</Badge>
                        <Badge className={DIFFICULTY_STYLES[c.difficulty] || "border-line bg-raised text-muted"}>{c.difficulty}</Badge>
                      </div>
                    </div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted">{c.category}</div>
                    <h3 className="mt-0.5 text-lg font-bold group-hover:text-electric-300">{c.title}</h3>
                    <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{c.subtitle || c.description}</p>
                    <div className="mt-4 flex items-center gap-4 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" /> {c.lessonCount} lessons
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" /> {c.moduleCount} modules
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {fmtMinutes(c.duration)}
                      </span>
                    </div>
                    {user && (
                      <div className="mt-4">
                        <div className="mb-1 flex justify-between text-xs text-muted">
                          <span>{c.completedLessons} of {c.lessonCount} completed</span>
                          <span>{c.progressPct}%</span>
                        </div>
                        <Progress value={c.progressPct} barClassName={acc.bar} />
                      </div>
                    )}
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CourseDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const user = useAuth((s) => s.user);
  const nav = useNavigate();

  const load = () => {
    setError("");
    api(`/courses/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [id, user?.id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const c = data.course;
  const acc = accent(c.accent);
  const allLessons = data.modules.flatMap((m: any) => m.lessons);
  const nextLesson = allLessons.find((l: any) => !l.completed) || allLessons[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link to="/courses" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> All courses
      </Link>

      <div className={`relative mb-8 overflow-hidden rounded-3xl border border-line bg-gradient-to-br ${acc.gradient} p-6 sm:p-8`}>
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-panel/80 ${acc.text} ring-1 ${acc.ring}`}>
            <Icon name={c.icon} className="h-8 w-8" />
          </div>
          <div className="flex-1">
            <div className="mb-2 flex flex-wrap gap-1.5">
              <Badge className="border-line bg-panel/70 text-muted">Level {c.level}</Badge>
              <Badge className={DIFFICULTY_STYLES[c.difficulty] || "border-line bg-raised text-muted"}>{c.difficulty}</Badge>
              <Badge className="border-line bg-panel/70 text-muted">{c.category}</Badge>
            </div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{c.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{c.description}</p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4" /> {c.lessonCount} lessons</span>
              <span className="inline-flex items-center gap-1.5"><Layers className="h-4 w-4" /> {c.moduleCount} modules</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> {fmtMinutes(c.duration)}</span>
            </div>
          </div>
          <div className="w-full shrink-0 md:w-56">
            {user ? (
              <>
                <div className="mb-2 flex justify-between text-xs text-muted">
                  <span>{c.completedLessons} / {c.lessonCount} lessons</span>
                  <span className="font-bold text-body">{c.progressPct}%</span>
                </div>
                <Progress value={c.progressPct} barClassName={acc.bar} />
                {nextLesson && (
                  <Link to={`/lessons/${nextLesson.id}`} className="mt-4 block">
                    <Button className="w-full">
                      <Play className="h-4 w-4" /> {c.completedLessons > 0 ? "Continue learning" : "Start course"}
                    </Button>
                  </Link>
                )}
              </>
            ) : (
              <Link to="/login" state={{ from: `/courses/${c.id}` }}>
                <Button className="w-full" size="lg">
                  Log in to track progress
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {data.modules.map((m: any, mi: number) => {
          const done = m.lessons.filter((l: any) => l.completed).length;
          return (
            <Card key={m.id} className="p-0">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-xs font-bold ${acc.text}`}>{mi + 1}</span>
                  <div>
                    <h2 className="font-bold">{m.title}</h2>
                    <div className="text-xs text-muted">
                      {done} of {m.lessons.length} lessons completed
                    </div>
                  </div>
                </div>
                {user && <Badge className="border-line bg-raised text-muted">{Math.round((done / Math.max(1, m.lessons.length)) * 100)}%</Badge>}
              </div>
              <ul className="divide-y divide-line/70">
                {m.lessons.map((l: any, li: number) => (
                  <li key={l.id}>
                    <Link to={`/lessons/${l.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-raised/60">
                      {l.completed ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Circle className="h-5 w-5 shrink-0 text-muted/60" />}
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-raised text-[11px] font-bold ${acc.text}`}>{li + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{l.title}</span>
                        {l.summary && <span className="block truncate text-xs text-muted">{l.summary}</span>}
                      </span>
                      {l.quiz && <Badge className="hidden border-line bg-raised text-muted sm:inline-flex">{l.quiz.questionCount} quiz Q</Badge>}
                      <span className="hidden shrink-0 items-center gap-1 text-xs text-muted sm:inline-flex">
                        <Clock className="h-3.5 w-3.5" /> {l.duration} min
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
