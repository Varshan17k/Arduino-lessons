import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodSchema } from "zod";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | any) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function parseBody<T>(schema: ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (e) {
    if (e instanceof ZodError) {
      const first = e.errors[0];
      throw new ApiError(400, `${first.path.join(".") || "body"}: ${first.message}`);
    }
    throw e;
  }
}

export function intParam(value: unknown, name = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, `Invalid ${name}`);
  return n;
}

export function paginate(query: any, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function todayStr(d = new Date()) {
  // Local date in YYYY-MM-DD
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysAgoStr(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayStr(d);
}

// ---------- Simple realtime pub/sub for WebSocket broadcasts ----------
type Client = { send: (data: string) => void; userId?: number; topics: Set<string> };
const clients = new Set<Client>();

export function addRealtimeClient(client: Client) {
  clients.add(client);
  return () => clients.delete(client);
}
export function broadcast(topic: string, payload: any) {
  const msg = JSON.stringify({ topic, payload, at: Date.now() });
  for (const c of clients) {
    if (c.topics.has(topic) || c.topics.has("*")) {
      try {
        c.send(msg);
      } catch {
        /* ignore broken socket */
      }
    }
  }
}
export function realtimeClientCount() {
  return clients.size;
}

/** Uniform JSON error responder used by the global error handler. */
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;
  if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
  if (err?.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "That record already exists" });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "File is too large" });
  console.error("[error]", err);
  res.status(500).json({ error: "Internal server error" });
}
