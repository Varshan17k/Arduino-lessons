import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, Loader2, X, Inbox } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn, initials } from "../lib/utils";
import { useToast } from "../lib/api";

export function Icon({ name, className }: { name: string | undefined | null; className?: string }) {
  const Cmp = (name && (LucideIcons as any)[name]) || LucideIcons.Cpu;
  return <Cmp className={className} />;
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline" | "success";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, children, disabled, ...props },
  ref,
) {
  const variants: Record<string, string> = {
    primary: "bg-gradient-to-r from-electric-500 to-violet-500 text-white shadow-lg shadow-electric-500/20 hover:brightness-110",
    secondary: "bg-raised text-body border border-line hover:border-electric-400/60",
    outline: "bg-transparent text-body border border-line hover:bg-raised",
    ghost: "bg-transparent text-muted hover:text-body hover:bg-raised/70",
    danger: "bg-rose-500/90 text-white hover:bg-rose-500",
    success: "bg-emerald-500/90 text-white hover:bg-emerald-500",
  };
  const sizes: Record<string, string> = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-12 px-6 text-base rounded-xl gap-2",
    icon: "h-9 w-9 rounded-xl justify-center",
  };
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-electric-400/60 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] whitespace-nowrap",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card p-5", className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", className)}>{children}</span>;
}

export function Progress({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-raised", className)}>
      <div className={cn("h-full rounded-full bg-gradient-to-r from-electric-400 to-violet-400 transition-all duration-500", barClassName)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 py-10 text-muted", className)}>
      <Loader2 className="h-6 w-6 animate-spin text-electric-400" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-electric-400" />
    </div>
  );
}

export function EmptyState({ icon = <Inbox className="h-8 w-8" />, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-raised text-electric-400">{icon}</div>
      <h3 className="text-base font-semibold text-body">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-6 py-8 text-center">
      <AlertCircle className="h-7 w-7 text-rose-400" />
      <p className="text-sm text-rose-700">{message}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-raised", className)} />;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className={cn("max-h-[88vh] w-full overflow-y-auto rounded-2xl border border-line bg-panel p-5 shadow-2xl", wide ? "max-w-3xl" : "max-w-lg")}
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold">{title}</h3>
              <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Toaster() {
  const { toasts, remove } = useToast();
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed bottom-4 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-xl backdrop-blur-lg",
              t.kind === "success" && "border-emerald-400/40 bg-emerald-950/90 text-emerald-100",
              t.kind === "error" && "border-rose-400/40 bg-rose-950/90 text-rose-100",
              t.kind === "info" && "border-electric-400/40 bg-ink-900/95 text-sky-100",
            )}
          >
            {t.kind === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : t.kind === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1">{t.message}</span>
            <button onClick={() => remove(t.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-400">{error}</span>}
    </label>
  );
}

export function Avatar({ name, avatar, size = "md", className }: { name?: string; avatar?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" };
  const isUrl = avatar && /^(https?:|data:|\/)/.test(avatar);
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-electric-500 to-violet-500 font-bold text-white", sizes[size], className)}>
      {isUrl ? <img src={avatar} alt={name || "avatar"} className="h-full w-full object-cover" /> : (avatar || initials(name)).slice(0, 2).toUpperCase()}
    </div>
  );
}

export function StatCard({ icon, label, value, sub, accentClass = "text-electric-400" }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; accentClass?: string }) {
  return (
    <div className="card flex items-center gap-3.5 p-4">
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised", accentClass)}>{icon}</div>
      <div className="min-w-0">
        <div className="truncate text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
        <div className="text-xl font-bold text-body">{value}</div>
        {sub && <div className="truncate text-xs text-muted">{sub}</div>}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">{eyebrow}</div>}
        <h1 className="text-2xl font-extrabold tracking-tight text-body sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs({ tabs, active, onChange, className }: { tabs: { id: string; label: string; icon?: React.ReactNode }[]; active: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel/70 p-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition",
            active === t.id ? "bg-gradient-to-r from-electric-500/90 to-violet-500/90 text-white shadow" : "text-muted hover:bg-raised hover:text-body",
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
