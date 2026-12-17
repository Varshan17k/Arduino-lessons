import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, CircuitBoard, Cpu, ExternalLink, FlaskConical, Search, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";
import { api } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageLoader, Skeleton } from "../components/ui";
import { CodeBlock } from "../components/CodeBlock";
import { Markdown } from "../components/Markdown";

export function ComponentsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const load = () => {
    setError("");
    const qs = new URLSearchParams();
    qs.set("limit", "24");
    qs.set("page", String(page));
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    api(`/components?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    setPage(1);
  }, [search, category]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, category, page]);

  const items = data?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader eyebrow="Knowledge base" title="Component and module library" subtitle="Search by name, part number or category. Each entry lists verified datasheet links, pin descriptions, electrical specifications, applications, common mistakes and a practical experiment." />

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Search e.g. DHT11, resistor, 1N4007, I2C…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto py-2" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {(data?.categories ?? []).map((c: string) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={<CircuitBoard className="h-8 w-8" />} title="No components found" description="Try another search word, a part number like 'HC-SR04', or clear the category filter." action={<Button variant="secondary" onClick={() => { setSearch(""); setCategory(""); }}>Clear filters</Button>} />
      ) : (
        <>
          <div className="mb-4 text-sm text-muted">
            {data.total} entr{data.total === 1 ? "y" : "ies"}
            {data.pages > 1 ? ` · page ${data.page} of ${data.pages}` : ""}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c: any) => (
              <Link key={c.id} to={`/components/${c.id}`} className="group block h-full">
                <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Badge className="border-electric-400/25 bg-electric-500/10 text-electric-300">{c.category}</Badge>
                    <span className="text-xs text-muted">{c.kind === "module" ? "Sensor / module" : "Component"}</span>
                  </div>
                  <h3 className="text-base font-bold group-hover:text-electric-300">{c.name}</h3>
                  <div className="font-mono text-xs text-muted">{c.partNumber}</div>
                  <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted">{c.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.interface && <span className="chip">{c.interface}</span>}
                    {c.voltage && <span className="chip">{c.voltage}</span>}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          {data.pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-sm text-muted">
                Page {data.page} / {data.pages}
              </span>
              <Button variant="secondary" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ListBlock({ title, items, icon }: { title: string; items: string[] | undefined; icon: React.ReactNode }) {
  if (!items || items.length === 0) return null;
  return (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
        {icon} {title}
      </h2>
      <ul className="space-y-1.5 text-sm text-body/90">
        {items.map((t, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-electric-400" /> {t}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ComponentDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    api(`/components/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const c = data.component;
  const d = c.data || {};
  const specs: Record<string, string> = d.specs || {};
  const simLabel = d.simulate === "supported" ? "Simulation supported in Circuit Lab" : d.simulate === "partial" ? "Partially simulated in Circuit Lab" : "Display / validation only in Circuit Lab";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/components" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-body">
        <ArrowLeft className="h-4 w-4" /> Component library
      </Link>

      <div className="mb-8 rounded-3xl border border-line bg-gradient-to-br from-electric-500/15 via-violet-500/10 to-transparent p-6 sm:p-8">
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300">{c.category}</Badge>
          <Badge className="border-line bg-panel/70 text-muted">{c.kind === "module" ? "Sensor / module" : "Component"}</Badge>
          {d.interface && <Badge className="border-line bg-panel/70 text-muted">{d.interface}</Badge>}
          {d.voltage && <Badge className="border-line bg-panel/70 text-muted">{d.voltage}</Badge>}
        </div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{c.name}</h1>
        <div className="mt-1 font-mono text-sm text-electric-300">{c.partNumber}</div>
        <p className="mt-3 max-w-3xl text-sm text-muted">{c.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {c.datasheetUrl && (
            <a href={c.datasheetUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-4 w-4" /> Manufacturer datasheet
              </Button>
            </a>
          )}
          <span className="text-xs text-muted">{simLabel}</span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <h2 className="mb-2 text-base font-bold">What it is and why it is used</h2>
            <Markdown text={d.what || ""} />
            <Markdown text={d.why || ""} />
          </Card>
          <Card>
            <h2 className="mb-2 text-base font-bold">How it works</h2>
            <Markdown text={d.how || ""} />
            {d.inside && (
              <>
                <h3 className="mb-1 mt-4 text-sm font-bold uppercase tracking-wide text-muted">Internal working principle</h3>
                <Markdown text={d.inside} />
              </>
            )}
          </Card>
          {(d.symbol || d.circuit) && (
            <Card>
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
                <CircuitBoard className="h-4 w-4 text-electric-400" /> Circuit symbol and example circuit
              </h2>
              {d.symbol && <Markdown text={d.symbol} />}
              {d.circuit && <Markdown text={d.circuit} />}
            </Card>
          )}
          {d.exampleCode && (
            <div>
              <h2 className="mb-2 text-base font-bold">Example program</h2>
              <CodeBlock code={d.exampleCode} filename={`${c.slug}.ino`} />
            </div>
          )}
          {d.experiment && (
            <Card className="border-violet-400/30 bg-violet-500/5">
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-violet-200">
                <FlaskConical className="h-4 w-4" /> Practical experiment
              </h2>
              <Markdown text={d.experiment} />
            </Card>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <ListBlock title="Practical applications" items={d.applications} icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />} />
            <ListBlock title="Advantages" items={d.advantages} icon={<ThumbsUp className="h-4 w-4 text-electric-400" />} />
            <ListBlock title="Limitations" items={d.limitations} icon={<ThumbsDown className="h-4 w-4 text-amber-400" />} />
            <ListBlock title="Common mistakes" items={d.mistakes} icon={<AlertTriangle className="h-4 w-4 text-rose-400" />} />
          </div>
        </div>

        <aside className="space-y-5">
          <Card>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Cpu className="h-4 w-4 text-electric-400" /> Pin configuration
            </h2>
            {d.pins && d.pins.length > 0 ? (
              <ul className="divide-y divide-line/70 text-sm">
                {d.pins.map((p: any, i: number) => (
                  <li key={i} className="flex items-start gap-2 py-2">
                    <span className="w-24 shrink-0 font-mono text-xs font-semibold text-electric-300">{p.name}</span>
                    <span className="text-muted">{p.role}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">See the datasheet for the pin configuration.</p>
            )}
          </Card>
          {Object.keys(specs).length > 0 && (
            <Card>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Electrical specifications</h2>
              <dl className="divide-y divide-line/70 text-sm">
                {Object.entries(specs).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 py-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-body/90">{String(v)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-[11px] text-muted">Typical values from the manufacturer datasheet. Always check the linked datasheet for exact limits.</p>
            </Card>
          )}
          {d.boards && d.boards.length > 0 && (
            <Card>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Compatible boards</h2>
              <div className="flex flex-wrap gap-1.5">
                {d.boards.map((b: string) => (
                  <span key={b} className="chip">
                    {b}
                  </span>
                ))}
              </div>
            </Card>
          )}
          <Card>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Voltage and safety note</h2>
            <p className="text-sm text-muted">{d.voltageNote || d.voltage || "Check the datasheet."}</p>
          </Card>
          <Link to="/circuit-lab" className="block">
            <Button variant="secondary" className="w-full">
              <CircuitBoard className="h-4 w-4" /> Use it in Circuit Lab
            </Button>
          </Link>
          <Link to="/assistant" className="block">
            <Button variant="outline" className="w-full">
              <BookOpen className="h-4 w-4" /> Ask the AI assistant
            </Button>
          </Link>
        </aside>
      </div>
    </div>
  );
}
