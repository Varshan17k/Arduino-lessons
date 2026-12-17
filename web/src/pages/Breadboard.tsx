import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Circle, CircuitBoard, Code2, Info, Lightbulb, RotateCcw, XCircle } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "../components/ui";
import { cn } from "../lib/utils";

/**
 * Interactive breadboard trainer.
 * The student clicks real holes on a breadboard SVG to complete a guided LED circuit.
 * Each hole belongs to an electrical group (column strip or power rail), and the final
 * connection check is calculated from the placements with a union-find over those groups.
 */

const COLS = 30;
const TOP_ROWS = ["a", "b", "c", "d", "e"];
const BOT_ROWS = ["f", "g", "h", "i", "j"];
const colX = (c: number) => 70 + (c - 1) * 26; // c = 1..30
const rowY: Record<string, number> = {
  a: 112,
  b: 130,
  c: 148,
  d: 166,
  e: 184,
  f: 218,
  g: 236,
  h: 254,
  i: 272,
  j: 290,
};
const RAIL_Y = { "+T": 46, "-T": 66, "+B": 314, "-B": 334 } as const;
type RailKey = keyof typeof RAIL_Y;

const PAD_D9 = { x: 905, y: 150 };
const PAD_GND = { x: 905, y: 240 };

const railHoles: { key: string; x: number; rail: RailKey; label: string }[] = [];
for (const rail of Object.keys(RAIL_Y) as RailKey[]) {
  for (let c = 1; c <= COLS; c++) railHoles.push({ key: `${rail}:${c}`, x: colX(c), rail, label: `${rail.includes("+") ? "+" : "−"} rail` });
}

function holeGroup(key: string): string {
  if (key === "D9" || key === "GND") return key;
  if (key.startsWith("+T:") || key.startsWith("+B:")) return "rail:+";
  if (key.startsWith("-T:") || key.startsWith("-B:")) return "rail:-";
  const m = key.match(/^(\d+)([a-j])$/);
  if (!m) return key;
  const col = m[1];
  return TOP_ROWS.includes(m[2]) ? `strip:${col}:top` : `strip:${col}:bot`;
}

function groupLabel(g: string) {
  if (g === "D9") return "Arduino D9 pad";
  if (g === "GND") return "Arduino GND pad";
  if (g === "rail:+") return "the + power rail";
  if (g === "rail:-") return "the − power rail";
  const m = g.match(/^strip:(\d+):(top|bot)$/);
  if (m) return `column ${m[1]} (${m[2] === "top" ? "rows a–e" : "rows f–j"})`;
  return g;
}

function holeXY(key: string): { x: number; y: number } {
  if (key === "D9") return PAD_D9;
  if (key === "GND") return PAD_GND;
  if (key.includes(":")) {
    const [rail, c] = key.split(":");
    return { x: colX(Number(c)), y: RAIL_Y[rail as RailKey] };
  }
  const m = key.match(/^(\d+)([a-j])$/)!;
  return { x: colX(Number(m[1])), y: rowY[m[2]] };
}

interface PlacedPart {
  kind: "led" | "resistor" | "jumper" | "board";
  a: string;
  b: string;
  label: string;
}

interface StepDef {
  title: string;
  instruction: string;
  hint: string;
  clicks: number; // 1 = single hole, 2 = two endpoints
  accepts: (click: { group: string; key: string }, index: number) => boolean;
  expectedText: string;
}

