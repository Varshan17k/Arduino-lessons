import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  Award,
  BookOpen,
  BrainCircuit,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Flame,
  FolderKanban,
  GraduationCap,
  Play,
  Rocket,
  Sparkles,
  Star,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { api, useAuth } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, Icon, PageHeader, PageLoader, Progress, Skeleton, StatCard } from "../components/ui";
import { DIFFICULTY_STYLES, fmtMinutes, timeAgo } from "../lib/utils";

const tooltipStyle = { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-panel))", color: "rgb(var(--c-text))", fontSize: 12 };

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const { user } = useAuth();

  const load = () => {
    setError("");
    api("/analytics/dashboard")
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const { profile, stats, charts } = data;
  const firstName = (user?.name || data.user.name).split(" ")[0];
  const goalPct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, profile.dailyGoalMinutes)) * 100));
  const hasCharts = charts.dailyTime.some((d: any) => d.minutes > 0 || d.xp > 0) || charts.quizAccuracy.length > 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader
        eyebrow={`Level ${profile.level.level} · ${profile.skillLevel}`}
        title={`Welcome back, ${firstName} 👋`}
        subtitle="This is your live learning dashboard. Every number comes from your real activity in the database."
        actions={
          <>
            <Link to="/leaderboard">
              <Button variant="secondary" size="sm">
                <Trophy className="h-4 w-4" /> Leaderboard
              </Button>
            </Link>
            {data.continueLesson && (
              <Link to={`/lessons/${data.continueLesson.id}`}>
                <Button size="sm">
                  <Play className="h-4 w-4" /> Continue learning
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* TOP STAT CARDS */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Sparkles className="h-5 w-5" />} label="Total XP" value={profile.xp} sub={`Rank #${profile.rank}`} accentClass="text-electric-400" />
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="Completed lessons" value={`${stats.completedLessons} / ${stats.totalLessons}`} sub={`${stats.coursesCompleted} course${stats.coursesCompleted === 1 ? "" : "s"} completed`} accentClass="text-emerald-400" />
        <StatCard icon={<Flame className="h-5 w-5" />} label="Learning streak" value={`${profile.streak} day${profile.streak === 1 ? "" : "s"}`} sub={`Best: ${profile.bestStreak} days`} accentClass="text-amber-400" />
        <StatCard icon={<BrainCircuit className="h-5 w-5" />} label="Quiz accuracy" value={`${stats.avgAccuracy}%`} sub={`${stats.quizAttempts} attempts · best ${stats.bestAccuracy}%`} accentClass="text-violet-400" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* LEFT COLUMN */}
        <div className="space-y-5 lg:col-span-2">
          {/* LEVEL & GOAL */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-muted">Current learning level</div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-2xl font-extrabold">Level {profile.level.level}</span>
                  <Badge className="border-electric-400/30 bg-electric-500/10 capitalize text-electric-300">{profile.skillLevel}</Badge>
                </div>
                <div className="mt-1 text-sm text-muted">
                  {profile.level.nextAt - profile.xp} XP to level {profile.level.level + 1}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold uppercase tracking-wider text-muted">Today's goal</div>
                <div className="text-2xl font-extrabold">
                  {stats.todayMinutes} <span className="text-sm font-semibold text-muted">/ {profile.dailyGoalMinutes} min</span>
                </div>
              </div>
            </div>
            <div className="mb-4">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>Level progress</span>
                <span>
                  {profile.xp} / {profile.level.nextAt} XP
                </span>
              </div>
              <Progress value={profile.level.progress * 100} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>Daily goal</span>
                <span>{goalPct}%</span>
              </div>
              <Progress value={goalPct} barClassName="bg-gradient-to-r from-emerald-400 to-teal-400" />
            </div>
          </Card>

          {/* CONTINUE LEARNING */}
          {data.continueLesson && (
            <Card className="border-electric-400/30 bg-gradient-to-br from-electric-500/10 to-violet-500/5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-electric-300">
                    <Rocket className="h-3.5 w-3.5" /> Continue learning
                  </div>
                  <div className="truncate text-lg font-bold">{data.continueLesson.title}</div>
                  <div className="text-sm text-muted">
                    {data.continueLesson.course_title} · {data.continueLesson.module_title} · {data.continueLesson.duration} min
                  </div>
                </div>
                <Link to={`/lessons/${data.continueLesson.id}`} className="shrink-0">
                  <Button>
                    <Play className="h-4 w-4" /> Resume lesson
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          {/* ANALYTICS */}
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <TrendingUp className="h-5 w-5 text-electric-400" /> Learning analytics
              </h2>
              <span className="text-xs text-muted">last 14 days</span>
            </div>
            {!hasCharts ? (
              <EmptyState icon={<Activity className="h-8 w-8" />} title="No activity yet" description="Complete a lesson, take a quiz or spend a few minutes in the lab. Your charts appear here as soon as real activity is recorded." action={<Link to="/courses"><Button size="sm">Browse courses</Button></Link>} />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <div className="mb-2 text-sm font-semibold">Daily learning time (minutes)</div>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={charts.dailyTime} margin={{ left: -22, right: 8, top: 6 }}>
                        <defs>
                          <linearGradient id="timeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.55} />
                            <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.03} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} interval={1} />
                        <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Area type="monotone" dataKey="minutes" stroke="#38bdf8" strokeWidth={2} fill="url(#timeGrad)" name="Minutes" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Weekly activity (minutes · XP)</div>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.weeklyActivity} margin={{ left: -22, right: 8, top: 6 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
                        <XAxis dataKey="day" tickLine={false} axisLine={false} />
                        <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="minutes" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Minutes" />
                        <Bar dataKey="xp" fill="#38bdf8" radius={[6, 6, 0, 0]} name="XP" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Quiz accuracy over recent attempts (%)</div>
                  {charts.quizAccuracy.length === 0 ? (
                    <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-line text-sm text-muted">Take a quiz to see your accuracy trend.</div>
                  ) : (
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={charts.quizAccuracy} margin={{ left: -22, right: 8, top: 6 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} />
                          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={40} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Line type="monotone" dataKey="accuracy" stroke="#34d399" strokeWidth={2.5} dot={{ r: 3, fill: "#34d399" }} name="Accuracy %" />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Subject-wise performance (avg accuracy %)</div>
                  {charts.subjectPerformance.length === 0 ? (
                    <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-line text-sm text-muted">Quiz results by subject appear here.</div>
                  ) : (
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={charts.subjectPerformance} layout="vertical" margin={{ left: 8, right: 16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" horizontal={false} />
                          <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} />
                          <YAxis type="category" dataKey="subject" tickLine={false} axisLine={false} width={96} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="accuracy" fill="#f59e0b" radius={[0, 6, 6, 0]} name="Avg accuracy %" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* COURSE COMPLETION */}
          <Card>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
              <GraduationCap className="h-5 w-5 text-electric-400" /> Course completion
            </h2>
            <div className="space-y-3.5">
              {charts.courseCompletion.map((c: any) => (
                <Link key={c.id} to={`/courses/${c.id}`} className="block rounded-xl p-1 transition hover:bg-raised/50">
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-electric-400" />
                      <span className="truncate">{c.course}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {c.completedLessons}/{c.lessonCount} · {c.progressPct}%
                    </span>
                  </div>
                  <Progress value={c.progressPct} />
                </Link>
              ))}
            </div>
          </Card>

          {/* RECENTLY ACCESSED */}
          <Card>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
              <Clock className="h-5 w-5 text-electric-400" /> Recently accessed lessons
            </h2>
            {data.recentLessons.length === 0 ? (
              <EmptyState icon={<BookOpen className="h-8 w-8" />} title="No lessons opened yet" description="Start with the fundamentals course and your recent lessons will show here." action={<Link to="/courses"><Button size="sm">Start learning</Button></Link>} />
            ) : (
              <ul className="divide-y divide-line/70">
                {data.recentLessons.map((l: any) => (
                  <li key={l.id}>
                    <Link to={`/lessons/${l.id}`} className="flex items-center gap-3 py-3 transition hover:opacity-80">
                      {l.completed ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Circle className="h-5 w-5 shrink-0 text-muted/60" />}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{l.title}</div>
                        <div className="truncate text-xs text-muted">
                          {l.courseTitle} · {l.moduleTitle}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-muted">{timeAgo(l.lastAccessedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">
          {/* QUICK ACTIONS */}
          <Card>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">Learning labs</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { to: "/circuit-lab", label: "Circuit Lab", icon: <Activity className="h-4 w-4" /> },
                { to: "/code-lab", label: "Code Lab", icon: <Code2 className="h-4 w-4" /> },
                { to: "/quizzes", label: "Quizzes", icon: <BrainCircuit className="h-4 w-4" /> },
                { to: "/challenges", label: "Challenges", icon: <Swords className="h-4 w-4" /> },
                { to: "/assistant", label: "AI Assistant", icon: <Sparkles className="h-4 w-4" /> },
                { to: "/troubleshooting", label: "Troubleshooting", icon: <Target className="h-4 w-4" /> },
              ].map((a) => (
                <Link key={a.to} to={a.to} className="flex flex-col items-start gap-2 rounded-xl border border-line bg-raised/40 p-3 text-sm font-medium transition hover:border-electric-400/50 hover:bg-raised">
                  <span className="text-electric-400">{a.icon}</span>
                  {a.label}
                </Link>
              ))}
            </div>
          </Card>

          {/* BADGES */}
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
                <Award className="h-4 w-4 text-amber-400" /> Badges
              </h2>
              <span className="text-xs text-muted">
                {stats.badgesEarned} / {stats.totalBadges}
              </span>
            </div>
            {data.badges.length === 0 ? (
              <p className="text-sm text-muted">No badges yet. Complete your first lesson to earn one.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {data.badges.slice(0, 9).map((b: any) => (
                  <div key={b.code} title={`${b.name}: ${b.description}`} className="flex flex-col items-center gap-1 rounded-xl border border-amber-400/20 bg-amber-500/5 p-2 text-center">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700">
                      <Icon name={b.icon} className="h-4 w-4" />
                    </span>
                    <span className="line-clamp-2 text-[10px] font-semibold leading-tight">{b.name}</span>
                  </div>
                ))}
              </div>
            )}
            <Link to="/profile#achievements" className="mt-3 inline-flex text-xs font-semibold text-electric-400 hover:text-electric-300">
              View all achievements →
            </Link>
          </Card>

          {/* UPCOMING CHALLENGES */}
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Swords className="h-4 w-4 text-rose-400" /> Upcoming challenges
            </h2>
            {data.upcomingChallenges.length === 0 ? (
              <p className="text-sm text-emerald-700">You completed every challenge. Well done!</p>
            ) : (
              <div className="space-y-2">
                {data.upcomingChallenges.map((c: any) => (
                  <Link key={c.id} to={`/challenges?open=${c.slug}`} className="block rounded-xl border border-line bg-raised/40 p-3 transition hover:border-electric-400/50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{c.title}</span>
                      <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">+{c.xp} XP</Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                      <Badge className={DIFFICULTY_STYLES[c.difficulty] || "border-line bg-raised text-muted"}>{c.difficulty}</Badge>
                      <span className="capitalize">{c.type}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* RECOMMENDED COURSES */}
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Star className="h-4 w-4 text-electric-400" /> Recommended next
            </h2>
            <div className="space-y-2">
              {data.recommendedCourses.map((c: any) => (
                <Link key={c.id} to={`/courses/${c.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-raised/40 p-3 transition hover:border-electric-400/50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-electric-500/10 text-electric-400">
                    <Icon name={c.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.course}</span>
                    <span className="block text-xs text-muted">
                      Level {c.level} · {c.completedLessons}/{c.lessonCount} done
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </Card>

          {/* SAVED PROJECTS */}
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <FolderKanban className="h-4 w-4 text-violet-400" /> Saved projects
            </h2>
            {data.savedProjects.length === 0 ? (
              <p className="text-sm text-muted">
                No saved projects yet.{" "}
                <Link to="/projects" className="link">
                  Browse the project library
                </Link>
                .
              </p>
            ) : (
              <div className="space-y-2">
                {data.savedProjects.map((p: any) => (
                  <Link key={p.id} to={`/projects/${p.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-raised/40 px-3 py-2.5 text-sm transition hover:border-electric-400/50">
                    <span className="truncate font-medium">{p.title}</span>
                    <Badge className={p.status === "completed" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-line bg-raised text-muted"}>{p.status.replace("_", " ")}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* OTHER STATS */}
          <Card>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">Activity summary</h2>
            <ul className="space-y-2.5 text-sm">
              {[
                { icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" />, label: "Challenges completed", value: stats.challengesCompleted },
                { icon: <FolderKanban className="h-4 w-4 text-violet-400" />, label: "Projects completed", value: stats.projectsCompleted },
                { icon: <Activity className="h-4 w-4 text-electric-400" />, label: "Saved circuits", value: stats.circuitsCount },
                { icon: <Code2 className="h-4 w-4 text-sky-400" />, label: "Code projects", value: stats.codeProjectsCount },
                { icon: <Clock className="h-4 w-4 text-amber-400" />, label: "Time this week", value: fmtMinutes(stats.weekMinutes) },
                { icon: <Zap className="h-4 w-4 text-rose-400" />, label: "Quizzes attempted", value: stats.quizzesTaken },
              ].map((r) => (
                <li key={r.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted">
                    {r.icon} {r.label}
                  </span>
                  <span className="font-semibold">{r.value}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* STREAK CALENDAR */}
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <CalendarCheck className="h-4 w-4 text-emerald-400" /> Streak calendar
            </h2>
            <div className="grid grid-cols-7 gap-1.5">
              {charts.streakCalendar.map((d: any) => (
                <div key={d.day} title={`${d.day}`} className={`flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold ${d.active ? "bg-emerald-500/70 text-white" : "bg-raised text-muted"}`}>
                  {d.label.split("/")[0]}
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Green squares are days with recorded learning time or XP.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
