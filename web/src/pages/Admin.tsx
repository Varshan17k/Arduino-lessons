import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Cpu,
  FileText,
  FolderOpen,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  LifeBuoy,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  PageLoader,
  Spinner,
} from "../components/ui";
import { cn } from "../lib/utils";

type TabKey =
  | "overview"
  | "users"
  | "students"
  | "courses"
  | "modules"
  | "lessons"
  | "quizzes"
  | "projects"
  | "components"
  | "testimonials"
  | "settings";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<any> }[] = [
  { key: "overview", label: "Overview", icon: BarChart3 },
  { key: "users", label: "Users", icon: Users },
  { key: "students", label: "Students", icon: GraduationCap },
  { key: "courses", label: "Courses", icon: BookOpen },
  { key: "modules", label: "Modules", icon: Layers },
  { key: "lessons", label: "Lessons", icon: FileText },
  { key: "quizzes", label: "Quizzes", icon: CircleDot },
  { key: "projects", label: "Projects", icon: Globe },
  { key: "components", label: "Components", icon: Cpu },
  { key: "testimonials", label: "Testimonials", icon: LifeBuoy },
  { key: "settings", label: "Settings", icon: SettingsIcon },
];

function useAdminData<T>(fetcher: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    fetcher()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, deps);
  useEffect(load, [load]);
  return { data, loading, error, load, setData };
}

