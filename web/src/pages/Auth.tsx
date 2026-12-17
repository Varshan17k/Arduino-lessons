import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Cpu, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { api, ApiError, useAuth } from "../lib/api";
import { Button, Card, Field } from "../components/ui";
import { Logo } from "../components/Layout";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-6xl items-center px-4 py-10">
      <div className="grid w-full gap-10 lg:grid-cols-2 lg:items-center">
        <div className="hidden lg:block">
          <div className="mb-5">
            <Logo />
          </div>
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            Your electronics <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">laboratory</span> starts here.
          </h2>
          <p className="mt-4 max-w-md text-muted">Track progress across 7 levels, build circuits in the browser, write real Arduino code, solve quizzes and earn badges for genuine learning.</p>
          <ul className="mt-6 space-y-2.5 text-sm text-muted">
            {["Structured curriculum: fundamentals → IoT → advanced electronics", "Interactive Circuit Lab with honest simulation of LED, resistor and button circuits", "Quizzes with explanations, review and retry of incorrect answers", "AI assistant plus a rule-based troubleshooting centre"].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-electric-400" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="mx-auto w-full max-w-md p-6 sm:p-7">
            <div className="mb-5 lg:hidden">
              <Logo />
            </div>
            <h1 className="text-2xl font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
            <div className="mt-5">{children}</div>
            {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{message}</span>
    </div>
  );
}

