import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Code2,
  Cpu,
  FlaskConical,
  FolderKanban,
  Lightbulb,
  ListChecks,
  Play,
  Rocket,
  Search,
  Wrench,
} from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageLoader, Skeleton } from "../components/ui";
import { CodeBlock } from "../components/CodeBlock";
import { Markdown } from "../components/Markdown";
import { DIFFICULTY_STYLES } from "../lib/utils";

export function ProjectsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [category, setCategory] = useState("");
  const user = useAuth((s) => s.user);

  const load = () => {
    setError("");
    const qs = new URLSearchParams();
    qs.set("limit", "60");
    if (search.trim()) qs.set("search", search.trim());
    if (difficulty) qs.set("difficulty", difficulty);
    if (category) qs.set("category", category);
    api(`/projects?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, difficulty, category, user?.id]);

  const items = data?.items ?? [];
  const grouped = ["Beginner", "Intermediate", "Advanced"];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader eyebrow="Project learning centre" title="Projects" subtitle="21 guided builds from a blinking LED to IoT environmental monitoring. Each project has a component list, pin table, construction steps, source code, testing procedure, common errors and a quiz. Save projects and mark them complete to earn XP." />

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Search projects…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto py-2" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="">All difficulties</option>
            {grouped.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select className="input w-auto py-2" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {(data?.categories ?? []).map((c: string) => (
              <option key={c} value={c}>
                {c}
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
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={<FolderKanban className="h-8 w-8" />} title="No projects match your filters" description="Try another keyword or clear the filters." action={<Button variant="secondary" onClick={() => { setSearch(""); setDifficulty(""); setCategory(""); }}>Clear filters</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((p: any) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="group block h-full">
              <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Badge className={DIFFICULTY_STYLES[p.difficulty] || "border-line bg-raised text-muted"}>{p.difficulty}</Badge>
                  <div className="flex items-center gap-1.5">
                    {p.status && <Badge className={p.status === "completed" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-electric-400/30 bg-electric-500/10 text-electric-300"}>{p.status.replace("_", " ")}</Badge>}
                    <span className="text-xs text-muted">{p.category}</span>
                  </div>
                </div>
                <h3 className="text-base font-bold group-hover:text-electric-300">{p.title}</h3>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{p.description}</p>
                <div className="mt-4 flex items-center gap-4 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5" /> {p.componentCount} components
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ListChecks className="h-3.5 w-3.5" /> {p.stepCount} steps
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const TOC = [
  { id: "overview", label: "Overview" },
  { id: "problem", label: "Problem statement" },
  { id: "objectives", label: "Objectives" },
  { id: "components", label: "Components & specs" },
  { id: "circuit", label: "Circuit diagram & pins" },
  { id: "steps", label: "Construction steps" },
  { id: "code", label: "Source code" },
  { id: "explanation", label: "Code explanation" },
  { id: "output", label: "Expected output" },
  { id: "testing", label: "Testing procedure" },
  { id: "errors", label: "Common errors" },
  { id: "applications", label: "Applications" },
  { id: "future", label: "Future improvements" },
];

export function ProjectDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const user = useAuth((s) => s.user);
  const nav = useNavigate();

  const load = () => {
    setError("");
    api(`/projects/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [id, user?.id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const p = data.project;
  const d = p.data;
  const status: string | null = data.status;

  const setStatus = async (next: "saved" | "in_progress" | "completed" | "unsave") => {
    if (!user) {
      toast.info("Log in to save projects and track your progress.");
      nav("/login", { state: { from: `/projects/${id}` } });
      return;
    }
    setSaving(true);
    try {
      if (next === "unsave") {
        await api(`/projects/${p.id}/save`, { method: "DELETE" });
        toast.success("Project removed from your saved list");
      } else {
        const r = await api("/projects/save", { body: { projectId: p.id, status: next } });
        if (r.xpAwarded > 0) toast.success(`Project completed! +${r.xpAwarded} XP`);
        else toast.success(next === "completed" ? "Project marked as completed" : next === "in_progress" ? "Project marked as in progress" : "Project saved");
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      }
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> All projects
      </Link>

      <div className="mb-8 rounded-3xl border border-line bg-gradient-to-br from-electric-500/15 via-violet-500/10 to-transparent p-6 sm:p-8">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge className={DIFFICULTY_STYLES[p.difficulty] || "border-line bg-raised text-muted"}>{p.difficulty}</Badge>
          <Badge className="border-line bg-panel/70 text-muted">{p.category}</Badge>
          {status && <Badge className={status === "completed" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-electric-400/30 bg-electric-500/10 text-electric-300"}>Your status: {status.replace("_", " ")}</Badge>}
        </div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{p.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">{p.description}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {status === "completed" ? (
            <Button variant="secondary" loading={saving} onClick={() => setStatus("in_progress")}>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Completed — mark as in progress
            </Button>
          ) : (
            <Button variant="success" loading={saving} onClick={() => setStatus("completed")}>
              <CheckCircle2 className="h-4 w-4" /> Mark as completed (+50 XP)
            </Button>
          )}
          <Button variant="secondary" loading={saving} onClick={() => setStatus("in_progress")} disabled={status === "in_progress"}>
            <Wrench className="h-4 w-4" /> {status === "in_progress" ? "In progress" : "Track as in progress"}
          </Button>
          {status ? (
            <Button variant="ghost" loading={saving} onClick={() => setStatus("unsave")}>
              <BookmarkCheck className="h-4 w-4" /> Saved — remove
            </Button>
          ) : (
            <Button variant="ghost" loading={saving} onClick={() => setStatus("saved")}>
              <Bookmark className="h-4 w-4" /> Save project
            </Button>
          )}
          {p.quiz && (
            <Link to={`/quizzes/${p.quiz.id}?mode=practice`}>
              <Button variant="outline">
                <ListChecks className="h-4 w-4" /> Project quiz ({p.quiz.questionCount} questions)
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
        <article className="min-w-0 space-y-6">
          <section id="overview">
            <h2 className="mb-2 text-xl font-bold">1. Project overview</h2>
            <Markdown text={d.overview} />
          </section>
          <section id="problem">
            <h2 className="mb-2 text-xl font-bold">2. Problem statement</h2>
            <Markdown text={d.problem} />
          </section>
          <section id="objectives">
            <h2 className="mb-2 text-xl font-bold">3. Objectives</h2>
            <ul className="space-y-1.5 text-body/90">
              {(d.objectives || []).map((o: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" /> {o}
                </li>
              ))}
            </ul>
          </section>
          <section id="components">
            <h2 className="mb-2 text-xl font-bold">4. Required components and specifications</h2>
            <div className="overflow-x-auto rounded-2xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Component</th>
                    <th className="px-4 py-2.5">Qty</th>
                    <th className="px-4 py-2.5">Specification / note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {(d.components || []).map((c: any, i: number) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5 font-medium">{c.name}</td>
                      <td className="px-4 py-2.5">{c.qty}</td>
                      <td className="px-4 py-2.5 text-muted">{c.spec}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="circuit">
            <h2 className="mb-2 text-xl font-bold">5. Circuit diagram and pin connections</h2>
            <Card className="mb-4">
              {d.diagram && <img src={d.diagram} alt={`${p.title} circuit diagram`} className="mb-4 w-full rounded-xl" />}
              <Markdown text={d.circuitDiagram || ""} />
            </Card>
            {(d.pinTable || []).length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-2.5">Component pin</th>
                      <th className="px-4 py-2.5">Board pin</th>
                      <th className="px-4 py-2.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {d.pinTable.map((r: any, i: number) => (
                      <tr key={i}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-electric-300">{r.componentPin}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{r.boardPin}</td>
                        <td className="px-4 py-2.5 text-muted">{r.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-muted">
              Tip: build and validate this wiring in the{" "}
              <Link to="/circuit-lab" className="link">
                Circuit Lab
              </Link>{" "}
              before you use real hardware.
            </p>
          </section>
          <section id="steps">
            <h2 className="mb-2 text-xl font-bold">6. Step-by-step construction</h2>
            <ol className="space-y-3">
              {(d.steps || []).map((s: string, i: number) => (
                <li key={i} className="flex gap-3 rounded-xl border border-line bg-panel/60 p-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-electric-500/15 text-xs font-bold text-electric-300">{i + 1}</span>
                  <div className="min-w-0">
                    <Markdown text={s} className="prose-lesson [&>p:last-child]:mb-0" />
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section id="code">
            <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
              <Code2 className="h-5 w-5 text-electric-400" /> 7. Arduino source code
            </h2>
            <CodeBlock code={d.sourceCode || "// No code for this project"} filename={`${p.slug.replace(/-/g, "_")}.ino`} />
          </section>
          <section id="explanation">
            <h2 className="mb-2 text-xl font-bold">8. Code explanation</h2>
            <Markdown text={d.codeExplanation || ""} />
          </section>
          <section id="output">
            <h2 className="mb-2 text-xl font-bold">9. Expected output</h2>
            <Card>
              <Markdown text={d.expectedOutput || ""} />
            </Card>
          </section>
          <section id="testing">
            <h2 className="mb-2 text-xl font-bold">10. Testing procedure</h2>
            <ul className="space-y-1.5 text-body/90">
              {(d.testing || []).map((t: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" /> {t}
                </li>
              ))}
            </ul>
          </section>
          <section id="errors">
            <h2 className="mb-2 text-xl font-bold">11. Common errors and fixes</h2>
            <div className="space-y-2.5">
              {(d.commonErrors || []).map((e: any, i: number) => (
                <div key={i} className="rounded-xl border border-amber-400/25 bg-amber-500/5 p-3.5">
                  <div className="flex items-start gap-2 text-sm font-semibold text-amber-700">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {e.error}
                  </div>
                  <div className="mt-1.5 text-sm text-muted">
                    <span className="font-semibold text-emerald-700">Fix: </span>
                    {e.fix}
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section id="applications">
            <h2 className="mb-2 text-xl font-bold">12. Real-world applications</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-body/90">
              {(d.applications || []).map((a: string, i: number) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
          <section id="future">
            <h2 className="mb-2 text-xl font-bold">13. Future improvements</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-body/90">
              {(d.futureImprovements || []).map((a: string, i: number) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>

          <div className="flex flex-wrap gap-2 border-t border-line pt-5">
            {p.quiz && (
              <Link to={`/quizzes/${p.quiz.id}?mode=practice`}>
                <Button>
                  <ListChecks className="h-4 w-4" /> Take the project quiz
                </Button>
              </Link>
            )}
            <Link to="/projects">
              <Button variant="secondary">
                <Rocket className="h-4 w-4" /> More projects
              </Button>
            </Link>
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-2xl border border-line bg-panel/70 p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">On this page</div>
            <ul className="space-y-1">
              {TOC.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-raised hover:text-body">
                    <ChevronRight className="h-3 w-3" /> {t.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