const STEPS: StepDef[] = [
  {
    title: "Place the LED anode",
    instruction: "Click a hole in column 10, row a–e. This is where the LED's long leg (anode) goes. Use hole 10a.",
    hint: "The anode is the longer leg of the LED. Column 10, top strip (row a) is a good place.",
    clicks: 1,
    accepts: (c) => c.group === "strip:10:top",
    expectedText: "LED anode → hole 10a",
  },
  {
    title: "Place the LED cathode",
    instruction: "Click a hole in column 11, row a–e (for example 11a). The short leg (cathode) sits in the next column.",
    hint: "Each column is its own strip. Place the cathode in column 11 so the LED bridges column 10 and column 11.",
    clicks: 1,
    accepts: (c) => c.group === "strip:11:top",
    expectedText: "LED cathode → hole 11a",
  },
  {
    title: "Place the first resistor leg",
    instruction: "Click a hole in column 11, row a–e (for example 11c). The resistor shares the strip with the LED cathode.",
    hint: "The strip of column 11 connects rows a–e. Put one resistor leg in 11c: it is now electrically joined to the cathode.",
    clicks: 1,
    accepts: (c, i) => c.group === "strip:11:top" && (i === 0 ? c.key === "11a" : true),
    expectedText: "Resistor leg 1 → hole 11c",
  },
  {
    title: "Place the second resistor leg",
    instruction: "Click a hole in column 15, row a–e (for example 15c). The resistor now bridges column 11 and column 15.",
    hint: "A resistor is not polarised. Its second leg goes into column 15, row c.",
    clicks: 1,
    accepts: (c) => c.group === "strip:15:top",
    expectedText: "Resistor leg 2 → hole 15c",
  },
  {
    title: "Jumper: LED anode to Arduino D9",
    instruction: "Click a hole in column 10 (rows a–e, for example 10e), then click the yellow D9 pad on the Arduino.",
    hint: "First click 10e. Then click the D9 pad on the right side.",
    clicks: 2,
    accepts: (c, i) => (i === 0 ? c.group === "strip:10:top" : c.group === "D9"),
    expectedText: "Jumper: 10e → D9",
  },
  {
    title: "Jumper: resistor to the − rail",
    instruction: "Click a hole in column 15 (rows a–e, for example 15e), then click any hole on the blue − power rail.",
    hint: "First click 15e. Then click a hole on the − rail (blue line at the bottom or top).",
    clicks: 2,
    accepts: (c, i) => (i === 0 ? c.group === "strip:15:top" : c.group === "rail:-"),
    expectedText: "Jumper: 15e → − rail",
  },
  {
    title: "Jumper: − rail to Arduino GND",
    instruction: "Click any hole on the − power rail, then click the grey GND pad on the Arduino.",
    hint: "The − rail is one continuous connection. Connect it to the Arduino GND pad so the circuit has a common ground.",
    clicks: 2,
    accepts: (c, i) => (i === 0 ? c.group === "rail:-" : c.group === "GND"),
    expectedText: "Jumper: − rail → GND",
  },
];

