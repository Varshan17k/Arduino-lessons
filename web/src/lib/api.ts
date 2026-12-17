import { create } from "zustand";

const TOKEN_KEY = "aa_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}
export function setToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Toast = { id: number; kind: "success" | "error" | "info"; message: string };
interface ToastState {
  toasts: Toast[];
  push: (kind: Toast["kind"], message: string) => void;
  remove: (id: number) => void;
}
let toastSeq = 1;
export const useToast = create<ToastState>((set) => ({
  toasts: [],
  push: (kind, message) => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200);
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
export const toast = {
  success: (m: string) => useToast.getState().push("success", m),
  error: (m: string) => useToast.getState().push("error", m),
  info: (m: string) => useToast.getState().push("info", m),
};

export async function api<T = any>(path: string, options: { method?: string; body?: any; auth?: boolean; raw?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (options.body !== undefined && !(options.body instanceof Blob) && !(options.body instanceof ArrayBuffer)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  } else if (options.body !== undefined) {
    body = options.body as BodyInit;
  }
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: options.method || (body !== undefined ? "POST" : "GET"), headers, body });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the API running on port 3001?");
  }
  let data: any = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = data?.error || `Request failed (${res.status})`;
    if (res.status === 401 && token) {
      // Session expired or revoked: clear the local token
      useAuth.getState().clearLocal();
    }
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "student" | "instructor" | "admin";
  avatar: string;
  emailVerified: boolean;
}

interface AuthState {
  user: AuthUser | null;
  ready: boolean;
  theme: "dark" | "light";
  loadMe: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => void;
  clearLocal: () => void;
  logout: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
  setTheme: (t: "dark" | "light") => void;
  toggleTheme: () => void;
}

const THEME_KEY = "aa_theme";
function applyTheme(theme: "dark" | "light") {
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  ready: false,
  theme: ((typeof localStorage !== "undefined" && (localStorage.getItem(THEME_KEY) as "dark" | "light")) || "dark") as "dark" | "light",
  loadMe: async () => {
    const token = getToken();
    if (!token) {
      set({ user: null, ready: true });
      return;
    }
    try {
      const res = await api<{ user: AuthUser }>("/auth/me");
      set({ user: res.user, ready: true });
    } catch {
      set({ user: null, ready: true });
    }
  },
  setSession: (token, user) => {
    setToken(token);
    set({ user, ready: true });
  },
  clearLocal: () => {
    setToken("");
    set({ user: null });
  },
  logout: async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } catch {
      /* ignore */
    }
    setToken("");
    set({ user: null });
  },
  setUser: (u) => set({ user: u }),
  setTheme: (t) => {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* ignore */
    }
    applyTheme(t);
    set({ theme: t });
  },
  toggleTheme: () => get().setTheme(get().theme === "dark" ? "light" : "dark"),
}));

// Apply theme as early as possible
if (typeof document !== "undefined") applyTheme(useAuth.getState().theme);
