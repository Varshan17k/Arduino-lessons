import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, Navigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Bot,
  ChevronDown,
  CircuitBoard,
  Code2,
  Cpu,
  FolderKanban,
  Github,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  HelpCircle as QuizIcon,
  Radio,
  Shield,
  Swords,
  Trophy,
  User,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../lib/api";
import { Avatar, Button } from "./ui";
import { cn } from "../lib/utils";

const primaryNav = [
  { to: "/", label: "Home", end: true },
  { to: "/learn", label: "Learn" },
  { to: "/courses", label: "Courses" },
  { to: "/circuit-lab", label: "Circuit Lab" },
  { to: "/code-lab", label: "Code Lab" },
  { to: "/projects", label: "Projects" },
  { to: "/quizzes", label: "Quiz Arena" },
  { to: "/about", label: "About" },
];

const moreNav = [
  { to: "/components", label: "Component Library", icon: <CircuitBoard className="h-4 w-4" /> },
  { to: "/assistant", label: "AI Assistant", icon: <Bot className="h-4 w-4" /> },
  { to: "/troubleshooting", label: "Troubleshooting Centre", icon: <LifeBuoy className="h-4 w-4" /> },
  { to: "/challenges", label: "Challenge Arena", icon: <Swords className="h-4 w-4" /> },
  { to: "/leaderboard", label: "Leaderboard", icon: <Trophy className="h-4 w-4" /> },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-electric-400 to-violet-500 shadow-glow">
        <Cpu className="h-5 w-5 text-white" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-sm font-extrabold tracking-tight text-body">Arduino Academy</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-electric-400">Learn · Build · Create</span>
        </span>
      )}
    </Link>
  );
}

function LearnRedirect() {
  const user = useAuth((s) => s.user);
  return <Navigate to={user ? "/dashboard" : "/courses"} replace />;
}

