import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CircuitBoard,
  Code2,
  Cpu,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  Layers,
  Play,
  Quote,
  Radio,
  Sparkles,
  Star,
  Swords,
  Wifi,
  Zap,
} from "lucide-react";
import { api } from "../lib/api";
import { Badge, Button, Card, Icon, Progress, Skeleton } from "../components/ui";
import { accent, DIFFICULTY_STYLES, fmtMinutes, fmtNum, initials } from "../lib/utils";

/** Decorative animated electronics background: circuit traces, signal pulses and a stylised board. */
function CircuitBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full opacity-[0.55]" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="traceGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="traceBase" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {[
          "M-20 120 H140 V60 H300 V170 H450",
          "M-20 320 H90 V250 H230 V360 H380 V300 H520",
          "M-20 500 H180 V430 H330 V520 H500",
          "M1220 90 H1080 V160 H940 V60 H820",
          "M1220 300 H1110 V220 H980 V340 H860 V280 H760",
          "M1220 520 H1040 V450 H900 V540 H740",
          "M300 640 V560 H440 V600",
          "M860 640 V570 H720 V610",
        ].map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="url(#traceBase)" strokeWidth="2" />
            <path d={d} fill="none" stroke="url(#traceGrad)" strokeWidth="2.5" className="trace-flow" style={{ animationDelay: `${i * 0.35}s`, animationDuration: `${3 + (i % 3)}s` }} />
          </g>
        ))}
        {[
          [140, 60],
          [300, 170],
          [450, 170],
          [230, 360],
          [520, 300],
          [330, 520],
          [1080, 160],
          [820, 60],
          [980, 340],
          [760, 280],
          [900, 540],
          [440, 600],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="5" fill="#0b1120" stroke="#38bdf8" strokeWidth="2" className="animate-pulse" style={{ animationDelay: `${i * 0.3}s` }} />
        ))}
      </svg>
      {/* stylised Arduino board */}
      <div className="absolute right-[6%] top-[16%] hidden w-[330px] rotate-[8deg] animate-float lg:block xl:right-[9%]">
        <svg viewBox="0 0 330 210" className="w-full drop-shadow-[0_20px_60px_rgba(56,189,248,0.35)]">
          <defs>
            <linearGradient id="pcb" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0e7490" />
              <stop offset="100%" stopColor="#155e75" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="318" height="198" rx="16" fill="url(#pcb)" stroke="#22d3ee" strokeOpacity="0.5" strokeWidth="2" />
          <rect x="40" y="30" width="120" height="70" rx="6" fill="#0f172a" stroke="#334155" />
          {Array.from({ length: 14 }).map((_, i) => (
            <rect key={i} x={44 + i * 8.2} y="24" width="3.5" height="8" fill="#475569" />
          ))}
          {Array.from({ length: 14 }).map((_, i) => (
            <rect key={i} x={44 + i * 8.2} y="98" width="3.5" height="8" fill="#475569" />
          ))}
          <text x="100" y="72" textAnchor="middle" fill="#38bdf8" fontSize="12" fontFamily="monospace" fontWeight="bold">
            ATMEGA328P
          </text>
          <rect x="14" y="62" width="26" height="34" rx="3" fill="#94a3b8" />
          <rect x="8" y="120" width="78" height="52" rx="4" fill="#475569" />
          <rect x="8" y="18" width="44" height="30" rx="4" fill="#475569" />
          {Array.from({ length: 10 }).map((_, i) => (
            <g key={i}>
              <rect x={196 + i * 11.5} y="14" width="7" height="16" rx="1.5" fill="#0b1120" stroke="#64748b" />
              <rect x={196 + i * 11.5} y="180" width="7" height="16" rx="1.5" fill="#0b1120" stroke="#64748b" />
            </g>
          ))}
          <circle cx="290" cy="170" r="7" fill="#f87171" />
          <circle cx="272" cy="170" r="7" fill="#4ade80" />
          <path d="M120 140 H180 V160 H240" fill="none" stroke="#22d3ee" strokeWidth="2" strokeOpacity="0.7" />
          <circle cx="240" cy="160" r="4" fill="#a78bfa" />
          <text x="248" y="136" fill="#0369a1" fontSize="11" fontFamily="monospace">
            UNO R3
          </text>
        </svg>
      </div>
      {/* floating parts */}
      <div className="absolute left-[4%] top-[22%] hidden animate-float rounded-2xl border border-cyan-400/30 bg-panel/60 p-3 backdrop-blur-md xl:block" style={{ animationDelay: "1s" }}>
        <Zap className="h-6 w-6 text-electric-600" />
      </div>
      <div className="absolute left-[10%] top-[64%] hidden animate-float rounded-2xl border border-violet-400/30 bg-panel/60 p-3 backdrop-blur-md xl:block" style={{ animationDelay: "2s" }}>
        <Radio className="h-6 w-6 text-violet-300" />
      </div>
      <div className="absolute right-[4%] top-[62%] hidden animate-float rounded-2xl border border-electric-400/30 bg-panel/60 p-3 backdrop-blur-md xl:block" style={{ animationDelay: "0.5s" }}>
        <Wifi className="h-6 w-6 text-electric-300" />
      </div>
    </div>
  );
}

