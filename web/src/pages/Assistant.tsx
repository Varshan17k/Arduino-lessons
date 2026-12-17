import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, ExternalLink, Info, Send, Sparkles, Trash2, User, Wrench } from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, PageHeader } from "../components/ui";
import { Markdown } from "../components/Markdown";
import { cn } from "../lib/utils";

interface Source {
  title: string;
  kind: string;
  slug: string;
}
interface WiringGuide {
  component: string;
  board: string;
  rows: { pin: string; boardPin: string; purpose: string }[];
  voltage?: string;
  extras?: string[];
  notes?: string[];
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  mode?: string;
  note?: string;
  sources?: Source[];
  wiring?: WiringGuide;
  error?: boolean;
}

const SUGGESTIONS = [
  "How does an LED work?",
  "What is GPIO?",
  "Why is my sensor not working?",
  "How do I connect DHT11 to Arduino UNO?",
  "Explain analogWrite",
  "How do I connect an HC-SR04 ultrasonic sensor?",
  "Which component should I use to limit LED current?",
  "What does 'not in sync: stk500_getsync' mean?",
  "Compare UART, I2C and SPI",
  "How can I improve my project?",
];

const WELCOME: Msg = {
  role: "assistant",
  content: "**Hello! I am your Arduino learning assistant.**\n\nAsk me about electronics topics, Arduino code, pin connections, components, compiler errors or project advice. I answer from the platform's own knowledge base (lessons, component library and wiring guides). If the server has an LLM key configured, free-form answers come from that model instead.\n\nI never invent datasheet values and I cannot test your hardware. Always check the linked manufacturer datasheet before you power a circuit.",
};

function sourceLink(s: Source) {
  if (s.kind === "component" || s.kind === "module") return `/components/${s.slug}`;
  if (s.kind === "troubleshooting") return `/troubleshooting?category=${encodeURIComponent(s.slug)}`;
  if (s.kind === "lesson") return /^\d+$/.test(s.slug) ? `/lessons/${s.slug}` : `/courses/${s.slug}`;
  return "/assistant";
}