function Navbar() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const moreRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
    setUserOpen(false);
  }, [loc.pathname]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const isStaff = user && (user.role === "admin" || user.role === "instructor");

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-base/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Logo />
        <nav className="ml-4 hidden flex-1 items-center gap-0.5 xl:flex">
          {primaryNav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end as boolean | undefined}
              className={({ isActive }) =>
                cn("rounded-lg px-3 py-2 text-sm font-medium transition", isActive ? "bg-electric-500/15 text-electric-300" : "text-muted hover:bg-raised/70 hover:text-body")
              }
            >
              {n.label}
            </NavLink>
          ))}
          <div className="relative" ref={moreRef}>
            <button onClick={() => setMoreOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-raised/70 hover:text-body">
              More <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <AnimatePresence>
              {moreOpen && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute left-0 top-full mt-2 w-60 rounded-2xl border border-line bg-panel p-1.5 shadow-2xl">
                  {moreNav.map((n) => (
                    <Link key={n.to} to={n.to} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted transition hover:bg-raised hover:text-body">
                      {n.icon}
                      {n.label}
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <div className="relative" ref={userRef}>
              <button onClick={() => setUserOpen((v) => !v)} className="flex items-center gap-2 rounded-xl border border-line bg-raised/60 py-1 pl-1 pr-2.5 transition hover:border-electric-400/50">
                <Avatar name={user.name} avatar={user.avatar} size="sm" />
                <span className="hidden max-w-[110px] truncate text-sm font-semibold sm:block">{user.name.split(" ")[0]}</span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:block" />
              </button>
              <AnimatePresence>
                {userOpen && (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-line bg-panel p-1.5 shadow-2xl">
                    <div className="border-b border-line px-3 py-2">
                      <div className="truncate text-sm font-semibold">{user.name}</div>
                      <div className="truncate text-xs text-muted">{user.email}</div>
                    </div>
                    <Link to="/dashboard" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted hover:bg-raised hover:text-body">
                      <LayoutDashboard className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link to="/profile" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted hover:bg-raised hover:text-body">
                      <User className="h-4 w-4" /> Profile & settings
                    </Link>
                    {isStaff && (
                      <Link to="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted hover:bg-raised hover:text-body">
                        <Shield className="h-4 w-4" /> {user.role === "admin" ? "Admin dashboard" : "Instructor studio"}
                      </Link>
                    )}
                    <button
                      onClick={async () => {
                        await logout();
                        navigate("/");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" /> Log out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="rounded-xl px-3.5 py-2 text-sm font-semibold text-muted transition hover:bg-raised hover:text-body">
                Login
              </Link>
              <Link to="/register">
                <Button size="sm" className="h-9 px-4">
                  <Zap className="h-3.5 w-3.5" /> Get Started
                </Button>
              </Link>
            </div>
          )}
          <button onClick={() => setMobileOpen((v) => !v)} className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-body xl:hidden" aria-label="Open menu">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line bg-panel xl:hidden">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-1.5 p-4">
              {[...primaryNav, ...moreNav].map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={(n as any).end}
                  className={({ isActive }) => cn("rounded-xl px-3 py-2.5 text-sm font-medium", isActive ? "bg-electric-500/15 text-electric-300" : "text-muted hover:bg-raised hover:text-body")}
                >
                  {n.label}
                </NavLink>
              ))}
              {!user && (
                <div className="col-span-2 mt-2 grid grid-cols-2 gap-2">
                  <Link to="/login">
                    <Button variant="secondary" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button className="w-full">Get Started</Button>
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-20 border-t border-line/70 bg-panel/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">An interactive laboratory for Arduino, electronics, embedded systems and IoT. Learn by building, testing and fixing real circuits.</p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">Learn</h4>
          <ul className="space-y-2 text-sm">
            <li><Link className="text-muted hover:text-body" to="/courses">Courses</Link></li>
            <li><Link className="text-muted hover:text-body" to="/circuit-lab">Circuit Lab</Link></li>
            <li><Link className="text-muted hover:text-body" to="/code-lab">Code Lab</Link></li>
            <li><Link className="text-muted hover:text-body" to="/projects">Projects</Link></li>
            <li><Link className="text-muted hover:text-body" to="/quizzes">Quiz Arena</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">Platform</h4>
          <ul className="space-y-2 text-sm">
            <li><Link className="text-muted hover:text-body" to="/about">About</Link></li>
            <li><Link className="text-muted hover:text-body" to="/about#contact">Contact</Link></li>
            <li><Link className="text-muted hover:text-body" to="/docs">Documentation</Link></li>
            <li><Link className="text-muted hover:text-body" to="/components">Component Library</Link></li>
            <li><Link className="text-muted hover:text-body" to="/assistant">AI Assistant</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">Legal & code</h4>
          <ul className="space-y-2 text-sm">
            <li><Link className="text-muted hover:text-body" to="/privacy">Privacy</Link></li>
            <li><Link className="text-muted hover:text-body" to="/terms">Terms</Link></li>
            <li>
              <a className="inline-flex items-center gap-1.5 text-muted hover:text-body" href="https://github.com" target="_blank" rel="noopener noreferrer">
                <Github className="h-4 w-4" /> GitHub
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/70 px-4 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} Arduino Academy. Educational content only. Always follow safe electrical practice. Arduino is a trademark of Arduino SA; this platform is independent.
      </div>
    </footer>
  );
}

/** Server-activity + learning-time heartbeat for signed-in users on non-lesson pages. */
function ActivityHeartbeat() {
  const user = useAuth((s) => s.user);
  const loc = useLocation();
  useEffect(() => {
    if (!user) return;
    let seconds = 0;
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") seconds += 10;
    }, 10000);
    const flush = setInterval(() => {
      if (seconds > 0) {
        const s = seconds;
        seconds = 0;
        fetch("/api/activity/ping", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("aa_token") || ""}` }, body: JSON.stringify({ seconds: s }) }).catch(() => {});
      }
    }, 60000);
    return () => {
      clearInterval(tick);
      clearInterval(flush);
    };
  }, [user?.id]);
  // scroll to top on navigation
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  return null;
}

export function AppShell() {
  const loadMe = useAuth((s: any) => s.loadMe);
  const ready = useAuth((s: any) => s.ready);
  useEffect(() => { loadMe(); }, [loadMe]);
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-electric-400 border-t-transparent" />
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ActivityHeartbeat />
    </div>
  );
}

export function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-electric-400 border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <Shield className="mx-auto mb-4 h-10 w-10 text-rose-400" />
        <h1 className="text-2xl font-bold">You do not have permission to open this page</h1>
        <p className="mt-2 text-sm text-muted">This area is for {roles.join(" or ")} accounts.</p>
        <Link to="/dashboard" className="mt-6 inline-block">
          <Button>Go to dashboard</Button>
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

export { LearnRedirect };
