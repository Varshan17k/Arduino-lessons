import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronRight, Clock, History, Info, LifeBuoy, RotateCcw, Trash2, Upload, XCircle } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState } from "../components/ui";
import { Icon, PageHeader, PageLoader, Spinner } from "../components/ui";
import { cn, timeAgo } from "../lib/utils";

interface TsQuestion {
  id: string;
  question: string;
  type: "boolean" | "choice";
  options?: string[];
  help?: string;
}
interface TsCategory {
  id: string;
  label: string;
  icon: string;
  description: string;
  questions: TsQuestion[];
}
interface HistoryItem {
  id: number;
  category: string;
  categoryLabel: string;
  description: string;
  status: string;
  createdAt: number;
  resolvedAt: number | null;
}

function AnalysisView({ analysis }: { analysis: any }) {
  if (!analysis) return null;
  return (
    <div className="space-y-4">
      {analysis.summary && (
        <div className="rounded-xl border border-electric-400/30 bg-electric-500/10 px-4 py-3 text-sm text-sky-100">{analysis.summary}</div>
      )}
      {analysis.likelyCauses?.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Possible causes, most likely first</h3>
          <div className="space-y-2.5">
            {analysis.likelyCauses.map((c: any, i: number) => (
              <div key={c.id || i} className="rounded-xl border border-line bg-raised/40 p-3.5">
                <div className="mb-1 flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-[11px] font-bold text-amber-700">{i + 1}</span>
                  <div>
                    <div className="text-sm font-bold">{c.title}</div>
                    {c.why && <div className="mt-0.5 text-xs text-muted">{c.why}</div>}
                  </div>
                </div>
                {c.steps?.length > 0 && (
                  <ul className="ml-7 mt-2 space-y-1 text-sm text-body/90">
                    {c.steps.map((s: string, si: number) => (
                      <li key={si} className="flex items-start gap-1.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-electric-400" /> {s}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {analysis.generalSteps?.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Safe diagnostic steps</h3>
          <ol className="ml-5 list-decimal space-y-1.5 text-sm text-body/90">
            {analysis.generalSteps.map((s: string, i: number) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {analysis.codeHints?.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Checks on the code you pasted</h3>
          <ul className="ml-5 list-disc space-y-1 text-sm text-body/90">
            {analysis.codeHints.map((s: string, i: number) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {analysis.evidenceNote && (
        <p className="flex items-start gap-2 rounded-xl border border-line bg-raised/30 px-3 py-2.5 text-xs text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> {analysis.evidenceNote}
        </p>
      )}
    </div>
  );
}

export default function TroubleshootingPage() {
  const [params, setParams] = useSearchParams();
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const nav = useNavigate();

  const [categories, setCategories] = useState<TsCategory[] | null>(null);
  const [catId, setCatId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [circuitNotes, setCircuitNotes] = useState("");
  const [screenshotName, setScreenshotName] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [caseId, setCaseId] = useState<number | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [status, setStatus] = useState<string>("open");

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewing, setViewing] = useState<any>(null);
  const [tab, setTab] = useState<"wizard" | "history">("wizard");

  useEffect(() => {
    api("/troubleshooting/categories")
      .then((r) => {
        setCategories(r.categories);
        const pre = params.get("category");
        if (pre && r.categories.some((c: TsCategory) => c.id === pre)) setCatId(pre);
      })
      .catch((e) => setError(e.message));
  }, []);

  const loadHistory = useCallback(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHistoryLoading(true);
    api("/troubleshooting/history")
      .then((r) => setHistory(r.items))
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, [user?.id]);
  useEffect(loadHistory, [user?.id, loadHistory]);

  const cat = categories?.find((c) => c.id === catId) || null;

  const pickCategory = (id: string) => {
    setCatId(id);
    setAnswers({});
    setDescription("");
    setCode("");
    setCircuitNotes("");
    setScreenshotName("");
    setAnalysis(null);
    setCaseId(null);
    setError("");
  };

  const analyze = async () => {
    if (!cat) return;
    if (!user) {
      toast.info("Log in to analyse a problem and keep a troubleshooting history.");
      nav("/login", { state: { from: "/troubleshooting" } });
      return;
    }
    setError("");
    setAnalyzing(true);
    try {
      const r = await api("/troubleshooting/analyze", {
        body: { category: cat.id, description, answers, code, circuitNotes, screenshotName },
      });
      setCaseId(r.id);
      setAnalysis(r.analysis);
      setStatus("open");
      loadHistory();
      toast.success("Analysis ready. Follow the diagnostic steps in order.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const setStatusFor = async (next: "resolved" | "unresolved") => {
    if (!caseId) return;
    try {
      const r = await api(`/troubleshooting/history/${caseId}`, { method: "PATCH", body: { status: next } });
      setStatus(next);
      toast.success(next === "resolved" ? "Marked as resolved. Good work!" : "Marked as unresolved. You can continue the steps or ask the AI assistant.");
      for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      loadHistory();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openCase = async (id: number) => {
    try {
      const r = await api(`/troubleshooting/history/${id}`);
      setViewing(r);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteCase = async (id: number) => {
    if (!confirm("Delete this troubleshooting case from your history?")) return;
    try {
      await api(`/troubleshooting/history/${id}`, { method: "DELETE" });
      if (viewing?.id === id) setViewing(null);
      if (caseId === id) setCaseId(null);
      toast.success("Case deleted");
      loadHistory();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const answeredCount = cat ? cat.questions.filter((q) => answers[q.id] !== undefined && answers[q.id] !== "").length : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader
        eyebrow="Troubleshooting centre"
        title="Fix hardware and code problems step by step"
        subtitle="Choose the problem, answer the diagnostic questions, paste your code or error text, and get a ranked list of likely causes with safe steps. Analysis is rule-based and uses only the information you provide."
        actions={
          user ? (
            <Button size="sm" variant="secondary" onClick={() => setTab("history")}>
              <History className="h-4 w-4" /> History ({history.length})
            </Button>
          ) : (
            <Link to="/login" state={{ from: "/troubleshooting" }}>
              <Button size="sm" variant="secondary">
                Log in to save cases
              </Button>
            </Link>
          )
        }
      />

      <div className="mb-5 flex gap-2">
        <Button size="sm" variant={tab === "wizard" ? "primary" : "secondary"} onClick={() => setTab("wizard")}>
          <LifeBuoy className="h-4 w-4" /> Diagnose a problem
        </Button>
        <Button size="sm" variant={tab === "history" ? "primary" : "secondary"} onClick={() => setTab("history")}>
          <History className="h-4 w-4" /> My history
        </Button>
      </div>

      {tab === "history" ? (
        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          <Card className="p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">Troubleshooting history</h2>
            {!user ? (
              <p className="text-sm text-muted">
                Log in to keep a history of your troubleshooting cases.{" "}
                <Link className="link" to="/login" state={{ from: "/troubleshooting" }}>
                  Log in
                </Link>
              </p>
            ) : historyLoading && history.length === 0 ? (
              <Spinner />
            ) : history.length === 0 ? (
              <EmptyState icon={<LifeBuoy className="h-7 w-7" />} title="No cases yet" description="Analyse a problem in the wizard. Solved or unsolved, each case is saved here." />
            ) : (
              <ul className="space-y-2">
                {history.map((h) => (
                  <li key={h.id}>
                    <button onClick={() => openCase(h.id)} className={cn("flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition", viewing?.id === h.id ? "border-electric-400 bg-electric-500/10" : "border-line bg-raised/40 hover:border-electric-400/50")}>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{h.categoryLabel}</div>
                        <div className="truncate text-xs text-muted">{h.description || "No description"}</div>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                          <Clock className="h-3 w-3" /> {timeAgo(h.createdAt)}
                        </div>
                      </div>
                      <Badge className={h.status === "resolved" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : h.status === "unresolved" ? "border-rose-400/30 bg-rose-500/10 text-rose-700" : "border-amber-400/30 bg-amber-500/10 text-amber-700"}>{h.status}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div>
            {viewing ? (
              <Card className="p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">{viewing.analysis?.categoryLabel || categories?.find((c) => c.id === viewing.category)?.label || viewing.category}</h2>
                    <div className="text-xs text-muted">
                      Saved {new Date(viewing.createdAt * 1000).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={viewing.status === "resolved" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : viewing.status === "unresolved" ? "border-rose-400/30 bg-rose-500/10 text-rose-700" : "border-amber-400/30 bg-amber-500/10 text-amber-700"}>{viewing.status}</Badge>
                    <Button size="sm" variant="ghost" onClick={() => deleteCase(viewing.id)} aria-label="Delete case">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {viewing.description && (
                  <div className="mb-4 rounded-xl border border-line bg-raised/40 px-3.5 py-2.5 text-sm">
                    <span className="text-xs font-bold uppercase tracking-wide text-muted">Your description: </span>
                    {viewing.description}
                  </div>
                )}
                <AnalysisView analysis={viewing.analysis} />
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  {viewing.status !== "resolved" ? (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={async () => {
                        try {
                          await api(`/troubleshooting/history/${viewing.id}`, { method: "PATCH", body: { status: "resolved" } });
                          toast.success("Marked as resolved");
                          openCase(viewing.id);
                          loadHistory();
                        } catch (e: any) {
                          toast.error(e.message);
                        }
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Mark resolved
                    </Button>
                  ) : (
                    <Badge className="border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                    </Badge>
                  )}
                  <Link to="/assistant">
                    <Button size="sm" variant="secondary">
                      Ask the AI assistant for more help
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
              <EmptyState icon={<History className="h-8 w-8" />} title="Select a case" description="Pick a case from the list to see its analysis again, or start a new diagnosis." />
            )}
          </div>
        </div>
      ) : !categories ? (
        error ? <ErrorState message={error} /> : <PageLoader />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* CATEGORIES */}
          <aside>
            <Card className="p-3">
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted">1. Select the problem</h2>
              <div className="max-h-[560px] space-y-1 overflow-y-auto pr-1">
                {categories.map((c) => (
                  <button key={c.id} onClick={() => pickCategory(c.id)} className={cn("flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition", catId === c.id ? "border-electric-400 bg-electric-500/10" : "border-transparent hover:bg-raised")}>
                    <Icon name={c.icon} className={cn("mt-0.5 h-4 w-4 shrink-0", catId === c.id ? "text-electric-300" : "text-muted")} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{c.label}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          </aside>

          {/* WIZARD */}
          <div className="min-w-0 space-y-4">
            {!cat ? (
              <EmptyState icon={<LifeBuoy className="h-8 w-8" />} title="Choose a problem on the left" description="There are 14 problem categories, from 'Arduino not detected' to 'Circuit connection errors'. Each one asks a few targeted questions." />
            ) : (
              <>
                <Card className="p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">{cat.label}</h2>
                      <p className="mt-0.5 text-sm text-muted">{cat.description}</p>
                    </div>
                    <button onClick={() => setCatId(null)} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted hover:text-body">
                      <ArrowLeft className="h-3.5 w-3.5" /> Change
                    </button>
                  </div>

                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">
                    2. Diagnostic questions ({answeredCount}/{cat.questions.length})
                  </h3>
                  <div className="space-y-3">
                    {cat.questions.map((q) => (
                      <div key={q.id} className="rounded-xl border border-line bg-raised/30 p-3.5">
                        <div className="mb-2 text-sm font-medium">{q.question}</div>
                        {q.type === "boolean" ? (
                          <div className="flex gap-2">
                            {[
                              { v: true, l: "Yes" },
                              { v: false, l: "No" },
                            ].map((o) => (
                              <button
                                key={String(o.v)}
                                onClick={() => setAnswers((a) => ({ ...a, [q.id]: o.v }))}
                                className={cn("rounded-lg border px-4 py-1.5 text-sm font-semibold transition", answers[q.id] === o.v ? "border-electric-400 bg-electric-500/15 text-electric-300" : "border-line bg-panel text-muted hover:text-body")}
                              >
                                {o.l}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <select className="input py-2 text-sm" value={String(answers[q.id] ?? "")} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}>
                            <option value="">Choose an answer…</option>
                            {(q.options || []).map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        )}
                        {q.help && <p className="mt-1.5 text-xs text-muted">{q.help}</p>}
                      </div>
                    ))}
                  </div>

                  <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-muted">3. Add evidence (optional)</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="label">Describe the problem</label>
                      <textarea className="input min-h-[70px]" maxLength={4000} placeholder="What happens? What did you expect? When did it start?" value={description} onChange={(e) => setDescription(e.target.value)} />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label className="label">Paste your code</label>
                        <textarea className="input min-h-[110px] font-mono text-xs" maxLength={20000} placeholder="void setup() { ... }" value={code} onChange={(e) => setCode(e.target.value)} />
                      </div>
                      <div className="space-y-3">
                        <div>
                          <label className="label">Circuit notes or wiring list</label>
                          <textarea className="input min-h-[70px]" maxLength={2000} placeholder="e.g. LED anode → D9, cathode → 220 Ω → GND" value={circuitNotes} onChange={(e) => setCircuitNotes(e.target.value)} />
                        </div>
                        <div>
                          <label className="label">Error screenshot or circuit image</label>
                          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line bg-raised/40 px-3 py-2.5 text-xs text-muted hover:border-electric-400/50">
                            <Upload className="h-4 w-4" />
                            <span className="truncate">{screenshotName || "Choose an image (PNG, JPG)"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                setScreenshotName(f ? f.name.slice(0, 120) : "");
                              }}
                            />
                          </label>
                          <p className="mt-1 text-[11px] text-muted">Only the file name is recorded. The server does not read or store the image content in this build.</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {error && <div className="mt-3"><ErrorState message={error} /></div>}

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Button onClick={analyze} loading={analyzing}>
                      <LifeBuoy className="h-4 w-4" /> Analyse my problem
                    </Button>
                    <span className="text-xs text-muted">The analysis uses your answers and text only. It is guidance, not a hardware inspection.</span>
                  </div>
                </Card>

                {analysis && (
                  <Card className="p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 text-lg font-bold">
                        <AlertTriangle className="h-5 w-5 text-amber-400" /> Analysis for: {cat.label}
                      </h2>
                      <Button size="sm" variant="ghost" onClick={() => { setAnalysis(null); setCaseId(null); }}>
                        <RotateCcw className="h-3.5 w-3.5" /> Start over
                      </Button>
                    </div>
                    <AnalysisView analysis={analysis} />
                    <div className="mt-6 rounded-2xl border border-line bg-raised/40 p-4">
                      <div className="mb-2 text-sm font-bold">Did this solve your problem?</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant={status === "resolved" ? "success" : "secondary"} onClick={() => setStatusFor("resolved")}>
                          <CheckCircle2 className="h-4 w-4" /> Yes, mark as resolved
                        </Button>
                        <Button size="sm" variant={status === "unresolved" ? "danger" : "secondary"} onClick={() => setStatusFor("unresolved")}>
                          <XCircle className="h-4 w-4" /> No, still not working
                        </Button>
                        {status === "unresolved" && (
                          <Link to="/assistant" className="inline-flex items-center gap-1 text-sm font-semibold text-electric-400 hover:text-electric-300">
                            Ask the AI assistant with your code <ChevronRight className="h-4 w-4" />
                          </Link>
                        )}
                      </div>
                      {user && <p className="mt-2 text-xs text-muted">This case is saved in your troubleshooting history and shown on your profile.</p>}
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