export default function Home() {
  const [stats, setStats] = useState<any>(null);
  const [paths, setPaths] = useState<any[] | null>(null);
  const [courses, setCourses] = useState<any[] | null>(null);
  const [projects, setProjects] = useState<any[] | null>(null);
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [previewIdea, setPreviewIdea] = useState(0);

  useEffect(() => {
    api("/stats").then(setStats).catch(() => setStats(null));
    api("/paths").then((r) => setPaths(r.paths)).catch(() => setPaths([]));
    api("/courses?limit=7").then((r) => setCourses(r.items)).catch(() => setCourses([]));
    api("/projects?limit=3").then((r) => setProjects(r.items)).catch(() => setProjects([]));
    api("/testimonials").then((r) => setTestimonials(r.items || [])).catch(() => setTestimonials([]));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setPreviewIdea((v) => (v + 1) % 3), 3500);
    return () => clearInterval(t);
  }, []);

  const statCards = useMemo(
    () => [
      { icon: <BookOpen className="h-5 w-5" />, label: "Available courses", value: stats?.courses, sub: "7 structured levels" },
      { icon: <Layers className="h-5 w-5" />, label: "Interactive lessons", value: stats?.lessons, sub: "with code, activities and quizzes" },
      { icon: <Swords className="h-5 w-5" />, label: "Practical challenges", value: stats?.challenges, sub: "quiz · code · circuit" },
      { icon: <FolderKanban className="h-5 w-5" />, label: "Guided projects", value: stats?.projects, sub: "beginner to advanced IoT" },
    ],
    [stats],
  );

  const previewModes = [
    { title: "Blink an LED on D9", code: "pinMode(9, OUTPUT);\ndigitalWrite(9, HIGH);", result: "LED on · 12.5 mA with 220 Ω" },
    { title: "Read a push button", code: "pinMode(2, INPUT_PULLUP);\nint s = digitalRead(2);", result: "Pin reads LOW while pressed" },
    { title: "Dimmer with PWM", code: "analogWrite(9, 128);", result: "LED at about half brightness" },
  ];

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line/60">
        <CircuitBackdrop />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-16 sm:pt-24 lg:pb-24">
          <div className="max-w-3xl">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-5 inline-flex items-center gap-2 rounded-full border border-electric-400/30 bg-electric-500/10 px-3 py-1 text-xs font-semibold text-electric-300">
              <Sparkles className="h-3.5 w-3.5" /> Interactive electronics laboratory · Arduino · ESP32 · IoT
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Learn Electronics.{" "}
              <span className="bg-gradient-to-r from-electric-400 via-electric-300 to-electric-600 bg-clip-text text-transparent">Build Circuits.</span>
              <br />
              Create the Future.
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Master Arduino, embedded systems, circuit design and IoT through interactive lessons, practical experiments, intelligent guidance and real-world projects.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-8 flex flex-wrap gap-3">
              <Link to="/courses">
                <Button size="lg">
                  <GraduationCap className="h-5 w-5" /> Start Learning
                </Button>
              </Link>
              <Link to="/circuit-lab">
                <Button size="lg" variant="secondary">
                  <CircuitBoard className="h-5 w-5" /> Explore Circuit Lab
                </Button>
              </Link>
              <Link to="/quizzes?mode=assessment">
                <Button size="lg" variant="outline">
                  <Award className="h-5 w-5" /> Take a Skill Assessment
                </Button>
              </Link>
            </motion.div>
          </div>

          {/* Stats */}
          <div className="mt-12 grid grid-cols-2 gap-3 sm:mt-16 lg:grid-cols-4 lg:gap-4">
            {statCards.map((s, i) => (
              <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="glass rounded-2xl p-4 sm:p-5">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-electric-500/25 to-violet-500/20 text-electric-300">{s.icon}</div>
                {stats === null ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-extrabold sm:text-3xl">{fmtNum(s.value)}</div>}
                <div className="mt-0.5 text-sm font-semibold text-body">{s.label}</div>
                <div className="text-xs text-muted">{s.sub}</div>
              </motion.div>
            ))}
          </div>
          {stats && (
            <p className="mt-3 text-xs text-muted">
              Live from the database: {fmtNum(stats.quizzes)} quizzes, {fmtNum(stats.questions)} questions, {fmtNum(stats.components)} component datasheet entries. AI assistant mode:{" "}
              {stats.aiMode === "llm" ? "LLM connected" : "offline knowledge base"}.
            </p>
          )}
        </div>
      </section>

      {/* PATHWAYS */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="mb-8 max-w-2xl">
          <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Learning pathways</div>
          <h2 className="text-2xl font-extrabold sm:text-3xl">Choose your route from beginner to embedded engineer</h2>
          <p className="mt-2 text-sm text-muted">Each pathway groups the courses in a sensible order. Progress is based on your completed lessons.</p>
        </div>
        {paths === null ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-44" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paths.map((p, i) => {
              const acc = accent(p.courses?.[0]?.accent);
              return (
                <motion.div key={p.key} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: Math.min(i * 0.04, 0.3) }}>
                  <Card className="group flex h-full flex-col">
                    <div className="mb-3 flex items-center justify-between">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${acc.gradient} ${acc.text} ring-1 ${acc.ring}`}>
                        <Icon name={p.icon} className="h-5 w-5" />
                      </div>
                      <Badge className="border-line bg-raised text-muted">
                        {p.courses.length} course{p.courses.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    <h3 className="text-base font-bold">{p.title}</h3>
                    <p className="mt-1 flex-1 text-sm text-muted">{p.description}</p>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs text-muted">
                        <span>Path progress</span>
                        <span>{p.progressPct}%</span>
                      </div>
                      <Progress value={p.progressPct} />
                    </div>
                    <Link to={p.courses[0] ? `/courses/${p.courses[0].id}` : "/courses"} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-electric-400 hover:text-electric-300">
                      Start pathway <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                    </Link>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* FEATURED COURSES */}
      <section className="border-y border-line/60 bg-panel/30">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Curriculum</div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">Featured courses</h2>
              <p className="mt-2 text-sm text-muted">Seven levels, from Ohm's law to ESP32 IoT and advanced semiconductor electronics.</p>
            </div>
            <Link to="/courses">
              <Button variant="secondary" size="sm">
                All courses <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          {courses === null ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-56" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 6).map((c) => {
                const acc = accent(c.accent);
                return (
                  <Link key={c.id} to={`/courses/${c.id}`} className="group h-full">
                    <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${acc.gradient} ${acc.text} ring-1 ${acc.ring}`}>
                          <Icon name={c.icon} className="h-5 w-5" />
                        </div>
                        <div className="flex gap-1.5">
                          <Badge className="border-line bg-raised text-muted">Level {c.level}</Badge>
                          <Badge className={DIFFICULTY_STYLES[c.difficulty] || "border-line bg-raised text-muted"}>{c.difficulty}</Badge>
                        </div>
                      </div>
                      <h3 className="text-base font-bold group-hover:text-electric-300">{c.title}</h3>
                      <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted">{c.description}</p>
                      <div className="mt-4 flex items-center gap-3 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" /> {c.lessonCount} lessons
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Play className="h-3.5 w-3.5" /> {fmtMinutes(c.duration)}
                        </span>
                      </div>
                      {c.completedLessons > 0 && (
                        <div className="mt-3">
                          <div className="mb-1 flex justify-between text-xs text-muted">
                            <span>Your progress</span>
                            <span>{c.progressPct}%</span>
                          </div>
                          <Progress value={c.progressPct} barClassName={acc.bar} />
                        </div>
                      )}
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* LAB PREVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Interactive laboratory</div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">Build it. Validate it. Simulate it.</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              The Circuit Lab checks real electrical rules as you wire: missing current-limiting resistors, short circuits between 5 V and GND, reversed LEDs, logic-level conflicts on ESP32, missing ground and unconnected required pins. The simulator then calculates LED current with Ohm's law and shows it live.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm">
              {[
                { icon: <CircuitBoard className="h-4 w-4" />, text: "Drag parts, rotate them, pick wire colours, zoom and pan" },
                { icon: <FlaskConical className="h-4 w-4" />, text: "Honest simulation: LED, resistor, button, buzzer and Arduino/ESP32 digital pins only" },
                { icon: <Code2 className="h-4 w-4" />, text: "Monaco code editor with line-by-line explanations and .ino download" },
              ].map((f) => (
                <li key={f.text} className="flex items-start gap-2.5 text-muted">
                  <span className="mt-0.5 text-electric-400">{f.icon}</span> {f.text}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/circuit-lab">
                <Button>
                  Open Circuit Lab <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/breadboard">
                <Button variant="secondary">Breadboard trainer</Button>
              </Link>
            </div>
          </div>
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" /> Live preview
              </div>
              <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300">simulation supported</Badge>
            </div>
            <div className="bg-raised p-4">
              <svg viewBox="0 0 520 190" className="w-full">
                <rect x="14" y="40" width="160" height="110" rx="12" fill="#0e7490" stroke="#22d3ee" strokeOpacity="0.5" />
                <text x="94" y="90" textAnchor="middle" fill="#0f172a" fontSize="13" fontFamily="monospace" fontWeight="bold">
                  ARDUINO UNO
                </text>
                <text x="94" y="110" textAnchor="middle" fill="#0369a1" fontSize="10" fontFamily="monospace">
                  pin D9 · OUTPUT
                </text>
                <rect x="70" y="132" width="10" height="10" fill="#facc15" />
                <text x="52" y="142" fill="#713f12" fontSize="9" fontFamily="monospace">
                  D9
                </text>
                <rect x="160" y="132" width="10" height="10" fill="#94a3b8" />
                <text x="152" y="162" fill="#475569" fontSize="9" fontFamily="monospace">
                  GND
                </text>
                <path d="M80 142 H190 V100 H250" fill="none" stroke="#22c55e" strokeWidth="3" />
                <rect x="250" y="88" width="80" height="24" rx="6" fill="#e2e8f0" />
                <text x="290" y="104" textAnchor="middle" fill="#0f172a" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  220 Ω
                </text>
                <path d="M330 100 H390" fill="none" stroke="#22c55e" strokeWidth="3" />
                <circle cx="420" cy="100" r="22" fill={previewIdea === 2 ? "#ef4444" : "#f87171"} opacity={previewIdea === 2 ? 0.55 : 1}>
                  {previewIdea !== 2 && <animate attributeName="opacity" values="1;0.65;1" dur="1.2s" repeatCount="indefinite" />}
                </circle>
                <circle cx="420" cy="100" r="34" fill="#ef4444" opacity={previewIdea === 2 ? "0.18" : "0.35"} />
                <path d="M442 100 H486 V142 H160" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 6" className="trace-flow" />
                <text x="420" y="172" textAnchor="middle" fill="#991b1b" fontSize="10" fontFamily="monospace">
                  LED ({previewIdea === 2 ? "PWM 128 · ~half" : "ON · 12.5 mA"})
                </text>
              </svg>
            </div>
            <div className="space-y-2 p-4">
              {previewModes.map((m, i) => (
                <button key={m.title} onClick={() => setPreviewIdea(i)} className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${previewIdea === i ? "border-electric-400/60 bg-electric-500/10" : "border-line bg-raised/40 hover:border-electric-400/40"}`}>
                  <span>
                    <span className="block font-semibold">{m.title}</span>
                    <span className="block font-mono text-xs text-muted">{m.code.replace(/\n/g, " ")}</span>
                  </span>
                  <span className="hidden shrink-0 text-xs text-muted sm:block">{m.result}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* FEATURED PROJECTS */}
      <section className="border-y border-line/60 bg-panel/30">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Project learning centre</div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">Featured projects</h2>
              <p className="mt-2 text-sm text-muted">Every project has a component list, pin table, wiring steps, source code, testing procedure, common errors and a quiz.</p>
            </div>
            <Link to="/projects">
              <Button variant="secondary" size="sm">
                All projects <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          {projects === null ? (
            <div className="grid gap-4 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-48" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {projects.map((p) => (
                <Link key={p.id} to={`/projects/${p.id}`} className="group">
                  <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-electric-400/50">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Badge className={DIFFICULTY_STYLES[p.difficulty] || "border-line bg-raised text-muted"}>{p.difficulty}</Badge>
                      <span className="text-xs text-muted">{p.category}</span>
                    </div>
                    <h3 className="text-base font-bold group-hover:text-electric-300">{p.title}</h3>
                    <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{p.description}</p>
                    <div className="mt-4 flex items-center gap-3 text-xs text-muted">
                      <span>{p.componentCount} components</span>
                      <span>{p.stepCount} steps</span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* TESTIMONIALS — only genuine, approved user submissions */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16">
          <div className="mb-8 max-w-2xl">
            <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Student voices</div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">What learners say</h2>
            <p className="mt-2 text-sm text-muted">These are real testimonials submitted by registered users and approved by a moderator.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <Card key={t.id} className="flex h-full flex-col">
                <Quote className="mb-2 h-5 w-5 text-electric-400/70" />
                <p className="flex-1 text-sm leading-relaxed text-body/90">{t.text}</p>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-electric-500 to-violet-500 text-xs font-bold text-white">{initials(t.name)}</div>
                    <div>
                      <div className="text-sm font-semibold">{t.name}</div>
                      <div className="text-xs capitalize text-muted">{t.role}</div>
                    </div>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < t.rating ? "fill-amber-400 text-amber-400" : "text-line"}`} />
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-4 pt-10">
        <div className="relative overflow-hidden rounded-3xl border border-electric-400/30 bg-gradient-to-br from-electric-500/20 via-violet-500/15 to-transparent p-8 text-center sm:p-12">
          <Cpu className="mx-auto mb-4 h-10 w-10 text-electric-300" />
          <h2 className="text-2xl font-extrabold sm:text-3xl">Ready to build your first circuit?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted">Create a free account, finish the fundamentals course, and light your first LED in the Circuit Lab — no hardware needed.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <Button size="lg">
                <Zap className="h-4 w-4" /> Create free account
              </Button>
            </Link>
            <Link to="/assistant">
              <Button size="lg" variant="secondary">
                <Bot className="h-4 w-4" /> Ask the AI assistant
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
