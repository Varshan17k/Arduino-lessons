import express from "express";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { WebSocketServer } from "ws";
import { attachUser, rateLimit } from "./auth";
import { errorHandler, addRealtimeClient, realtimeClientCount } from "./utils";
import { seed } from "./seed";
import { get } from "./db";
import authRoutes from "./routes/auth";
import learningRoutes from "./routes/learning";
import quizRoutes from "./routes/quiz";
import projectRoutes from "./routes/projects";
import componentRoutes from "./routes/components";
import circuitRoutes from "./routes/circuits";
import aiRoutes from "./routes/ai";
import challengeRoutes from "./routes/challenges";
import analyticsRoutes from "./routes/analytics";
import adminRoutes from "./routes/admin";
import { aiMode } from "./ai";

const PORT = Number(process.env.PORT) || 3001;
const HOST = "127.0.0.1";
const NODE_ENV = process.env.NODE_ENV || "development";

const app = express();
app.disable("x-powered-by");

// ---------- Security headers ----------
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  if (NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  next();
});

// ---------- CORS ----------
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.includes(origin) || allowedOrigins.includes("*"))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  next();
});

// ---------- Body parsing ----------
app.use(express.json({ limit: "1mb" }));
app.use(express.raw({ type: ["image/png", "image/jpeg", "image/webp", "image/gif"], limit: "2mb" }));

// ---------- Auth context + API rate limit ----------
app.use("/api", attachUser);
app.use("/api", rateLimit("api", 1500, 15 * 60 * 1000));

// ---------- Routes ----------
app.get("/api/health", (_req, res) => res.json({ ok: true, status: "up", aiMode: aiMode(), time: new Date().toISOString() }));
app.use("/api/auth", authRoutes);
app.use("/api", learningRoutes);
app.use("/api", quizRoutes);
app.use("/api", projectRoutes);
app.use("/api", componentRoutes);
app.use("/api", circuitRoutes);
app.use("/api", aiRoutes);
app.use("/api", challengeRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", adminRoutes);

app.use("/api", (_req, res) => res.status(404).json({ error: "API endpoint not found" }));

// ---------- Uploaded images ----------
const uploadsDir = path.join(import.meta.dir, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });
app.use("/uploads", express.static(uploadsDir, { maxAge: "7d", setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff") }));

// ---------- Built frontend (production) ----------
const distDir = path.join(import.meta.dir, "..", "web", "dist");
if (fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir, { maxAge: "1h", index: false }));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://accounts.google.com https://apis.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; worker-src 'self' blob:;",
    );
    res.sendFile(path.join(distDir, "index.html"));
  });
} else {
  app.get("/", (_req, res) => res.json({ name: "Arduino Academy API", message: "Frontend not built. Run the Vite dev server (bun run dev) or build the frontend (bun run build)." }));
}

app.use(errorHandler);

// ---------- HTTP + WebSocket server ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (socket) => {
  const client = { send: (data: string) => socket.readyState === 1 && socket.send(data), topics: new Set<string>(["leaderboard"]) };
  const remove = addRealtimeClient(client);
  socket.send(JSON.stringify({ topic: "hello", payload: { message: "Connected to Arduino Academy realtime", online: realtimeClientCount() } }));
  socket.on("message", (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.action === "subscribe" && Array.isArray(msg.topics)) {
        client.topics = new Set(msg.topics.map(String).slice(0, 10));
        socket.send(JSON.stringify({ topic: "subscribed", payload: { topics: [...client.topics] } }));
      } else if (msg.action === "ping") {
        socket.send(JSON.stringify({ topic: "pong", payload: { at: Date.now() } }));
      }
    } catch {
      /* ignore invalid messages */
    }
  });
  socket.on("close", remove);
  socket.on("error", remove);
});

const heartbeat = setInterval(() => {
  for (const s of wss.clients) {
    if (s.readyState === 1) s.send(JSON.stringify({ topic: "heartbeat", payload: { at: Date.now(), online: realtimeClientCount() } }));
  }
}, 30000);
heartbeat.unref?.();

server.listen(PORT, HOST, () => {
  console.log(`Arduino Academy API listening on http://${HOST}:${PORT} (${NODE_ENV})`);
  console.log(`AI assistant mode: ${aiMode()}${aiMode() === "offline" ? " (set LLM_API_KEY to enable the LLM)" : ""}`);
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));

export { app, server };