export default function BreadboardPage() {
  const [stepIdx, setStepIdx] = useState(0);
  const [clicks, setClicks] = useState<{ group: string; key: string }[]>([]);
  const [placed, setPlaced] = useState<PlacedPart[]>([]);
  const [error, setError] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [hoverGroup, setHoverGroup] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const step = STEPS[stepIdx];
  const doneSteps = finished ? STEPS.length : stepIdx;

  const reset = () => {
    setStepIdx(0);
    setClicks([]);
    setPlaced([{ kind: "board", a: "D9", b: "GND", label: "Arduino UNO (D9, GND)" }]);
    setError("");
    setShowHint(false);
    setFinished(false);
  };

  // initial board placement
  React.useEffect(() => {
    setPlaced([{ kind: "board", a: "D9", b: "GND", label: "Arduino UNO (D9, GND)" }]);
  }, []);

  const clickHole = (key: string) => {
    if (finished) return;
    const group = holeGroup(key);
    const newClicks = [...clicks, { group, key }];
    if (!step.accepts({ group, key }, clicks.length)) {
      setError(`That hole is not the right place for "${step.title}". You clicked ${groupLabel(group)}.`);
      setShowHint(true);
      return;
    }
    setError("");
    if (newClicks.length < step.clicks) {
      setClicks(newClicks);
      return;
    }
    // commit step
    const parts: PlacedPart[] = [...placed];
    if (stepIdx === 0) parts.push({ kind: "led", a: newClicks[0].key, b: "pending-anode", label: "LED" });
    if (stepIdx === 1) {
      const anode = placed.find((p) => p.kind === "led");
      if (anode) anode.b = newClicks[0].key;
    }
    if (stepIdx === 2) {
      parts.push({ kind: "resistor", a: newClicks[0].key, b: "pending-res", label: "220 Ω resistor" });
    }
    if (stepIdx === 3) {
      const r = parts.find((p) => p.kind === "resistor");
      if (r) r.b = newClicks[0].key;
    }
    if (stepIdx >= 4) parts.push({ kind: "jumper", a: newClicks[0].key, b: newClicks[1].key, label: "Jumper wire" });
    setPlaced(parts);
    setClicks([]);
    setShowHint(false);
    if (stepIdx + 1 >= STEPS.length) setFinished(true);
    else setStepIdx(stepIdx + 1);
  };

  // final connection check with union-find over electrical groups
  const check = useMemo(() => {
    if (!finished) return null;
    const parent = new Map<string, string>();
    const find = (x: string): string => {
      if (!parent.has(x)) parent.set(x, x);
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r)!;
      parent.set(x, r);
      return r;
    };
    const union = (a: string, b: string) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    };
    const led = placed.find((p) => p.kind === "led")!;
    const res = placed.find((p) => p.kind === "resistor")!;
    const jumpers = placed.filter((p) => p.kind === "jumper");
    for (const j of jumpers) union(holeGroup(j.a), holeGroup(j.b));
    const gAnode = holeGroup(led.a);
    const gCathode = holeGroup(led.b);
    const gResA = holeGroup(res.a);
    const gResB = holeGroup(res.b);
    const rows = [
      { label: "LED bridges two different columns (anode in column 10, cathode in column 11)", ok: gAnode !== gCathode && gAnode === "strip:10:top" && gCathode === "strip:11:top" },
      { label: "One resistor leg shares the strip with the LED cathode (column 11)", ok: gResA === gCathode || gResB === gCathode },
      { label: "The resistor's other leg is in column 15", ok: gResA === "strip:15:top" || gResB === "strip:15:top" },
      { label: "LED anode is connected to Arduino D9 (through the column 10 strip and the jumper)", ok: find(gAnode) === find("D9") },
      { label: "LED cathode reaches the − rail through the resistor and column 15", ok: find(gCathode) === find("rail:-") },
      { label: "The − rail is connected to Arduino GND (common ground)", ok: find("rail:-") === find("GND") },
      { label: "Every component is placed and every step is complete", ok: placed.length >= 6 },
    ];
    return { rows, ok: rows.every((r) => r.ok) };
  }, [finished, placed]);

  const highlightGroup = hoverGroup;

  const holeClass = (key: string) => {
    const g = holeGroup(key);
    const isHover = highlightGroup === g;
    const isClicked = clicks.some((c) => c.key === key);
    return { g, isHover, isClicked };
  };

  const Holes = ({ rail }: { rail?: RailKey }) =>
    rail ? (
      <>
        {railHoles
          .filter((h) => h.rail === rail)
          .map((h) => {
            const { isHover, isClicked } = holeClass(h.key);
            return (
              <g key={h.key} onMouseEnter={() => setHoverGroup(highlightGroup ?? holeGroup(h.key))} onMouseLeave={() => setHoverGroup(null)} onClick={() => clickHole(h.key)} className="cursor-pointer">
                <circle cx={h.x} cy={RAIL_Y[h.rail]} r={7} fill="transparent" />
                <circle cx={h.x} cy={RAIL_Y[h.rail]} r={isClicked ? 4.5 : 3} fill={isClicked ? "#f59e0b" : isHover ? "#38bdf8" : "#1e293b"} stroke={isHover ? "#7dd3fc" : "#64748b"} strokeWidth={1.2} />
              </g>
            );
          })}
      </>
    ) : (
      <>
        {Array.from({ length: COLS }).map((_, ci) => {
          const col = ci + 1;
          return (
            <g key={col}>
              {[...TOP_ROWS, ...BOT_ROWS].map((r) => {
                const key = `${col}${r}`;
                const { isHover, isClicked } = holeClass(key);
                return (
                  <g key={key} onMouseEnter={() => setHoverGroup(holeGroup(key))} onMouseLeave={() => setHoverGroup(null)} onClick={() => clickHole(key)} className="cursor-pointer">
                    <circle cx={colX(col)} cy={rowY[r]} r={8} fill="transparent" />
                    <circle cx={colX(col)} cy={rowY[r]} r={isClicked ? 4.5 : 3} fill={isClicked ? "#f59e0b" : isHover ? "#38bdf8" : "#1e293b"} stroke={isHover ? "#7dd3fc" : "#64748b"} strokeWidth={1.2} />
                  </g>
                );
              })}
            </g>
          );
        })}
      </>
    );

  // hover group highlight overlay: rectangles over the strip or rail
  const Highlight = () => {
    if (!highlightGroup) return null;
    if (highlightGroup === "rail:+") return <rect x={50} y={RAIL_Y["+T"] - 10} width={COLS * 26 + 30} height={RAIL_Y["+B"] - RAIL_Y["+T"] + 20} fill="none" stroke="#38bdf8" strokeDasharray="5 4" rx={6} pointerEvents="none" opacity={0.6} />;
    if (highlightGroup === "rail:-") return <rect x={50} y={RAIL_Y["-T"] - 10} width={COLS * 26 + 30} height={RAIL_Y["-B"] - RAIL_Y["-T"] + 20} fill="none" stroke="#38bdf8" strokeDasharray="5 4" rx={6} pointerEvents="none" opacity={0.6} />;
    const m = highlightGroup.match(/^strip:(\d+):(top|bot)$/);
    if (m) {
      const x = colX(Number(m[1]));
      const top = m[2] === "top";
      return (
        <rect
          x={x - 9}
          y={top ? rowY.a - 10 : rowY.f - 10}
          width={18}
          height={top ? rowY.e - rowY.a + 20 : rowY.j - rowY.f + 20}
          rx={4}
          fill="#38bdf8"
          opacity={0.18}
          stroke="#38bdf8"
          strokeDasharray="3 3"
          pointerEvents="none"
        />
      );
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader
        eyebrow="Breadboard trainer"
        title="Interactive breadboard learning"
        subtitle="Learn how a solderless breadboard is connected inside, then build an LED circuit on it step by step. Click real holes; wrong clicks get an explanation. The final check is calculated from your placements."
        actions={
          <Link to="/circuit-lab">
            <Button variant="secondary" size="sm">
              <CircuitBoard className="h-4 w-4" /> Open Circuit Lab
            </Button>
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* BREADBOARD */}
        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="text-sm font-bold">Breadboard · 30 columns · hover a hole to see what it connects to</div>
              {hoverGroup && <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300">Connected: {groupLabel(hoverGroup)}</Badge>}
            </div>
            <div className="overflow-x-auto bg-raised p-3">
              <svg viewBox="0 0 1000 380" className="min-w-[720px] w-full select-none" onMouseLeave={() => setHoverGroup(null)}>
                {/* board body */}
                <rect x="40" y="22" width={COLS * 26 + 50} height={356} rx={14} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={2} />
                {/* rails */}
                <line x1={56} y1={RAIL_Y["+T"]} x2={COLS * 26 + 74} y2={RAIL_Y["+T"]} stroke="#ef4444" strokeWidth={1.5} />
                <line x1={56} y1={RAIL_Y["-T"]} x2={COLS * 26 + 74} y2={RAIL_Y["-T"]} stroke="#3b82f6" strokeWidth={1.5} />
                <line x1={56} y1={RAIL_Y["+B"]} x2={COLS * 26 + 74} y2={RAIL_Y["+B"]} stroke="#ef4444" strokeWidth={1.5} />
                <line x1={56} y1={RAIL_Y["-B"]} x2={COLS * 26 + 74} y2={RAIL_Y["-B"]} stroke="#3b82f6" strokeWidth={1.5} />
                <text x={60} y={30} fontSize={11} fill="#ef4444" fontFamily="monospace" fontWeight="bold">+ rail (all holes connected)</text>
                <text x={60} y={81} fontSize={11} fill="#3b82f6" fontFamily="monospace" fontWeight="bold">− rail (all holes connected)</text>
                {/* centre channel */}
                <rect x={52} y={197} width={COLS * 26 + 26} height={14} fill="#cbd5e1" />
                <text x={60} y={208} fontSize={9} fill="#475569" fontFamily="monospace">centre channel — rows a–e and f–j are NOT connected across it</text>
                {/* row letters */}
                {TOP_ROWS.map((r) => (
                  <text key={r} x={62} y={rowY[r] + 3.5} fontSize={10} fill="#475569" fontFamily="monospace">{r}</text>
                ))}
                {BOT_ROWS.map((r) => (
                  <text key={r} x={62} y={rowY[r] + 3.5} fontSize={10} fill="#475569" fontFamily="monospace">{r}</text>
                ))}
                {Array.from({ length: COLS }).map((_, i) =>
                  (i + 1) % 5 === 0 ? (
                    <text key={i} x={colX(i + 1)} y={14} fontSize={9} textAnchor="middle" fill="#94a3b8" fontFamily="monospace">{i + 1}</text>
                  ) : null,
                )}
                <Highlight />
                <Holes />
                <Holes rail="+T" />
                <Holes rail="-T" />
                <Holes rail="+B" />
                <Holes rail="-B" />

                {/* Arduino pads */}
                <rect x={862} y={110} width={86} height={170} rx={10} fill="#0e7490" stroke="#22d3ee" strokeWidth={2} />
                <text x={905} y={132} textAnchor="middle" fontSize={10} fill="#e0f2fe" fontFamily="monospace" fontWeight="bold">ARDUINO</text>
                <text x={905} y={144} textAnchor="middle" fontSize={9} fill="#a5f3fc" fontFamily="monospace">UNO</text>
                <g className="cursor-pointer" onClick={() => clickHole("D9")}>
                  <circle cx={PAD_D9.x} cy={PAD_D9.y} r={12} fill="#facc15" stroke="#fef08a" strokeWidth={2} />
                  <text x={PAD_D9.x} y={PAD_D9.y + 4} textAnchor="middle" fontSize={10} fill="#422006" fontFamily="monospace" fontWeight="bold">D9</text>
                </g>
                <g className="cursor-pointer" onClick={() => clickHole("GND")}>
                  <circle cx={PAD_GND.x} cy={PAD_GND.y} r={12} fill="#cbd5e1" stroke="#f1f5f9" strokeWidth={2} />
                  <text x={PAD_GND.x} y={PAD_GND.y + 3.5} textAnchor="middle" fontSize={8} fill="#0f172a" fontFamily="monospace" fontWeight="bold">GND</text>
                </g>

                {/* placed parts */}
                {placed
                  .filter((p) => p.kind !== "board")
                  .map((p, i) => {
                    const A = holeXY(p.a);
                    const B = holeXY(p.b);
                    if (!Number.isFinite(A.x) || !Number.isFinite(B.x) || p.b === "pending-anode" || p.b === "pending-res") return null;
                    if (p.kind === "led") {
                      return (
                        <g key={i} pointerEvents="none">
                          <path d={`M ${A.x} ${A.y} Q ${(A.x + B.x) / 2} ${Math.min(A.y, B.y) - 52} ${B.x} ${B.y}`} fill="none" stroke="#ef4444" strokeWidth={4} strokeLinecap="round" />
                          <circle cx={(A.x + B.x) / 2} cy={Math.min(A.y, B.y) - 30} r={15} fill="#ef4444" opacity={0.85} stroke="#fecaca" strokeWidth={2} />
                          <circle cx={(A.x + B.x) / 2 - 4} cy={Math.min(A.y, B.y) - 35} r={4} fill="#fff" opacity={0.5} />
                          <circle cx={A.x} cy={A.y} r={4.5} fill="#ef4444" />
                          <circle cx={B.x} cy={B.y} r={4.5} fill="#ef4444" />
                        </g>
                      );
                    }
                    if (p.kind === "resistor") {
                      return (
                        <g key={i} pointerEvents="none">
                          <path d={`M ${A.x} ${A.y} Q ${(A.x + B.x) / 2} ${Math.min(A.y, B.y) - 44} ${B.x} ${B.y}`} fill="none" stroke="#d6b98c" strokeWidth={9} strokeLinecap="round" />
                          <path d={`M ${A.x} ${A.y} Q ${(A.x + B.x) / 2} ${Math.min(A.y, B.y) - 44} ${B.x} ${B.y}`} fill="none" stroke="#8a6d3b" strokeWidth={1} strokeDasharray="4 10" />
                          <circle cx={A.x} cy={A.y} r={4.5} fill="#b45309" />
                          <circle cx={B.x} cy={B.y} r={4.5} fill="#b45309" />
                          <text x={(A.x + B.x) / 2} y={Math.min(A.y, B.y) - 50} textAnchor="middle" fontSize={10} fill="#fde68a" fontFamily="monospace" fontWeight="bold">220 Ω</text>
                        </g>
                      );
                    }
                    const colors = ["#22c55e", "#facc15", "#38bdf8", "#f97316"];
                    const col = colors[i % colors.length];
                    return (
                      <g key={i} pointerEvents="none">
                        <path d={`M ${A.x} ${A.y} Q ${(A.x + B.x) / 2} ${Math.min(A.y, B.y) - 38} ${B.x} ${B.y}`} fill="none" stroke={col} strokeWidth={3.5} strokeLinecap="round" />
                        <circle cx={A.x} cy={A.y} r={4.5} fill={col} stroke="#fff" strokeWidth={1} />
                        <circle cx={B.x} cy={B.y} r={4.5} fill={col} stroke="#fff" strokeWidth={1} />
                      </g>
                    );
                  })}
              </svg>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
              <span>
                Hover any hole to highlight the strip it belongs to. Clicked holes are shown in amber.
              </span>
              <button onClick={reset} className="inline-flex items-center gap-1 font-semibold text-muted hover:text-body">
                <RotateCcw className="h-3.5 w-3.5" /> Restart activity
              </button>
            </div>
          </Card>

          {/* HOW A BREADBOARD WORKS */}
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { title: "Terminal strips", text: "The 5 holes in one column (rows a–e) are joined by a metal clip. Rows f–j form a second, separate strip. A part that bridges two columns connects those two strips." },
              { title: "Centre channel", text: "The channel in the middle separates rows a–e from rows f–j. It is sized for DIP chips: each chip leg gets its own strip." },
              { title: "Power rails", text: "The + (red) and − (blue) lines at the top and bottom are continuous along the whole board. Use one rail pair for 5 V and GND and keep polarity consistent." },
              { title: "Rows and columns", text: "Columns are numbered 1…30 and rows are lettered a–j. Hole 12c means column 12, row c. A component in 12c shares its strip with 12a, 12b, 12d and 12e." },
            ].map((c) => (
              <Card key={c.title} className="p-4">
                <h3 className="mb-1 text-sm font-bold text-electric-300">{c.title}</h3>
                <p className="text-sm text-muted">{c.text}</p>
              </Card>
            ))}
          </div>
        </div>

        {/* ACTIVITY PANEL */}
        <aside className="space-y-4">
          <Card className="border-electric-400/30">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Lightbulb className="h-4 w-4 text-amber-400" /> Guided activity
              </h2>
              <Badge className="border-line bg-raised text-muted">
                {doneSteps} / {STEPS.length} steps
              </Badge>
            </div>
            <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-raised">
              <div className="h-full rounded-full bg-gradient-to-r from-electric-400 to-violet-400 transition-all" style={{ width: `${(doneSteps / STEPS.length) * 100}%` }} />
            </div>
            <p className="mb-3 text-sm text-muted">Goal: build an LED circuit on the breadboard and connect it to Arduino UNO D9 and GND. Validate the wiring, then continue to programming.</p>

            {!finished ? (
              <>
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Current step</div>
                <div className="rounded-xl border border-electric-400/30 bg-electric-500/10 p-3">
                  <div className="mb-1 flex items-center gap-2 text-sm font-bold">
                    <Circle className="h-4 w-4 fill-electric-400 text-electric-400" /> Step {stepIdx + 1}: {step.title}
                  </div>
                  <p className="text-sm text-body/90">{step.instruction}</p>
                  {clicks.length > 0 && step.clicks === 2 && (
                    <p className="mt-2 text-xs text-electric-200">First end selected: {groupLabel(clicks[0].group)}. Now click the second end.</p>
                  )}
                </div>
                {error && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-700">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setShowHint((v) => !v)}>
                    <Info className="h-3.5 w-3.5" /> {showHint ? "Hide hint" : "Show hint"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setClicks([]); setError(""); }}>
                    Clear clicks
                  </Button>
                </div>
                {showHint && (
                  <p className="mt-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
                    <strong>Hint:</strong> {step.hint}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <div className={cn("flex items-start gap-2 rounded-xl border px-3 py-3 text-sm", check?.ok ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-700" : "border-rose-400/40 bg-rose-500/10 text-rose-700")}>
                  {check?.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{check?.ok ? "Circuit validated. The breadboard wiring is correct." : "Some connections are not correct. Check the validation list and restart the activity."}</span>
                </div>
              </div>
            )}

            {placed.length > 1 && (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">Placed parts</div>
                <ul className="space-y-1 text-xs">
                  {placed
                    .filter((p) => p.kind !== "board")
                    .map((p, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-raised/40 px-2.5 py-1.5">
                        <span className="font-medium">{p.label}</span>
                        <span className="font-mono text-muted">
                          {p.a}
                          {p.b && !p.b.startsWith("pending") ? ` ↔ ${p.b}` : ""}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </Card>

          {finished && check && (
            <Card className={cn("border", check.ok ? "border-emerald-400/40" : "border-rose-400/40")}>
              <h2 className="mb-3 text-base font-bold">Circuit validation</h2>
              <ul className="space-y-2">
                {check.rows.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
                    <span className={r.ok ? "text-body/90" : "text-rose-700"}>{r.label}</span>
                  </li>
                ))}
              </ul>
              {check.ok && (
                <div className="mt-4 space-y-2">
                  <div className="rounded-xl border border-line bg-raised/50 p-3 text-xs text-muted">
                    <strong className="text-body">What the current will be:</strong> (5 V − 2.0 V LED drop) ÷ 220 Ω ≈ 13.6 mA. That is a safe current for a standard 5 mm LED (20 mA typical maximum). In the Circuit Lab the simulator adds about 20 Ω of internal LED resistance, so it reports roughly 12.5 mA.
                  </div>
                  <Link to="/code-lab?template=blink" className="block">
                    <Button className="w-full">
                      <Code2 className="h-4 w-4" /> Continue to programming <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link to="/circuit-lab" className="block">
                    <Button variant="secondary" className="w-full">
                      <CircuitBoard className="h-4 w-4" /> Build and simulate it in Circuit Lab
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
