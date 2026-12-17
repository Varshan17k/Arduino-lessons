import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Award, BookOpen, Brain, CheckCircle2, ChevronRight, CircuitBoard, Code2, Edit3, Save, Shield, Target, Trophy, User, Wrench } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, PageHeader, PageLoader, Spinner, StatCard } from "../components/ui";
import { cn, initials } from "../lib/utils";

const SKILL_LEVELS = ["beginner", "intermediate", "advanced", "expert"];
const INTEREST_OPTIONS = ["Arduino", "Electronics", "Robotics", "IoT", "Sensors", "Embedded C", "Circuit design", "AI", "Automation"];

export default function ProfilePage() {
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<any>({});
  const [achievements, setAchievements] = useState<any[]>([]);
  const [savedProjects, setSavedProjects] = useState<any[]>([]);
  const [circuits, setCircuits] = useState<any[]>([]);
  const [codeProjects, setCodeProjects] = useState<any[]>([]);
  const [troubleCases, setTroubleCases] = useState<any[]>([]);

  const load = () => {
    setError("");
    if (!user) return;
    api("/users/profile")
      .then((r) => {
        setData(r);
        setForm({
          name: r.user.name,
          avatar: r.user.avatar || "",
          skillLevel: r.profile.skillLevel,
          bio: r.profile.bio || "",
          dailyGoalMinutes: r.profile.dailyGoalMinutes,
          interests: (r.profile.interests || []).join(", "),
          theme: r.profile.theme,
        });
      })
      .catch((e) => setError(e.message));
    api("/achievements").then((r) => setAchievements(r.items)).catch(() => {});
    api("/projects?limit=60")
      .then((r) => setSavedProjects((r.items || []).filter((p: any) => p.status)))
      .catch(() => {});
    api("/circuits/mine").then((r) => setCircuits(r.items || [])).catch(() => {});
    api("/code-projects/mine").then((r) => setCodeProjects(r.items || [])).catch(() => {});
    api("/troubleshooting/history").then((r) => setTroubleCases(r.items || [])).catch(() => {});
  };
  useEffect(load, [user?.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Card className="p-8">
          <User className="mx-auto mb-3 h-10 w-10 text-electric-400" />
          <h1 className="text-xl font-bold">Your profile</h1>
          <p className="mt-2 text-sm text-muted">Log in to view and edit your profile, badges and saved work.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button>Log in</Button>
          </Link>
        </Card>
      </div>
    );
  }
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <PageLoader />;

  const { user: u, profile: p } = data;

  const saveProfile = async () => {
    setSaving(true);
    try {
      const interests = form.interests
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
      const r = await api("/users/profile", {
        method: "PUT",
        body: {
          name: form.name.trim(),
          avatar: form.avatar.trim(),
          skillLevel: form.skillLevel,
          bio: form.bio,
          dailyGoalMinutes: Number(form.dailyGoalMinutes) || 20,
          interests,
          theme: form.theme,
        },
      });
      toast.success("Profile updated");
      setEditing(false);
      // refresh auth user name/avatar
      if (r.user) {
        setUser({ ...user, name: r.user.name || user.name, avatar: r.user.avatar || user.avatar });
      }
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const earnedBadges = achievements.filter((a) => a.earned);
  const lockedBadges = achievements.filter((a) => !a.earned);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <PageHeader eyebrow="Your account" title="Profile and progress" subtitle="Edit your details, review your badges, and open the projects, circuits and code you saved." />

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* LEFT: identity + stats */}
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-col items-center gap-3 text-center">
              <Avatar name={u.name} avatar={u.avatar} size="lg" />
              <div>
                <h2 className="text-xl font-bold">{u.name}</h2>
                <div className="text-sm text-muted">{u.email}</div>
                <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                  <Badge className="border-line bg-raised text-muted capitalize">{u.role}</Badge>
                  <Badge className="border-electric-400/30 bg-electric-500/10 text-electric-300 capitalize">{p.skillLevel}</Badge>
                  {u.emailVerified && <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">Email verified</Badge>}
                </div>
              </div>
              <div className="w-full space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex justify-between"><span className="text-muted">XP</span><span className="font-mono font-bold text-electric-300">{p.xp}</span></div>
                <div className="flex justify-between"><span className="text-muted">Level</span><span className="font-bold">{p.level.level}</span></div>
                <div className="flex justify-between"><span className="text-muted">Rank</span><span className="font-bold">#{p.rank}</span></div>
                <div className="flex justify-between"><span className="text-muted">Streak</span><span className="font-bold">{p.streak} days (best {p.bestStreak})</span></div>
                <div className="flex justify-between"><span className="text-muted">Daily goal</span><span className="font-bold">{p.dailyGoalMinutes} min</span></div>
              </div>
              <Button size="sm" variant="secondary" className="w-full" onClick={() => setEditing((v) => !v)}>
                <Edit3 className="h-3.5 w-3.5" /> {editing ? "Cancel editing" : "Edit profile"}
              </Button>
            </div>
            {p.bio && <p className="mt-4 text-sm text-muted">{p.bio}</p>}
            {p.interests?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.interests.map((i: string) => (
                  <span key={i} className="chip text-[11px]">{i}</span>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Your work</h3>
            <div className="space-y-2 text-sm">
              <Link to="/projects" className="flex items-center justify-between rounded-xl border border-line bg-raised/40 px-3 py-2.5 transition hover:border-electric-400/40">
                <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-electric-400" /> Saved projects</span>
                <span className="font-mono font-bold">{savedProjects.length}</span>
              </Link>
              <Link to="/circuit-lab" className="flex items-center justify-between rounded-xl border border-line bg-raised/40 px-3 py-2.5 transition hover:border-electric-400/40">
                <span className="inline-flex items-center gap-2"><CircuitBoard className="h-4 w-4 text-violet-400" /> Saved circuits</span>
                <span className="font-mono font-bold">{circuits.length}</span>
              </Link>
              <Link to="/code-lab" className="flex items-center justify-between rounded-xl border border-line bg-raised/40 px-3 py-2.5 transition hover:border-electric-400/40">
                <span className="inline-flex items-center gap-2"><Code2 className="h-4 w-4 text-emerald-700" /> Saved sketches</span>
                <span className="font-mono font-bold">{codeProjects.length}</span>
              </Link>
              <Link to="/troubleshooting" className="flex items-center justify-between rounded-xl border border-line bg-raised/40 px-3 py-2.5 transition hover:border-electric-400/40">
                <span className="inline-flex items-center gap-2"><Wrench className="h-4 w-4 text-amber-400" /> Troubleshooting cases</span>
                <span className="font-mono font-bold">{troubleCases.length}</span>
              </Link>
            </div>
          </Card>
        </div>

        {/* RIGHT: editing + badges + saved projects */}
        <div className="space-y-5">
          {editing && (
            <Card className="p-5">
              <h3 className="mb-4 text-base font-bold">Edit profile</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Display name">
                  <input className="input" value={form.name} onChange={(e) => setForm((f: any) => ({ ...f, name: e.target.value }))} maxLength={60} />
                </Field>
                <Field label="Avatar image URL (optional)" hint="Leave empty to use initials.">
                  <input className="input" value={form.avatar} onChange={(e) => setForm((f: any) => ({ ...f, avatar: e.target.value }))} maxLength={300} placeholder="https://…" />
                </Field>
                <Field label="Skill level">
                  <select className="input" value={form.skillLevel} onChange={(e) => setForm((f: any) => ({ ...f, skillLevel: e.target.value }))}>
                    {SKILL_LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Daily goal (minutes)">
                  <input className="input" type="number" min={5} max={240} value={form.dailyGoalMinutes} onChange={(e) => setForm((f: any) => ({ ...f, dailyGoalMinutes: e.target.value }))} />
                </Field>
                <Field label="Theme preference">
                  <select className="input" value={form.theme} onChange={(e) => setForm((f: any) => ({ ...f, theme: e.target.value }))}>
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </Field>
                <Field label="Interests" hint="Comma separated.">
                  <input className="input" value={form.interests} onChange={(e) => setForm((f: any) => ({ ...f, interests: e.target.value }))} placeholder="Arduino, IoT, Sensors" />
                </Field>
              </div>
              <Field label="Bio (optional)">
                <textarea className="input min-h-[70px]" maxLength={300} value={form.bio} onChange={(e) => setForm((f: any) => ({ ...f, bio: e.target.value }))} />
              </Field>
              <div className="mb-3">
                <div className="label">Quick interests</div>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_OPTIONS.map((i) => {
                    const active = form.interests.split(",").map((s: string) => s.trim()).includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          const set = new Set(form.interests.split(",").map((s: string) => s.trim()).filter(Boolean));
                          if (set.has(i)) set.delete(i); else set.add(i);
                          setForm((f: any) => ({ ...f, interests: Array.from(set).join(", ") }));
                        }}
                        className={`chip cursor-pointer ${active ? "border-electric-400/50 bg-electric-500/15 text-electric-300" : ""}`}
                      >
                        {i}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
                <Button onClick={saveProfile} loading={saving}><Save className="h-4 w-4" /> Save changes</Button>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
              <Trophy className="h-5 w-5 text-amber-400" /> Badges ({earnedBadges.length}/{achievements.length})
            </h3>
            {achievements.length === 0 ? <Spinner /> : (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {earnedBadges.map((a) => (
                    <div key={a.code} className="flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/5 p-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-700">
                        <Award className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-emerald-700">{a.name}</div>
                        <div className="text-xs text-muted">{a.description}</div>
                        <div className="mt-1 text-[11px] text-emerald-700">+{a.xpReward} XP · earned {a.earnedAt ? new Date(a.earnedAt * 1000).toLocaleDateString() : ""}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {lockedBadges.length > 0 && (
                  <>
                    <h4 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-muted">Locked badges</h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {lockedBadges.map((a) => (
                        <div key={a.code} className="flex items-start gap-2.5 rounded-xl border border-line bg-raised/30 p-3 opacity-70">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-muted">
                            <Award className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-muted">{a.name}</div>
                            <div className="text-xs text-muted">{a.description}</div>
                            <div className="mt-1 text-[11px] text-muted">Reward: +{a.xpReward} XP</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </Card>

          {savedProjects.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 text-base font-bold">Saved projects</h3>
              <div className="space-y-2">
                {savedProjects.map((p) => (
                  <Link key={p.id} to={`/projects/${p.id}`} className="flex items-center justify-between rounded-xl border border-line bg-raised/40 px-3 py-2.5 transition hover:border-electric-400/40">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{p.title}</div>
                      <div className="text-xs text-muted">{p.difficulty} · {p.category}</div>
                    </div>
                    <Badge className={p.status === "completed" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-electric-400/30 bg-electric-500/10 text-electric-300"}>{p.status.replace("_", " ")}</Badge>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="mb-3 text-base font-bold">Danger zone</h3>
            <p className="mb-3 text-xs text-muted">Account deletion is handled by an administrator. Contact your instructor or admin to remove your account. Your saved circuits, projects and code will be deleted with it.</p>
            <Link to="/admin" className="hidden" />
          </Card>
        </div>
      </div>
    </div>
  );
}