function GoogleButton({ onDone, mode }: { onDone: () => void; mode: "login" | "register" }) {
  const clientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const { setSession } = useAuth();
  useEffect(() => {
    if (!clientId || !ref.current) return;
    const cb = async (resp: any) => {
      try {
        const from = (window as any).__aaFrom || "/dashboard";
        const r = await api<{ token: string; user: any }>("/auth/google", { body: { credential: resp.credential } });
        setSession(r.token, r.user);
        onDone();
      } catch (e: any) {
        setError(e?.message || "Google sign-in failed");
      }
    };
    const render = () => {
      const g = (window as any).google;
      if (g?.accounts?.id) {
        g.accounts.id.initialize({ client_id: clientId, callback: cb });
        g.accounts.id.renderButton(ref.current, { theme: "filled_black", size: "large", width: 320, text: mode === "login" ? "signin_with" : "signup_with" });
      }
    };
    if ((window as any).google?.accounts?.id) render();
    else {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = render;
      document.head.appendChild(s);
    }
  }, [clientId]);
  if (!clientId) return null;
  return (
    <div className="mt-4">
      <div className="my-4 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <div ref={ref} className="flex justify-center" />
      <ErrorBox message={error} />
    </div>
  );
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as any;
  const from = loc.state?.from || "/dashboard";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) return setError("Enter your email and password.");
    setLoading(true);
    try {
      const r = await api<{ token: string; user: any }>("/auth/login", { body: { email: email.trim(), password } });
      (window as any).__aaFrom = from;
      setSession(r.token, r.user);
      nav(from, { replace: true });
    } catch (e: any) {
      setError(e?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue your learning path."
      footer={
        <>
          New to Arduino Academy?{" "}
          <Link to="/register" className="link font-semibold">
            Create an account
          </Link>
        </>
      }
    >
      <ErrorBox message={error} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email">
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label="Password">
          <div className="relative">
            <input className="input pr-10" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-body" aria-label="Show password">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between text-sm">
          <Link to="/forgot-password" className="link">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Log in
        </Button>
      </form>
      <GoogleButton mode="login" onDone={() => nav(from, { replace: true })} />
      <div className="mt-5 rounded-xl border border-line bg-raised/50 p-3 text-xs text-muted">
        <div className="mb-1 font-semibold text-body">Demo accounts (seeded)</div>
        <div>Student: student@arduino.academy / Learn1234!</div>
        <div>Instructor: instructor@arduino.academy / Teach1234!</div>
        <div>Admin: admin@arduino.academy / Admin1234!</div>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ verifyToken?: string } | null>(null);
  const { setSession } = useAuth();
  const nav = useNavigate();

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Name must be at least 2 characters.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "Enter a valid email address.";
    if (password.length < 8) e.password = "Use at least 8 characters.";
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) e.password = "Use at least one letter and one number.";
    if (confirm !== password) e.confirm = "Passwords do not match.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const r = await api<{ token: string; user: any; verifyToken?: string }>("/auth/register", { body: { name: name.trim(), email: email.trim(), password } });
      setSession(r.token, r.user);
      setDone({ verifyToken: r.verifyToken });
    } catch (e: any) {
      setError(e?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <AuthShell title="Account created" subtitle="Your learning dashboard is ready.">
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              Welcome, {name.split(" ")[0]}! You can start learning now.
              <div className="mt-1 text-emerald-700/80">Email delivery is not configured on this server. Use the verification link below to verify your address.</div>
            </div>
          </div>
          {done.verifyToken && (
            <Link to={`/verify-email?token=${encodeURIComponent(done.verifyToken)}`} className="block">
              <Button variant="secondary" className="w-full">
                <Mail className="h-4 w-4" /> Verify my email now
              </Button>
            </Link>
          )}
          <Button className="w-full" size="lg" onClick={() => nav("/dashboard")}>
            Go to my dashboard
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free, and your progress is saved automatically."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="link font-semibold">
            Log in
          </Link>
        </>
      }
    >
      <ErrorBox message={error} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.name}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Maker" autoComplete="name" />
        </Field>
        <Field label="Email" error={errors.email}>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters with a letter and a number.">
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat the password" autoComplete="new-password" />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Create account
        </Button>
      </form>
      <GoogleButton mode="register" onDone={() => nav("/dashboard", { replace: true })} />
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; resetToken?: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    setLoading(true);
    try {
      const r = await api<{ message: string; resetToken?: string }>("/auth/forgot-password", { body: { email: email.trim() } });
      setResult(r);
    } catch (e: any) {
      setError(e?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Forgot password" subtitle="We will create a password reset link." footer={<Link to="/login" className="link font-semibold">Back to login</Link>}>
      <ErrorBox message={error} />
      {result ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-electric-400/40 bg-electric-500/10 px-3.5 py-3 text-sm text-sky-200">{result.message}</div>
          {result.resetToken ? (
            <>
              <p className="text-xs text-muted">Email delivery is not configured on this server, so the link is shown here instead of being emailed:</p>
              <Link to={`/reset-password?token=${encodeURIComponent(result.resetToken)}`}>
                <Button className="w-full">
                  <KeyRound className="h-4 w-4" /> Open reset password page
                </Button>
              </Link>
            </>
          ) : (
            <p className="text-sm text-muted">If an account exists for that email, a reset link has been generated. If you do not receive it, try again later or contact the administrator.</p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const { clearLocal } = useAuth();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!token.trim()) return setError("Paste the reset token or open the full reset link.");
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return setError("Password must be at least 8 characters with a letter and a number.");
    if (password !== confirm) return setError("Passwords do not match.");
    setLoading(true);
    try {
      await api("/auth/reset-password", { body: { token: token.trim(), password } });
      clearLocal();
      setDone(true);
    } catch (e: any) {
      setError(e?.message || "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset password" subtitle="Choose a new password for your account." footer={<Link to="/login" className="link font-semibold">Back to login</Link>}>
      <ErrorBox message={error} />
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Your password was changed. You can log in with the new password now.
          </div>
          <Link to="/login">
            <Button className="w-full">Go to login</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Reset token" hint="Filled automatically when you open the reset link.">
            <input className="input font-mono text-xs" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Reset token" />
          </Field>
          <Field label="New password">
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Set new password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"idle" | "loading" | "ok" | "error">(token ? "loading" : "idle");
  const [message, setMessage] = useState("");
  const { loadMe, user } = useAuth();

  const verify = async (t: string) => {
    setState("loading");
    try {
      await api("/auth/verify-email", { body: { token: t } });
      setState("ok");
      await loadMe();
    } catch (e: any) {
      setState("error");
      setMessage(e?.message || "Verification failed");
    }
  };

  useEffect(() => {
    if (token) verify(token);
  }, [token]);

  const resend = async () => {
    setMessage("");
    try {
      const r = await api<{ verifyToken?: string; message: string }>("/auth/resend-verification", { body: {} });
      if (r.verifyToken) {
        setMessage("Email delivery is not configured, so open this link: /verify-email?token=" + r.verifyToken);
        verify(r.verifyToken);
      } else setMessage(r.message);
    } catch (e: any) {
      setMessage(e?.message || "Could not resend");
    }
  };

  return (
    <AuthShell title="Email verification" subtitle="Verify your email address to secure your account.">
      {state === "ok" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Your email address is verified.
          </div>
          <Link to="/dashboard">
            <Button className="w-full">Go to dashboard</Button>
          </Link>
        </div>
      )}
      {state === "loading" && <p className="text-sm text-muted">Checking your verification link…</p>}
      {state === "error" && (
        <div className="space-y-3">
          <ErrorBox message={message} />
          <Button variant="secondary" onClick={() => token && verify(token)}>
            Try again
          </Button>
        </div>
      )}
      {state === "idle" && (
        <div className="space-y-4">
          {user?.emailVerified ? (
            <p className="text-sm text-emerald-700">Your email is already verified.</p>
          ) : (
            <>
              <p className="text-sm text-muted">Open the verification link from your email. Email delivery is not configured on this server, so use the resend button below to generate a verification link.</p>
              <Button className="w-full" onClick={resend} disabled={!user}>
                <Mail className="h-4 w-4" /> {user ? "Generate a verification link" : "Log in first"}
              </Button>
            </>
          )}
          {message && <div className="break-all rounded-xl border border-line bg-raised/60 p-3 text-xs text-muted">{message}</div>}
        </div>
      )}
    </AuthShell>
  );
}