export default function AdminPage() {
  const user = useAuth((s) => s.user);
  const [tab, setTab] = useState<TabKey>("overview");

  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Card className="p-8">
          <Shield className="mx-auto mb-3 h-10 w-10 text-rose-400" />
          <h1 className="text-xl font-bold">Admin access only</h1>
          <p className="mt-2 text-sm text-muted">You need an instructor or admin role to view this page. Log in with an admin account to continue.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button>Log in</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader
        eyebrow="Administration"
        title="Admin dashboard"
        subtitle="Manage users, content, quizzes, projects, components, testimonials and settings. Changes are saved to the server immediately."
        actions={
          <div className="flex items-center gap-2">
            <Badge className={user.role === "admin" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-amber-400/30 bg-amber-500/10 text-amber-700"}>
              {user.role}
            </Badge>
            <Link to="/dashboard">
              <Button size="sm" variant="secondary">Back to app</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${tab === t.key ? "border-electric-400 bg-electric-500/15 text-electric-300" : "border-line bg-raised/40 text-muted hover:text-body"}`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "overview" && <OverviewTab />}
      {tab === "users" && <UsersTab />}
      {tab === "students" && <StudentsTab />}
      {tab === "courses" && <CoursesTab />}
      {tab === "modules" && <ModulesTab />}
      {tab === "lessons" && <LessonsTab />}
      {tab === "quizzes" && <QuizzesTab />}
      {tab === "projects" && <ProjectsTab />}
      {tab === "components" && <ComponentsTab />}
      {tab === "testimonials" && <TestimonialsTab />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}

// ---------- OVERVIEW ----------
function OverviewTab() {
  const { data, loading, error, load } = useAdminData(() => api("/admin/stats"), []);
  if (loading) return <Spinner label="Loading statistics…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;
  const cards = [
    ["Users", data.users], ["Students", data.students], ["Instructors", data.instructors], ["Admins", data.admins],
    ["Courses", data.courses], ["Published courses", data.publishedCourses], ["Modules", data.modules], ["Lessons", data.lessons],
    ["Published lessons", data.publishedLessons], ["Quizzes", data.quizzes], ["Questions", data.questions], ["Attempts", data.attempts],
    ["Avg accuracy", `${data.avgAccuracy}%`], ["Projects", data.projects], ["Components", data.components], ["Challenges", data.challenges],
    ["Challenge completions", data.challengeCompletions], ["Circuits", data.circuits], ["Code projects", data.codeProjects],
    ["Testimonials pending", data.testimonialsPending], ["Troubleshooting cases", data.troubleshootingCases],
  ];
  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
        {cards.map(([label, value]) => (
          <Card key={String(label)} className="p-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</div>
            <div className="mt-1 text-xl font-extrabold text-electric-300">{value}</div>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Daily active learners (last 14 days)</h3>
          {data.dailyActive?.length ? (
            <div className="space-y-1.5">
              {data.dailyActive.map((d: any) => (
                <div key={d.day} className="flex items-center gap-2 text-xs">
                  <span className="w-24 font-mono text-muted">{d.day}</span>
                  <div className="h-2 flex-1 rounded-full bg-raised">
                    <div className="h-2 rounded-full bg-electric-400" style={{ width: `${Math.min(100, (d.users / Math.max(1, Math.max(...data.dailyActive.map((x: any) => x.users)))) * 100)}%` }} />
                  </div>
                  <span className="w-20 text-right text-muted">{d.users} users · {Math.round(d.seconds / 60)} min</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No activity recorded yet.</p>
          )}
        </Card>
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Top quizzes by attempts</h3>
          {data.topQuizzes?.length ? (
            <ul className="space-y-1.5 text-sm">
              {data.topQuizzes.map((q: any, i: number) => (
                <li key={i} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-raised/40 px-3 py-2">
                  <span className="truncate font-medium">{q.title}</span>
                  <span className="text-xs text-muted">{q.attempts} attempts · {q.avgAccuracy}% avg</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No quiz attempts yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

// ---------- USERS ----------
function UsersTab() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ page: String(page), limit: "20" });
    if (search.trim()) qs.set("search", search.trim());
    if (role) qs.set("role", role);
    api(`/admin/users?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, search, role]);
  useEffect(load, [load]);

  const changeRole = async (id: number, newRole: string) => {
    try {
      await api(`/admin/users/${id}`, { method: "PATCH", body: { role: newRole } });
      toast.success("Role updated");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const removeUser = async (id: number, name: string) => {
    if (!confirm(`Delete user "${name}" and all their data? This cannot be undone.`)) return;
    try {
      await api(`/admin/users/${id}`, { method: "DELETE" });
      toast.success("User deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <input className="input flex-1" placeholder="Search by name or email" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <select className="input w-auto py-2" value={role} onChange={(e) => { setPage(1); setRole(e.target.value); }}>
          <option value="">All roles</option>
          <option value="student">Student</option>
          <option value="instructor">Instructor</option>
          <option value="admin">Admin</option>
        </select>
        <Button size="sm" variant="secondary" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : data?.items?.length ? (
        <>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">XP</th>
                    <th className="px-4 py-3">Streak</th>
                    <th className="px-4 py-3">Lessons</th>
                    <th className="px-4 py-3">Quizzes</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {data.items.map((u: any) => (
                    <tr key={u.id} className="hover:bg-raised/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={u.name} avatar={u.avatar} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{u.name}</div>
                            <div className="truncate text-xs text-muted">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select className="input py-1 text-xs" value={u.role} onChange={(e) => changeRole(u.id, e.target.value)}>
                          <option value="student">student</option>
                          <option value="instructor">instructor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono">{u.xp}</td>
                      <td className="px-4 py-3">{u.streak}</td>
                      <td className="px-4 py-3">{u.completedLessons}</td>
                      <td className="px-4 py-3">{u.quizAttempts}</td>
                      <td className="px-4 py-3 text-xs text-muted">{new Date(u.createdAt * 1000).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost" onClick={() => removeUser(u.id, u.name)} aria-label="Delete user">
                          <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Page {data.page} of {data.pages} · {data.total} users</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState icon={<Users className="h-8 w-8" />} title="No users" description="Try another search or role filter." />
      )}
    </div>
  );
}

// ---------- STUDENTS ----------
function StudentsTab() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api(`/admin/students/progress?page=${page}&limit=20`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page]);
  useEffect(load, [load]);
  return (
    <div className="space-y-4">
      {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : (
        <>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">XP</th>
                    <th className="px-4 py-3">Streak</th>
                    <th className="px-4 py-3">Lessons</th>
                    <th className="px-4 py-3">Quizzes</th>
                    <th className="px-4 py-3">Avg accuracy</th>
                    <th className="px-4 py-3">Projects</th>
                    <th className="px-4 py-3">Circuits</th>
                    <th className="px-4 py-3">Challenges</th>
                    <th className="px-4 py-3">Last active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {(data?.items || []).map((s: any) => (
                    <tr key={s.id} className="hover:bg-raised/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={s.name} avatar={s.avatar} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{s.name}</div>
                            <div className="truncate text-xs text-muted">{s.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{s.xp}</td>
                      <td className="px-4 py-3">{s.streak}</td>
                      <td className="px-4 py-3">{s.completedLessons}</td>
                      <td className="px-4 py-3">{s.quizAttempts}</td>
                      <td className="px-4 py-3">{s.avgAccuracy}%</td>
                      <td className="px-4 py-3">{s.projectsCompleted}</td>
                      <td className="px-4 py-3">{s.circuits}</td>
                      <td className="px-4 py-3">{s.challengesCompleted}</td>
                      <td className="px-4 py-3 text-xs text-muted">{s.lastActive ? new Date(s.lastActive * 1000).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Page {data?.page} of {data?.pages} · {data?.total} students</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page >= (data?.pages || 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- COURSES ----------
function CoursesTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api("/admin/courses")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const b = modal;
      if (b.id) {
        await api(`/admin/courses/${b.id}`, { method: "PUT", body: b });
        toast.success("Course updated");
      } else {
        if (!b.slug) { toast.error("Slug is required"); return; }
        await api("/admin/courses", { method: "POST", body: b });
        toast.success("Course created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (c: any) => {
    if (!confirm(`Delete course "${c.title}" and all its modules and lessons?`)) return;
    try {
      await api(`/admin/courses/${c.id}`, { method: "DELETE" });
      toast.success("Course deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setModal({ slug: "", title: "", subtitle: "", description: "", category: "Arduino", difficulty: "Beginner", level: 1, pathKey: "", accent: "blue", icon: "Cpu", published: true })}>
          <Plus className="h-3.5 w-3.5" /> New course
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Difficulty</th>
                <th className="px-4 py-3">Modules</th>
                <th className="px-4 py-3">Lessons</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {(data?.items || []).map((c: any) => (
                <tr key={c.id} className="hover:bg-raised/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{c.title}</div>
                    <div className="text-xs text-muted">{c.slug}</div>
                  </td>
                  <td className="px-4 py-3">{c.level}</td>
                  <td className="px-4 py-3">{c.category}</td>
                  <td className="px-4 py-3">{c.difficulty}</td>
                  <td className="px-4 py-3">{c.moduleCount}</td>
                  <td className="px-4 py-3">{c.lessonCount}</td>
                  <td className="px-4 py-3">
                    <Badge className={c.published ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-line bg-raised text-muted"}>{c.published ? "yes" : "no"}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setModal({ ...c, published: !!c.published })} aria-label="Edit course"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(c)} aria-label="Delete course"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit course" : "New course"} wide>
        {modal && (
          <div className="grid gap-3 md:grid-cols-2">
            {!modal.id && (
              <Field label="Slug (required, lowercase)">
                <input className="input" value={modal.slug} onChange={(e) => setModal((m: any) => ({ ...m, slug: e.target.value }))} />
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={modal.title} onChange={(e) => setModal((m: any) => ({ ...m, title: e.target.value }))} />
            </Field>
            <Field label="Subtitle">
              <input className="input" value={modal.subtitle} onChange={(e) => setModal((m: any) => ({ ...m, subtitle: e.target.value }))} />
            </Field>
            <Field label="Category">
              <input className="input" value={modal.category} onChange={(e) => setModal((m: any) => ({ ...m, category: e.target.value }))} />
            </Field>
            <Field label="Difficulty">
              <select className="input" value={modal.difficulty} onChange={(e) => setModal((m: any) => ({ ...m, difficulty: e.target.value }))}>
                <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
              </select>
            </Field>
            <Field label="Level (1-20)">
              <input className="input" type="number" min={1} max={20} value={modal.level} onChange={(e) => setModal((m: any) => ({ ...m, level: Number(e.target.value) }))} />
            </Field>
            <Field label="Path key">
              <input className="input" value={modal.pathKey} onChange={(e) => setModal((m: any) => ({ ...m, pathKey: e.target.value }))} />
            </Field>
            <Field label="Accent">
              <input className="input" value={modal.accent} onChange={(e) => setModal((m: any) => ({ ...m, accent: e.target.value }))} />
            </Field>
            <Field label="Icon (lucide name)">
              <input className="input" value={modal.icon} onChange={(e) => setModal((m: any) => ({ ...m, icon: e.target.value }))} />
            </Field>
            <Field label="Published">
              <select className="input" value={modal.published ? "yes" : "no"} onChange={(e) => setModal((m: any) => ({ ...m, published: e.target.value === "yes" }))}>
                <option value="yes">yes</option><option value="no">no</option>
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">
                <textarea className="input min-h-[80px]" value={modal.description} onChange={(e) => setModal((m: any) => ({ ...m, description: e.target.value }))} />
              </Field>
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- MODULES ----------
function ModulesTab() {
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);

  useEffect(() => { api("/admin/courses").then((r) => setCourses(r.items)).catch(() => {}); }, []);
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const qs = courseId ? `?courseId=${courseId}` : "";
    api(`/admin/modules${qs}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [courseId]);
  useEffect(load, [load]);

  const save = async () => {
    try {
      if (modal.id) {
        await api(`/admin/modules/${modal.id}`, { method: "PUT", body: { title: modal.title, orderIndex: modal.orderIndex } });
        toast.success("Module updated");
      } else {
        if (!modal.courseId) { toast.error("Course is required"); return; }
        await api("/admin/modules", { method: "POST", body: { courseId: Number(modal.courseId), title: modal.title, orderIndex: modal.orderIndex } });
        toast.success("Module created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (m: any) => {
    if (!confirm(`Delete module "${m.title}" and all its lessons?`)) return;
    try {
      await api(`/admin/modules/${m.id}`, { method: "DELETE" });
      toast.success("Module deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <select className="input w-auto py-2" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">All courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <Button size="sm" variant="secondary" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        <Button size="sm" onClick={() => setModal({ courseId: courseId || (courses[0]?.id ?? ""), title: "", orderIndex: undefined })}><Plus className="h-3.5 w-3.5" /> New module</Button>
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-4 py-3">Module</th><th className="px-4 py-3">Course id</th><th className="px-4 py-3">Order</th><th className="px-4 py-3">Lessons</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {(data?.items || []).map((m: any) => (
                  <tr key={m.id} className="hover:bg-raised/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{m.title}</div>
                      <div className="text-xs text-muted">id {m.id}</div>
                    </td>
                    <td className="px-4 py-3">{m.courseId}</td>
                    <td className="px-4 py-3">{m.orderIndex}</td>
                    <td className="px-4 py-3">{m.lessonCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setModal({ id: m.id, courseId: m.courseId, title: m.title, orderIndex: m.orderIndex })} aria-label="Edit module"><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(m)} aria-label="Delete module"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit module" : "New module"}>
        {modal && (
          <div className="space-y-3">
            {!modal.id && (
              <Field label="Course">
                <select className="input" value={modal.courseId} onChange={(e) => setModal((m: any) => ({ ...m, courseId: e.target.value }))}>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={modal.title} onChange={(e) => setModal((m: any) => ({ ...m, title: e.target.value }))} />
            </Field>
            <Field label="Order index (optional)">
              <input className="input" type="number" min={0} value={modal.orderIndex ?? ""} onChange={(e) => setModal((m: any) => ({ ...m, orderIndex: e.target.value === "" ? undefined : Number(e.target.value) }))} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- LESSONS ----------
function LessonsTab() {
  const [courseId, setCourseId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [courses, setCourses] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);

  useEffect(() => { api("/admin/courses").then((r) => setCourses(r.items)).catch(() => {}); }, []);
  useEffect(() => {
    const qs = courseId ? `?courseId=${courseId}` : "";
    api(`/admin/modules${qs}`).then((r) => setModules(r.items)).catch(() => setModules([]));
  }, [courseId]);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams();
    if (courseId) qs.set("courseId", courseId);
    if (moduleId) qs.set("moduleId", moduleId);
    api(`/admin/lessons?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [courseId, moduleId]);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const b = modal;
      if (b.id) {
        const body: any = { title: b.title, summary: b.summary, duration: b.duration, published: b.published };
        if (b.content !== undefined && String(b.content).trim() !== "") body.content = tryParse(b.content);
        if (b.moduleId) body.moduleId = Number(b.moduleId);
        await api(`/admin/lessons/${b.id}`, { method: "PUT", body });
        toast.success("Lesson updated");
      } else {
        if (!b.moduleId) { toast.error("Module is required"); return; }
        const body: any = { moduleId: Number(b.moduleId), title: b.title, summary: b.summary, duration: b.duration, published: b.published };
        body.content = tryParse(b.content);
        await api("/admin/lessons", { method: "POST", body });
        toast.success("Lesson created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (l: any) => {
    if (!confirm(`Delete lesson "${l.title}"?`)) return;
    try {
      await api(`/admin/lessons/${l.id}`, { method: "DELETE" });
      toast.success("Lesson deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <select className="input w-auto py-2" value={courseId} onChange={(e) => { setCourseId(e.target.value); setModuleId(""); }}>
          <option value="">All courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select className="input w-auto py-2" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
          <option value="">All modules</option>
          {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
        <Button size="sm" variant="secondary" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        <Button size="sm" onClick={() => setModal({ moduleId: moduleId || (modules[0]?.id ?? ""), title: "", summary: "", content: JSON.stringify({ sections: [{ type: "text", heading: "Overview", body: "Write the lesson here." }] }, null, 2), duration: 10, published: true })}><Plus className="h-3.5 w-3.5" /> New lesson</Button>
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-4 py-3">Lesson</th><th className="px-4 py-3">Module</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Published</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {(data?.items || []).map((l: any) => (
                  <tr key={l.id} className="hover:bg-raised/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{l.title}</div>
                      <div className="text-xs text-muted">id {l.id} · {l.summary?.slice(0, 60)}</div>
                    </td>
                    <td className="px-4 py-3">{l.moduleId}</td>
                    <td className="px-4 py-3">{l.courseId}</td>
                    <td className="px-4 py-3">{l.duration} min</td>
                    <td className="px-4 py-3">{l.published ? "yes" : "no"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setModal({ id: l.id, moduleId: l.moduleId, title: l.title, summary: l.summary, duration: l.duration, published: l.published, content: "" })} aria-label="Edit lesson"><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(l)} aria-label="Delete lesson"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit lesson" : "New lesson"} wide>
        {modal && (
          <div className="space-y-3">
            {!modal.id && (
              <Field label="Module">
                <select className="input" value={modal.moduleId} onChange={(e) => setModal((m: any) => ({ ...m, moduleId: e.target.value }))}>
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={modal.title} onChange={(e) => setModal((m: any) => ({ ...m, title: e.target.value }))} />
            </Field>
            <Field label="Summary">
              <input className="input" value={modal.summary || ""} onChange={(e) => setModal((m: any) => ({ ...m, summary: e.target.value }))} />
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Duration (minutes)">
                <input className="input" type="number" min={1} max={600} value={modal.duration ?? 10} onChange={(e) => setModal((m: any) => ({ ...m, duration: Number(e.target.value) }))} />
              </Field>
              <Field label="Published">
                <select className="input" value={modal.published ? "yes" : "no"} onChange={(e) => setModal((m: any) => ({ ...m, published: e.target.value === "yes" }))}>
                  <option value="yes">yes</option><option value="no">no</option>
                </select>
              </Field>
            </div>
            <Field label="Content (JSON)" hint="Use the lesson content shape: {sections, code, expectedOutput, activity, simulated}.">
              <textarea className="input min-h-[200px] font-mono text-xs" value={modal.content} onChange={(e) => setModal((m: any) => ({ ...m, content: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function tryParse(v: any) {
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return v; }
}

// ---------- QUIZZES ----------
function QuizzesTab() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);
  const [questionsModal, setQuestionsModal] = useState<any>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ page: String(page), limit: "30" });
    if (search.trim()) qs.set("search", search.trim());
    api(`/admin/quizzes?${qs.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, search]);
  useEffect(load, [load]);

  const saveQuiz = async () => {
    try {
      const b = modal;
      if (b.id) {
        await api(`/admin/quizzes/${b.id}`, { method: "PUT", body: b });
        toast.success("Quiz updated");
      } else {
        if (!b.slug) { toast.error("Slug is required"); return; }
        await api("/admin/quizzes", { method: "POST", body: b });
        toast.success("Quiz created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const removeQuiz = async (q: any) => {
    if (!confirm(`Delete quiz "${q.title}" and all its questions?`)) return;
    try {
      await api(`/admin/quizzes/${q.id}`, { method: "DELETE" });
      toast.success("Quiz deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <input className="input flex-1" placeholder="Search quizzes" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <Button size="sm" variant="secondary" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        <Button size="sm" onClick={() => setModal({ slug: "", title: "", description: "", category: "Electronics basics", difficulty: "Beginner", timeLimit: 0, lessonId: null, published: true })}><Plus className="h-3.5 w-3.5" /> New quiz</Button>
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : (
        <>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                  <tr><th className="px-4 py-3">Quiz</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Difficulty</th><th className="px-4 py-3">Questions</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Published</th><th className="px-4 py-3">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {(data?.items || []).map((q: any) => (
                    <tr key={q.id} className="hover:bg-raised/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold">{q.title}</div>
                        <div className="text-xs text-muted">{q.slug} · id {q.id}</div>
                      </td>
                      <td className="px-4 py-3">{q.category}</td>
                      <td className="px-4 py-3">{q.difficulty}</td>
                      <td className="px-4 py-3">{q.questionCount}</td>
                      <td className="px-4 py-3">{q.timeLimit}s</td>
                      <td className="px-4 py-3">{q.published ? "yes" : "no"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => setQuestionsModal(q)} aria-label="Manage questions"><CircleDot className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => setModal({ ...q, timeLimit: q.timeLimit, lessonId: q.lessonId, published: !!q.published })} aria-label="Edit quiz"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => removeQuiz(q)} aria-label="Delete quiz"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Page {data?.page} of {data?.pages} · {data?.total} quizzes</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page >= (data?.pages || 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit quiz" : "New quiz"} wide>
        {modal && (
          <div className="grid gap-3 md:grid-cols-2">
            {!modal.id && (
              <Field label="Slug (required, lowercase)">
                <input className="input" value={modal.slug} onChange={(e) => setModal((m: any) => ({ ...m, slug: e.target.value }))} />
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={modal.title} onChange={(e) => setModal((m: any) => ({ ...m, title: e.target.value }))} />
            </Field>
            <Field label="Category">
              <input className="input" value={modal.category} onChange={(e) => setModal((m: any) => ({ ...m, category: e.target.value }))} />
            </Field>
            <Field label="Difficulty">
              <select className="input" value={modal.difficulty} onChange={(e) => setModal((m: any) => ({ ...m, difficulty: e.target.value }))}>
                <option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>Expert</option>
              </select>
            </Field>
            <Field label="Time limit (seconds)">
              <input className="input" type="number" min={0} max={7200} value={modal.timeLimit ?? 0} onChange={(e) => setModal((m: any) => ({ ...m, timeLimit: Number(e.target.value) }))} />
            </Field>
            <Field label="Lesson id (optional)">
              <input className="input" value={modal.lessonId ?? ""} onChange={(e) => setModal((m: any) => ({ ...m, lessonId: e.target.value === "" ? null : Number(e.target.value) }))} />
            </Field>
            <Field label="Published">
              <select className="input" value={modal.published ? "yes" : "no"} onChange={(e) => setModal((m: any) => ({ ...m, published: e.target.value === "yes" }))}>
                <option value="yes">yes</option><option value="no">no</option>
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">
                <textarea className="input min-h-[60px]" value={modal.description || ""} onChange={(e) => setModal((m: any) => ({ ...m, description: e.target.value }))} />
              </Field>
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={saveQuiz}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>

      {questionsModal && <QuestionsModal quiz={questionsModal} onClose={() => setQuestionsModal(null)} />}
    </div>
  );
}

function QuestionsModal({ quiz, onClose }: { quiz: any; onClose: () => void }) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<any>(null);

  const load = useCallback(() => {
    setLoading(true);
    api(`/admin/quizzes/${quiz.id}/questions`)
      .then((r) => setQuestions(r.items))
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [quiz.id]);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const b = modal;
      const body: any = {
        quizId: quiz.id,
        type: b.type,
        prompt: b.prompt,
        options: b.options,
        answer: b.answer,
        pairs: b.pairs,
        code: b.code,
        explanation: b.explanation,
        difficulty: b.difficulty,
        points: b.points,
      };
      if (b.id) {
        await api(`/admin/questions/${b.id}`, { method: "PUT", body });
        toast.success("Question updated");
      } else {
        await api("/admin/questions", { method: "POST", body });
        toast.success("Question created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (q: any) => {
    if (!confirm("Delete this question?")) return;
    try {
      await api(`/admin/questions/${q.id}`, { method: "DELETE" });
      toast.success("Question deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const emptyQuestion = { quizId: quiz.id, type: "mcq", prompt: "", options: ["Option A", "Option B", "Option C", "Option D"], answer: 0, pairs: [["", ""]], code: "", explanation: "", difficulty: "Beginner", points: 1 };

  return (
    <Modal open onClose={onClose} title={`Questions — ${quiz.title}`} wide>
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setModal({ ...emptyQuestion })}><Plus className="h-3.5 w-3.5" /> New question</Button>
      </div>
      {loading ? <Spinner /> : questions.length === 0 ? <EmptyState title="No questions" description="Add the first question to this quiz." /> : (
        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={q.id} className="flex items-start gap-3 rounded-xl border border-line bg-raised/40 p-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-electric-500/15 text-xs font-bold text-electric-300">{i + 1}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{q.prompt}</div>
                <div className="text-xs text-muted">{q.type} · {q.points} pt · {q.difficulty}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setModal({ id: q.id, quizId: quiz.id, type: q.type, prompt: q.prompt, options: q.data?.options, answer: q.data?.answer, pairs: q.data?.pairs, code: q.code, explanation: q.explanation, difficulty: q.difficulty, points: q.points })} aria-label="Edit question"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => remove(q)} aria-label="Delete question"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit question" : "New question"} wide>
        {modal && (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Type">
                <select className="input" value={modal.type} onChange={(e) => setModal((m: any) => ({ ...m, type: e.target.value }))}>
                  {["mcq","multi","tf","fill","match","identify","output","error","pin","troubleshoot"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Points">
                <input className="input" type="number" min={1} max={20} value={modal.points ?? 1} onChange={(e) => setModal((m: any) => ({ ...m, points: Number(e.target.value) }))} />
              </Field>
              <Field label="Difficulty">
                <select className="input" value={modal.difficulty || "Beginner"} onChange={(e) => setModal((m: any) => ({ ...m, difficulty: e.target.value }))}>
                  <option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>Expert</option>
                </select>
              </Field>
            </div>
            <Field label="Prompt">
              <textarea className="input min-h-[60px]" value={modal.prompt} onChange={(e) => setModal((m: any) => ({ ...m, prompt: e.target.value }))} />
            </Field>
            {modal.code !== undefined && (
              <Field label="Code (optional)">
                <textarea className="input min-h-[80px] font-mono text-xs" value={modal.code || ""} onChange={(e) => setModal((m: any) => ({ ...m, code: e.target.value }))} />
              </Field>
            )}
            {(modal.type === "mcq" || modal.type === "multi" || modal.type === "identify" || modal.type === "output" || modal.type === "error" || modal.type === "pin" || modal.type === "troubleshoot") && (
              <div className="space-y-2">
                <div className="label">Options</div>
                {(modal.options || []).map((o: string, i: number) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1" value={o} onChange={(e) => setModal((m: any) => { const opts = [...(m.options || [])]; opts[i] = e.target.value; return { ...m, options: opts }; })} />
                    <Button size="sm" variant="ghost" onClick={() => setModal((m: any) => ({ ...m, options: (m.options || []).filter((_: any, j: number) => j !== i) }))} aria-label="Remove option"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
                <Button size="sm" variant="secondary" onClick={() => setModal((m: any) => ({ ...m, options: [...(m.options || []), "New option"] }))}><Plus className="h-3.5 w-3.5" /> Add option</Button>
                <Field label="Correct answer index (or list for multi)">
                  <input className="input" value={Array.isArray(modal.answer) ? modal.answer.join(",") : String(modal.answer ?? 0)} onChange={(e) => {
                    const v = e.target.value;
                    if (modal.type === "multi") setModal((m: any) => ({ ...m, answer: v.split(",").map((x) => Number(x.trim())).filter((n) => !isNaN(n)) }));
                    else setModal((m: any) => ({ ...m, answer: Number(v) }));
                  }} />
                </Field>
              </div>
            )}
            {modal.type === "tf" && (
              <Field label="Correct answer (true/false)">
                <select className="input" value={String(modal.answer)} onChange={(e) => setModal((m: any) => ({ ...m, answer: e.target.value === "true" }))}>
                  <option value="true">True</option><option value="false">False</option>
                </select>
              </Field>
            )}
            {modal.type === "fill" && (
              <Field label="Accepted answers (comma separated)">
                <input className="input" value={Array.isArray(modal.answer) ? modal.answer.join(", ") : (modal.answer ?? "")} onChange={(e) => setModal((m: any) => ({ ...m, answer: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }))} />
              </Field>
            )}
            {modal.type === "match" && (
              <div className="space-y-2">
                <div className="label">Matching pairs</div>
                {(modal.pairs || []).map((p: any, i: number) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1" value={p[0]} onChange={(e) => setModal((m: any) => { const ps = [...(m.pairs || [])]; ps[i] = [e.target.value, ps[i][1]]; return { ...m, pairs: ps }; })} placeholder="Left" />
                    <input className="input flex-1" value={p[1]} onChange={(e) => setModal((m: any) => { const ps = [...(m.pairs || [])]; ps[i] = [ps[i][0], e.target.value]; return { ...m, pairs: ps }; })} placeholder="Right" />
                    <Button size="sm" variant="ghost" onClick={() => setModal((m: any) => ({ ...m, pairs: (m.pairs || []).filter((_: any, j: number) => j !== i) }))} aria-label="Remove pair"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
                <Button size="sm" variant="secondary" onClick={() => setModal((m: any) => ({ ...m, pairs: [...(m.pairs || []), ["", ""]] }))}><Plus className="h-3.5 w-3.5" /> Add pair</Button>
              </div>
            )}
            <Field label="Explanation (shown after answering)">
              <textarea className="input min-h-[60px]" value={modal.explanation || ""} onChange={(e) => setModal((m: any) => ({ ...m, explanation: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save question</Button>
            </div>
          </div>
        )}
      </Modal>
    </Modal>
  );
}

// ---------- PROJECTS ----------
function ProjectsTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api("/admin/projects")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const b = modal;
      let dataObj: any = undefined;
      if (typeof b.data === "string") {
        if (b.data.trim() === "") {
          if (!b.id) { toast.error("Project data is required"); return; }
        } else {
          try { dataObj = JSON.parse(b.data); } catch { toast.error("Project data must be valid JSON"); return; }
        }
      } else {
        dataObj = b.data;
      }
      const payload: any = { slug: b.slug, title: b.title, description: b.description, difficulty: b.difficulty, category: b.category, published: b.published };
      if (dataObj !== undefined) payload.data = dataObj;
      if (b.id) {
        await api(`/admin/projects/${b.id}`, { method: "PUT", body: payload });
        toast.success("Project updated");
      } else {
        if (!b.slug) { toast.error("Slug is required"); return; }
        await api("/admin/projects", { method: "POST", body: payload });
        toast.success("Project created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (p: any) => {
    if (!confirm(`Delete project "${p.title}"?`)) return;
    try {
      await api(`/admin/projects/${p.id}`, { method: "DELETE" });
      toast.success("Project deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setModal({ slug: "", title: "", description: "", difficulty: "Beginner", category: "General", data: JSON.stringify({ overview: "Overview", problem: "Problem statement", objectives: [], components: [], circuitDiagram: "", pinTable: [], steps: [], sourceCode: "", codeExplanation: "", expectedOutput: "", testing: [], commonErrors: [], applications: [], futureImprovements: [] }, null, 2), published: true })}>
          <Plus className="h-3.5 w-3.5" /> New project
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-4 py-3">Project</th><th className="px-4 py-3">Difficulty</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Published</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {(data?.items || []).map((p: any) => (
                <tr key={p.id} className="hover:bg-raised/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{p.title}</div>
                    <div className="text-xs text-muted">{p.slug} · id {p.id}</div>
                  </td>
                  <td className="px-4 py-3">{p.difficulty}</td>
                  <td className="px-4 py-3">{p.category}</td>
                  <td className="px-4 py-3">{p.published ? "yes" : "no"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setModal({ id: p.id, slug: p.slug, title: p.title, description: p.description, difficulty: p.difficulty, category: p.category, data: "", published: !!p.published })} aria-label="Edit project"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(p)} aria-label="Delete project"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit project" : "New project"} wide>
        {modal && (
          <div className="space-y-3">
            {!modal.id && (
              <Field label="Slug (required, lowercase)">
                <input className="input" value={modal.slug} onChange={(e) => setModal((m: any) => ({ ...m, slug: e.target.value }))} />
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={modal.title} onChange={(e) => setModal((m: any) => ({ ...m, title: e.target.value }))} />
            </Field>
            <Field label="Description">
              <textarea className="input min-h-[60px]" value={modal.description || ""} onChange={(e) => setModal((m: any) => ({ ...m, description: e.target.value }))} />
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Difficulty">
                <select className="input" value={modal.difficulty || "Beginner"} onChange={(e) => setModal((m: any) => ({ ...m, difficulty: e.target.value }))}>
                  <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                </select>
              </Field>
              <Field label="Category">
                <input className="input" value={modal.category || ""} onChange={(e) => setModal((m: any) => ({ ...m, category: e.target.value }))} />
              </Field>
              <Field label="Published">
                <select className="input" value={modal.published ? "yes" : "no"} onChange={(e) => setModal((m: any) => ({ ...m, published: e.target.value === "yes" }))}>
                  <option value="yes">yes</option><option value="no">no</option>
                </select>
              </Field>
            </div>
            <Field label="Project data (JSON)" hint="Full ProjectData object. Leaving empty on edit keeps the existing data.">
              <textarea className="input min-h-[220px] font-mono text-xs" value={modal.data} onChange={(e) => setModal((m: any) => ({ ...m, data: e.target.value }))} placeholder='{"overview":"..."}' />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- COMPONENTS ----------
function ComponentsTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<any>(null);
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api("/admin/components")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    try {
      const b = modal;
      let dataObj: any = undefined;
      if (typeof b.data === "string" && b.data.trim()) {
        try { dataObj = JSON.parse(b.data); } catch { toast.error("Component data must be valid JSON"); return; }
      }
      const payload: any = { slug: b.slug, name: b.name, category: b.category, partNumber: b.partNumber, description: b.description, datasheetUrl: b.datasheetUrl, published: b.published };
      if (dataObj !== undefined) payload.data = dataObj;
      if (b.id) {
        await api(`/admin/components/${b.id}`, { method: "PUT", body: payload });
        toast.success("Component updated");
      } else {
        if (!b.slug) { toast.error("Slug is required"); return; }
        await api("/admin/components", { method: "POST", body: payload });
        toast.success("Component created");
      }
      setModal(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (c: any) => {
    if (!confirm(`Delete component "${c.name}"?`)) return;
    try {
      await api(`/admin/components/${c.id}`, { method: "DELETE" });
      toast.success("Component deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setModal({ slug: "", name: "", category: "Passive", partNumber: "", description: "", datasheetUrl: "", data: "", published: true })}>
          <Plus className="h-3.5 w-3.5" /> New component
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-4 py-3">Component</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Part number</th><th className="px-4 py-3">Published</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {(data?.items || []).map((c: any) => (
                <tr key={c.id} className="hover:bg-raised/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-muted">{c.slug} · id {c.id}</div>
                  </td>
                  <td className="px-4 py-3">{c.category}</td>
                  <td className="px-4 py-3 font-mono text-xs">{c.partNumber}</td>
                  <td className="px-4 py-3">{c.published ? "yes" : "no"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setModal({ id: c.id, slug: c.slug, name: c.name, category: c.category, partNumber: c.partNumber, description: c.description, datasheetUrl: c.datasheetUrl, data: "", published: !!c.published })} aria-label="Edit component"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(c)} aria-label="Delete component"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? "Edit component" : "New component"} wide>
        {modal && (
          <div className="space-y-3">
            {!modal.id && (
              <Field label="Slug (required, lowercase)">
                <input className="input" value={modal.slug} onChange={(e) => setModal((m: any) => ({ ...m, slug: e.target.value }))} />
              </Field>
            )}
            <Field label="Name">
              <input className="input" value={modal.name} onChange={(e) => setModal((m: any) => ({ ...m, name: e.target.value }))} />
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Category">
                <input className="input" value={modal.category || ""} onChange={(e) => setModal((m: any) => ({ ...m, category: e.target.value }))} />
              </Field>
              <Field label="Part number">
                <input className="input" value={modal.partNumber || ""} onChange={(e) => setModal((m: any) => ({ ...m, partNumber: e.target.value }))} />
              </Field>
              <Field label="Datasheet URL">
                <input className="input" value={modal.datasheetUrl || ""} onChange={(e) => setModal((m: any) => ({ ...m, datasheetUrl: e.target.value }))} />
              </Field>
              <Field label="Published">
                <select className="input" value={modal.published ? "yes" : "no"} onChange={(e) => setModal((m: any) => ({ ...m, published: e.target.value === "yes" }))}>
                  <option value="yes">yes</option><option value="no">no</option>
                </select>
              </Field>
            </div>
            <Field label="Description">
              <textarea className="input min-h-[60px]" value={modal.description || ""} onChange={(e) => setModal((m: any) => ({ ...m, description: e.target.value }))} />
            </Field>
            <Field label="Component data (JSON, optional)" hint="Full ComponentInput data object. Leaving empty on edit keeps the existing data.">
              <textarea className="input min-h-[160px] font-mono text-xs" value={modal.data} onChange={(e) => setModal((m: any) => ({ ...m, data: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={save}><Save className="h-4 w-4" /> Save</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- TESTIMONIALS ----------
function TestimonialsTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api("/admin/testimonials")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const setApproved = async (id: number, approved: boolean) => {
    try {
      await api(`/admin/testimonials/${id}`, { method: "PATCH", body: { approved } });
      toast.success(approved ? "Testimonial approved" : "Testimonial hidden");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const remove = async (id: number) => {
    if (!confirm("Delete this testimonial?")) return;
    try {
      await api(`/admin/testimonials/${id}`, { method: "DELETE" });
      toast.success("Testimonial deleted");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-4 py-3">Author</th><th className="px-4 py-3">Rating</th><th className="px-4 py-3">Text</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {(data?.items || []).map((t: any) => (
                <tr key={t.id} className="hover:bg-raised/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-muted">{t.email}</div>
                  </td>
                  <td className="px-4 py-3">{"★".repeat(t.rating)}</td>
                  <td className="px-4 py-3 max-w-md"><div className="line-clamp-3 text-muted">{t.text}</div></td>
                  <td className="px-4 py-3">
                    <Badge className={t.approved ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" : "border-amber-400/30 bg-amber-500/10 text-amber-700"}>{t.approved ? "approved" : "pending"}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {!t.approved && <Button size="sm" variant="success" onClick={() => setApproved(t.id, true)}><CheckCircle2 className="h-3.5 w-3.5" /> Approve</Button>}
                      {t.approved && <Button size="sm" variant="secondary" onClick={() => setApproved(t.id, false)}>Hide</Button>}
                      <Button size="sm" variant="ghost" onClick={() => remove(t.id)} aria-label="Delete testimonial"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {(data?.items || []).length === 0 && <EmptyState title="No testimonials" description="Learners can submit testimonials from their dashboard." />}
    </div>
  );
}

// ---------- SETTINGS ----------
function SettingsTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api("/admin/settings")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const saveSetting = async () => {
    if (!key.trim()) { toast.error("Key is required"); return; }
    setSaving(true);
    try {
      let v: any = value;
      try { v = JSON.parse(value); } catch {}
      await api("/admin/settings", { method: "PUT", body: { key: key.trim(), value: v } });
      toast.success("Setting saved");
      setKey(""); setValue("");
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    setUploadResult("");
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(`/api/admin/upload`, {
        method: "POST",
        headers: { "Content-Type": file.type, Authorization: `Bearer ${localStorage.getItem("aa_token")}` },
        body: buf,
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Upload failed");
      setUploadResult(j.url);
      toast.success("Image uploaded");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Platform status</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-raised/40 p-3">
            <div className="text-xs text-muted">AI mode</div>
            <div className="mt-1 font-bold text-electric-300">{data?.aiMode}</div>
            <div className="mt-1 text-[11px] text-muted">Controlled by LLM_API_KEY env var.</div>
          </div>
          <div className="rounded-xl border border-line bg-raised/40 p-3">
            <div className="text-xs text-muted">Email delivery</div>
            <div className="mt-1 font-bold text-amber-700">not configured</div>
            <div className="mt-1 text-[11px] text-muted">Verify/reset links are returned in API responses.</div>
          </div>
          <div className="rounded-xl border border-line bg-raised/40 p-3">
            <div className="text-xs text-muted">Storage</div>
            <div className="mt-1 font-bold text-electric-300">{data?.storage}</div>
            <div className="mt-1 text-[11px] text-muted">Images served from /uploads.</div>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Settings ({Object.keys(data?.settings || {}).length})</h3>
        {Object.keys(data?.settings || {}).length === 0 ? (
          <p className="text-sm text-muted">No settings stored yet.</p>
        ) : (
          <div className="space-y-1.5">
            {Object.entries(data.settings).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised/40 px-3 py-2 text-xs">
                <span className="font-mono font-semibold text-electric-300">{k}</span>
                <span className="truncate text-muted">{typeof v === "string" ? v : JSON.stringify(v)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Add or update a setting</h3>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Key">
            <input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="e.g. welcome_banner" />
          </Field>
          <Field label="Value (JSON or text)">
            <input className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder='{"enabled":true}' />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <Button onClick={saveSetting} loading={saving}><Save className="h-4 w-4" /> Save setting</Button>
        </div>
        <p className="mt-2 text-[11px] text-muted">The key <code className="rounded bg-raised px-1">ai_mode</code> is controlled by the LLM_API_KEY environment variable and cannot be changed here.</p>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Upload an image</h3>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line bg-raised/40 px-3 py-3 text-sm text-muted hover:border-electric-400/50">
          <Upload className="h-4 w-4" />
          <span>{uploading ? "Uploading…" : "Choose an image (PNG, JPEG, WebP, GIF, max 2 MB)"}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); }} />
        </label>
        {uploadResult && (
          <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700">
            Uploaded: <span className="font-mono">{uploadResult}</span>
            <img src={uploadResult} alt="uploaded" className="mt-2 max-h-40 rounded-lg" />
          </div>
        )}
      </Card>
    </div>
  );
}