export default function AssistantPage() {
  const { user, ready } = useAuth();
  const nav = useNavigate();
  const [messages, setMessages] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [configuredMode, setConfiguredMode] = useState<string>("");
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  useEffect(() => {
    api("/stats")
      .then((s) => setConfiguredMode(s.aiMode))
      .catch(() => {});
  }, []);

  const ask = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || sending) return;
    if (!user) {
      toast.info("Log in to ask the AI assistant.");
      nav("/login", { state: { from: "/assistant" } });
      return;
    }
    if (q.length < 2) {
      toast.error("Type a longer question.");
      return;
    }
    setInput("");
    const history = messages
      .filter((m) => !m.error && m.content !== WELCOME.content)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, { role: "user", content: q }]);
    setSending(true);
    try {
      const r = await api("/ai/ask", { body: { message: q, history } });
      setMessages((m) => [...m, { role: "assistant", content: r.answer, mode: r.mode, note: r.note, sources: r.sources, wiring: r.wiring }]);
    } catch (e: any) {
      setMessages((m) => [...m, { role: "assistant", content: e.message || "The assistant could not answer. Try again.", error: true }]);
    } finally {
      setSending(false);
    }
  };

  const clear = () => {
    setMessages([WELCOME]);
    setInput("");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        eyebrow="AI learning assistant"
        title="Arduino tutor, debugging helper and project mentor"
        subtitle="Ask about concepts, code, wiring, compiler errors, components or project ideas. Answers include sources from the platform and wiring tables where relevant."
        actions={
          <>
            <Badge className={cn("border-line", configuredMode === "llm" ? "bg-violet-500/10 text-violet-300" : "bg-raised text-muted")}>
              <Sparkles className="h-3 w-3" /> {configuredMode === "llm" ? "LLM connected" : "Offline knowledge base"}
            </Badge>
            <Button size="sm" variant="secondary" onClick={clear}>
              <Trash2 className="h-3.5 w-3.5" /> New chat
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
        <Card className="flex min-h-[560px] flex-col overflow-hidden p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" style={{ maxHeight: "calc(100vh - 330px)", minHeight: 380 }}>
            {messages.map((m, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
                <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", m.role === "user" ? "bg-violet-500/20 text-violet-300" : "bg-electric-500/15 text-electric-300")}>
                  {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div className={cn("min-w-0 max-w-[86%] rounded-2xl border px-4 py-3 text-sm", m.role === "user" ? "border-violet-400/30 bg-violet-500/10" : m.error ? "border-rose-400/30 bg-rose-500/10" : "border-line bg-raised/50")}>
                  {m.role === "assistant" ? (
                    <>
                      <Markdown text={m.content} className="prose-lesson [&>p:last-child]:mb-0 [&_table]:text-xs" />
                      {m.wiring && (
                        <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-panel/70">
                          <div className="border-b border-line px-3 py-2 text-xs font-bold">
                            {m.wiring.component} → {m.wiring.board}
                          </div>
                          <table className="w-full text-xs">
                            <thead className="bg-raised text-left uppercase tracking-wide text-muted">
                              <tr>
                                <th className="px-3 py-1.5">Component pin</th>
                                <th className="px-3 py-1.5">Board pin</th>
                                <th className="px-3 py-1.5">Purpose</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line/70">
                              {m.wiring.rows.map((r, ri) => (
                                <tr key={ri}>
                                  <td className="px-3 py-1.5 font-mono text-electric-300">{r.pin}</td>
                                  <td className="px-3 py-1.5 font-mono">{r.boardPin}</td>
                                  <td className="px-3 py-1.5 text-muted">{r.purpose}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {(m.wiring.extras?.length || m.wiring.notes?.length) ? (
                            <div className="space-y-1 border-t border-line px-3 py-2 text-[11px] text-muted">
                              {m.wiring.voltage && <div><strong className="text-body">Voltage:</strong> {m.wiring.voltage}</div>}
                              {m.wiring.extras?.map((x, xi) => <div key={`e${xi}`}>• Extra part: {x}</div>)}
                              {m.wiring.notes?.map((x, xi) => <div key={`n${xi}`}>• {x}</div>)}
                            </div>
                          ) : null}
                        </div>
                      )}
                      {m.note && (
                        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-700">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {m.note}
                        </div>
                      )}
                      {(m.sources?.length || m.mode) && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5 text-[11px] text-muted">
                          {m.mode && <span className="chip">{m.mode === "llm" ? "LLM answer" : "Offline knowledge base"}</span>}
                          {m.sources?.map((s, si) => (
                            <Link key={si} to={sourceLink(s)} className="chip hover:border-electric-400/50 hover:text-electric-300">
                              <ExternalLink className="h-3 w-3" /> {s.title}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  )}
                </div>
              </motion.div>
            ))}
            <AnimatePresence>
              {sending && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-electric-500/15 text-electric-300">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-1 rounded-2xl border border-line bg-raised/50 px-4 py-3">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-electric-400" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div ref={endRef} />
          </div>

          <div className="border-t border-line bg-panel/80 p-3">
            {!user && ready && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
                <span>Log in to send questions.</span>
                <Link to="/login" state={{ from: "/assistant" }}>
                  <Button size="sm" variant="secondary">
                    Log in
                  </Button>
                </Link>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={taRef}
                className="input min-h-[46px] max-h-36 flex-1 resize-y"
                rows={1}
                placeholder="Ask a question, for example: How do I connect DHT11 to an Arduino UNO?"
                value={input}
                maxLength={3000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    ask();
                  }
                }}
              />
              <Button onClick={() => ask()} loading={sending} disabled={!input.trim()} className="h-[46px] shrink-0">
                <Send className="h-4 w-4" /> Send
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">Enter sends · Shift+Enter adds a new line · limit 30 questions per 10 minutes</p>
          </div>
        </Card>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Try asking</h2>
            <div className="flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} disabled={sending} className="rounded-xl border border-line bg-raised/40 px-3 py-2 text-left text-xs text-muted transition hover:border-electric-400/50 hover:text-body disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </Card>
          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Wrench className="h-4 w-4 text-electric-400" /> How it works
            </h2>
            <ul className="space-y-2 text-xs text-muted">
              <li>• The offline mode searches the lessons, component library, wiring guides and troubleshooting data stored in this platform.</li>
              <li>• If the server has <code className="rounded bg-raised px-1">LLM_API_KEY</code> set, your question is also sent to that LLM provider; the server never exposes the key to the browser.</li>
              <li>• The assistant does not test hardware and does not replace a datasheet.</li>
            </ul>
            <Link to="/troubleshooting" className="mt-3 inline-flex text-xs font-semibold text-electric-400 hover:text-electric-300">
              Have a hardware problem? Open the Troubleshooting Centre →
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
