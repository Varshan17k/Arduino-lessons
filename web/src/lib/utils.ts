import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtMinutes(min: number | undefined | null) {
  const m = Math.max(0, Math.round(Number(min) || 0));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function timeAgo(unixSeconds: number | null | undefined) {
  if (!unixSeconds) return "—";
  const diff = Math.floor(Date.now() / 1000) - unixSeconds;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} d ago`;
  return new Date(unixSeconds * 1000).toLocaleDateString();
}

export function fmtNum(n: number | undefined | null) {
  return new Intl.NumberFormat("en-US").format(Number(n) || 0);
}

export function initials(name: string | undefined | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export const ACCENTS: Record<string, { text: string; bg: string; ring: string; gradient: string; bar: string }> = {
  cyan: { text: "text-cyan-300", bg: "bg-cyan-500/10", ring: "ring-cyan-400/30", gradient: "from-cyan-500/25 to-blue-600/10", bar: "bg-cyan-400" },
  blue: { text: "text-sky-700", bg: "bg-sky-500/10", ring: "ring-sky-400/30", gradient: "from-sky-500/25 to-indigo-600/10", bar: "bg-sky-400" },
  violet: { text: "text-violet-300", bg: "bg-violet-500/10", ring: "ring-violet-400/30", gradient: "from-violet-500/25 to-fuchsia-600/10", bar: "bg-violet-400" },
  emerald: { text: "text-emerald-700", bg: "bg-emerald-500/10", ring: "ring-emerald-400/30", gradient: "from-emerald-500/25 to-teal-600/10", bar: "bg-emerald-400" },
  indigo: { text: "text-indigo-300", bg: "bg-indigo-500/10", ring: "ring-indigo-400/30", gradient: "from-indigo-500/25 to-blue-600/10", bar: "bg-indigo-400" },
  rose: { text: "text-rose-700", bg: "bg-rose-500/10", ring: "ring-rose-400/30", gradient: "from-rose-500/25 to-orange-600/10", bar: "bg-rose-400" },
  amber: { text: "text-amber-700", bg: "bg-amber-500/10", ring: "ring-amber-400/30", gradient: "from-amber-500/25 to-orange-600/10", bar: "bg-amber-400" },
};
export function accent(key: string | undefined | null) {
  return ACCENTS[key || "blue"] || ACCENTS.blue;
}

export const DIFFICULTY_STYLES: Record<string, string> = {
  Beginner: "bg-emerald-500/15 text-emerald-700 border-emerald-400/30",
  Intermediate: "bg-amber-500/15 text-amber-700 border-amber-400/30",
  Advanced: "bg-rose-500/15 text-rose-700 border-rose-400/30",
  Expert: "bg-violet-500/15 text-violet-300 border-violet-400/30",
};
