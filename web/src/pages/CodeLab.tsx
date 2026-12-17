import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Editor, { loader, type OnMount } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import {
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Download,
  FilePlus2,
  FolderOpen,
  Info,
  Lightbulb,
  Loader2,
  Play,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  XCircle,
} from "lucide-react";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, Field, Modal, Spinner } from "../components/ui";
import { Markdown } from "../components/Markdown";
import { cn } from "../lib/utils";

// Use the locally bundled monaco-editor instead of a CDN so the Code Lab works offline.
(self as any).MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
};
loader.config({ monaco });

interface Template {
  key: string;
  title: string;
  board: string;
  description: string;
  note?: string;
  code: string;
}

const TEMPLATES: Template[] = [
  {
    key: "blink",
    title: "Blink — first sketch",
    board: "arduino:avr:uno",
    description: "Blinks the built-in LED on D13 once per second. The classic first Arduino program.",
    code: `// Blink — the first Arduino program
// Blinks the built-in LED (pin 13 on Arduino UNO) once per second.

const int LED_PIN = 13;   // built-in LED on the UNO board

void setup() {
  pinMode(LED_PIN, OUTPUT);   // set the pin as an output
}

void loop() {
  digitalWrite(LED_PIN, HIGH);  // LED on (5 V on the pin)
  delay(1000);                  // wait 1000 ms = 1 second
  digitalWrite(LED_PIN, LOW);   // LED off (0 V on the pin)
  delay(1000);                  // wait another second
}
`,
  },
  {
    key: "button-led",
    title: "Push button controls an LED",
    board: "arduino:avr:uno",
    description: "Reads a button on D2 with the internal pull-up and lights an LED on D9 with a resistor.",
    code: `// Push button on D2 (to GND) lights an LED on D9 (with a 220 ohm resistor)

const int BUTTON_PIN = 2;
const int LED_PIN = 9;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);  // HIGH when released, LOW when pressed
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int pressed = digitalRead(BUTTON_PIN) == LOW;
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
  Serial.println(pressed ? "pressed" : "released");
  delay(100);
}
`,
  },
  {
    key: "pwm-fade",
    title: "PWM LED fade",
    board: "arduino:avr:uno",
    description: "Fades an LED smoothly using analogWrite() on a PWM pin (D9).",
    code: `// PWM fade: LED anode -> 220 ohm -> D9, cathode -> GND

const int LED_PIN = 9;   // PWM pin (~)

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  for (int brightness = 0; brightness <= 255; brightness += 5) {
    analogWrite(LED_PIN, brightness);  // duty cycle 0..255
    delay(20);
  }
  for (int brightness = 255; brightness >= 0; brightness -= 5) {
    analogWrite(LED_PIN, brightness);
    delay(20);
  }
}
`,
  },
  {
    key: "serial-read",
    title: "Serial monitor and analog read",
    board: "arduino:avr:uno",
    description: "Reads a potentiometer on A0 and prints the value and voltage to the Serial Monitor.",
    code: `// Read a potentiometer on A0 (outer legs to 5V and GND) and print the voltage

const int POT_PIN = A0;

void setup() {
  Serial.begin(9600);
  while (!Serial) {
    // wait for the serial port on boards that need it
  }
  Serial.println("Potentiometer reader ready");
}

void loop() {
  int raw = analogRead(POT_PIN);            // 0..1023
  float volts = raw * (5.0 / 1023.0);       // convert to volts
  Serial.print("raw = ");
  Serial.print(raw);
  Serial.print("  voltage = ");
  Serial.print(volts, 2);
  Serial.println(" V");
  delay(500);
}
`,
  },
  {
    key: "dht11",
    title: "DHT11 temperature and humidity",
    board: "arduino:avr:uno",
    description: "Reads a DHT11 module on D2 with the Adafruit DHT library.",
    note: "Needs the Adafruit DHT sensor library and Adafruit Unified Sensor library in the Arduino IDE (Library Manager).",
    code: `// DHT11 on D2: VCC -> 5V, GND -> GND, DATA -> D2 (10k pull-up on bare parts)
#include <DHT.h>

#define DHTPIN 2
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  float humidity = dht.readHumidity();
  float tempC = dht.readTemperature();
  if (isnan(humidity) || isnan(tempC)) {
    Serial.println("DHT11 read failed - check wiring");
  } else {
    Serial.print("Humidity: ");
    Serial.print(humidity);
    Serial.print(" %  Temperature: ");
    Serial.print(tempC);
    Serial.println(" C");
  }
  delay(2000);
}
`,
  },
  {
    key: "ultrasonic",
    title: "HC-SR04 distance meter",
    board: "arduino:avr:uno",
    description: "Measures distance with an HC-SR04 ultrasonic sensor (TRIG D9, ECHO D10).",
    code: `// HC-SR04: VCC -> 5V, GND -> GND, TRIG -> D9, ECHO -> D10

const int TRIG_PIN = 9;
const int ECHO_PIN = 10;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  unsigned long duration = pulseIn(ECHO_PIN, HIGH);
  float distanceCm = duration * 0.0343 / 2.0;   // speed of sound ~343 m/s
  Serial.print("Distance: ");
  Serial.print(distanceCm);
  Serial.println(" cm");
  delay(500);
}
`,
  },
  {
    key: "esp32-web",
    title: "ESP32 Wi-Fi web server",
    board: "esp32:esp32:esp32",
    description: "Connects an ESP32 to Wi-Fi and serves a small web page that shows an analog reading.",
    note: "Replace WIFI_SSID and WIFI_PASSWORD. ESP32 pins are 3.3 V only.",
    code: `#include <WiFi.h>
#include <WebServer.h>

const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

WebServer server(80);
const int SENSOR_PIN = 34;   // input-only ADC pin on the ESP32

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.print("Connected. Open http://");
  Serial.println(WiFi.localIP());

  server.on("/", []() {
    int value = analogRead(SENSOR_PIN);
    String html = "<h1>ESP32 Monitor</h1><p>ADC reading: " + String(value) + "</p>";
    server.send(200, "text/html", html);
  });
  server.begin();
}

void loop() {
  server.handleClient();
}
`,
  },
];

const BOARD_LABEL: Record<string, string> = {
  "arduino:avr:uno": "Arduino UNO",
  "arduino:avr:nano": "Arduino Nano",
  "arduino:avr:mega": "Arduino Mega",
  esp32: "ESP32 DevKit",
};

/** Simple brace-based formatter for Arduino sketches. */
function formatSketch(src: string): string {
  const lines = src.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let indent = 0;
  for (let raw of lines) {
    raw = raw.trim();
    if (!raw) {
      out.push("");
      continue;
    }
    if (raw.startsWith("}") || raw.startsWith(")") || raw.startsWith("]")) indent = Math.max(0, indent - 1);
    out.push("  ".repeat(indent) + raw);
    const opens = (raw.match(/{/g) || []).length;
    const closes = (raw.match(/}/g) || []).length;
    indent = Math.max(0, indent + opens - closes);
    // keep single-line blocks from affecting the next line
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

interface CodeProjectSummary {
  id: number;
  title: string;
  boardType: string;
  createdAt: number;
  updatedAt: number;
}

export default function CodeLabPage() {
  const [params, setParams] = useSearchParams();
  const user = useAuth((s) => s.user);
  const nav = useNavigate();

  const initialTemplate = TEMPLATES.find((t) => t.key === params.get("template")) || TEMPLATES[0];
  const [docKey, setDocKey] = useState(0);
  const [title, setTitle] = useState(initialTemplate.title);
  const [board, setBoard] = useState(initialTemplate.board);
  const [templateKey, setTemplateKey] = useState(initialTemplate.key);
  const [code, setCode] = useState(initialTemplate.code);
  const [currentId, setCurrentId] = useState<number | null>(null);

  const [projects, setProjects] = useState<CodeProjectSummary[]>([]);
  const [loadOpen, setLoadOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);

  const [explainOpen, setExplainOpen] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [explainLine, setExplainLine] = useState<number | null>(null);
  const [explainedLineText, setExplainedLineText] = useState("");
  const [explanation, setExplanation] = useState<any>(null);
  const [explainError, setExplainError] = useState("");
  const [serialStatus, setSerialStatus] = useState("");

  const editorRef = useRef<any>(null);
  const initial = TEMPLATES.find((t) => t.key === initialTemplate.key)!;

  const refreshProjects = useCallback(() => {
    if (!user) return setProjects([]);
    api("/code-projects/mine")
      .then((r) => setProjects(r.items))
      .catch(() => setProjects([]));
  }, [user?.id]);
  useEffect(refreshProjects, [user?.id, refreshProjects]);

  useEffect(() => {
    if (params.get("template")) {
      params.delete("template");
      setParams(params, { replace: true });
    }
  }, []);

  const template = TEMPLATES.find((t) => t.key === templateKey);
  const noteText = template?.note;

  const applyTemplate = (key: string) => {
    const t = TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    setTemplateKey(key);
    setTitle(t.title);
    setBoard(t.board);
    setCode(t.code);
    setCurrentId(null);
    setDocKey((k) => k + 1);
    setExplanation(null);
    setExplainOpen(false);
  };

  const newSketch = () => {
    const starter = `// New Arduino sketch\n\nvoid setup() {\n  // runs once when the board powers up\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  // runs again and again\n}\n`;
    setTemplateKey("");
    setTitle("Untitled sketch");
    setBoard("arduino:avr:uno");
    setCode(starter);
    setCurrentId(null);
    setDocKey((k) => k + 1);
    setExplanation(null);
    setExplainOpen(false);
  };

  const openProject = async (id: number) => {
    setLoadingProject(true);
    try {
      const r = await api(`/code-projects/${id}`);
      setCurrentId(r.id);
      setTitle(r.title);
      setBoard(r.boardType || "arduino:avr:uno");
      setCode(r.sourceCode);
      setTemplateKey("");
      setDocKey((k) => k + 1);
      setLoadOpen(false);
      setExplanation(null);
      setExplainOpen(false);
      toast.success(`Opened "${r.title}"`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoadingProject(false);
    }
  };

  const saveProject = async () => {
    if (!user) {
      toast.info("Log in to save code projects to your account.");
      nav("/login", { state: { from: "/code-lab" } });
      return;
    }
    const t = saveTitle.trim() || title.trim();
    if (!t) {
      toast.error("Give the sketch a title.");
      return;
    }
    setSaving(true);
    try {
      if (currentId) {
        await api(`/code-projects/${currentId}`, { method: "PUT", body: { title: t, board_type: board, source_code: code } });
        toast.success("Project updated");
      } else {
        const r = await api("/code-projects", { body: { title: t, board_type: board, source_code: code } });
        setCurrentId(r.id);
        toast.success("Project saved");
      }
      setTitle(t);
      setSaveOpen(false);
      refreshProjects();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (p: CodeProjectSummary) => {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try {
      await api(`/code-projects/${p.id}`, { method: "DELETE" });
      if (currentId === p.id) setCurrentId(null);
      toast.success("Project deleted");
      refreshProjects();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Code copied");
    } catch {
      toast.error("Could not copy. Select the code and copy it manually.");
    }
  };

  const downloadIno = () => {
    const name = (title || "sketch").trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "") || "sketch";
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.ino`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const format = () => {
    const formatted = formatSketch(code);
    setCode(formatted);
    setDocKey((k) => k + 1);
    toast.success("Code formatted (basic brace indentation)");
  };

  const explain = async (line?: number) => {
    if (!user) {
      toast.info("Log in to use the code explanation assistant.");
      nav("/login", { state: { from: "/code-lab" } });
      return;
    }
    let targetLine = line;
    if (!targetLine) {
      const ed = editorRef.current;
      const pos = ed?.getPosition?.();
      const model = ed?.getModel?.();
      if (pos && model) {
        const text = model.getLineContent(pos.lineNumber).trim();
        // If the cursor is not on a code line, explain the whole sketch.
        if (text) targetLine = pos.lineNumber;
      }
    }
    setExplaining(true);
    setExplainError("");
    setExplainOpen(true);
    try {
      const r = await api("/ai/explain-code", { body: { code, ...(targetLine ? { line: targetLine } : {}) } });
      setExplanation(r);
      if (targetLine) {
        setExplainLine(targetLine);
        setExplainedLineText(code.split("\n")[targetLine - 1]?.trim() || "");
      } else {
        setExplainLine(null);
        setExplainedLineText("");
      }
    } catch (e: any) {
      setExplainError(e.message || "Explanation failed");
      setExplanation(null);
    } finally {
      setExplaining(false);
    }
  };

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    editor.focus();
  };

  const connectSerial = async () => {
    const navSerial = (navigator as any).serial;
    if (!navSerial) {
      setSerialStatus("Web Serial is not available in this browser. Use Chrome or Edge on desktop, or upload with the Arduino IDE.");
      return;
    }
    try {
      const port = await navSerial.requestPort();
      await port.open({ baudRate: 9600 });
      const info = port.getInfo?.() || {};
      setSerialStatus(`Serial port opened with your permission (VID ${info.usbVendorId ?? "?"} / PID ${info.usbProductId ?? "?"}). Reading incoming text is possible, but flashing firmware needs an Arduino CLI bridge that is not configured in this build. Use the Arduino IDE or arduino-cli to upload ${((title || "sketch").replace(/[^a-z0-9]+/gi, "_") || "sketch")}.ino.`);
    } catch (e: any) {
      setSerialStatus(e?.name === "NotFoundError" ? "No port was selected." : `Could not open the serial port: ${e?.message || "unknown error"}`);
    }
  };

  const lineCount = code.split("\n").length;
  const modelPath = `file:///sketch-${currentId ?? "new"}-${docKey}.ino`;

  return (
    <div className="mx-auto max-w-[1500px] px-3 py-6 sm:px-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Arduino Code Lab</div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Write, explain and save Arduino sketches</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">A Monaco code editor with C/C++ syntax highlighting, auto-indent, templates, local project storage and a line-by-line explanation assistant.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={newSketch}>
            <FilePlus2 className="h-4 w-4" /> New sketch
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setLoadOpen(true)}>
            <FolderOpen className="h-4 w-4" /> My sketches
          </Button>
          <Button size="sm" onClick={() => { setSaveTitle(title); setSaveOpen(true); }}>
            <Save className="h-4 w-4" /> Save
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* EDITOR */}
        <div className="min-w-0">
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted">{modelPath.replace("file:///", "")}</span>
                {currentId ? <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">saved #{currentId}</Badge> : <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">unsaved</Badge>}
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <Button size="sm" variant="ghost" onClick={format} title="Basic brace-based indentation">
                  <Wand2 className="h-3.5 w-3.5" /> Format
                </Button>
                <Button size="sm" variant="ghost" onClick={copyCode}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button size="sm" variant="ghost" onClick={downloadIno}>
                  <Download className="h-3.5 w-3.5" /> .ino
                </Button>
                <Button size="sm" onClick={() => explain()} loading={explaining} disabled={explaining}>
                  {explaining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Explain line
                </Button>
              </div>
            </div>
            <div className="h-[58vh] min-h-[420px] bg-raised">
              <Editor
                height="100%"
                theme="vs"
                language="cpp"
                path={modelPath}
                value={code}
                onChange={(v) => setCode(v ?? "")}
                onMount={onMount}
                loading={<Spinner label="Loading editor…" />}
                options={{
                  fontSize: 13.5,
                  fontFamily: "JetBrains Mono, ui-monospace, Menlo, Consolas, monospace",
                  minimap: { enabled: false },
                  lineNumbers: "on",
                  autoIndent: "full",
                  tabSize: 2,
                  insertSpaces: true,
                  formatOnType: true,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 12, bottom: 12 },
                  wordWrap: "on",
                  bracketPairColorization: { enabled: true },
                  scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-[11px] text-muted">
              <span>
                {lineCount} lines · Arduino C/C++ · auto-indent on · error highlighting: Monaco marks syntax brackets only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" /> To see the cursor position, click in the editor, then press "Explain line".
              </span>
            </div>
          </Card>

          {/* EXPLANATION */}
          {explainOpen && (
            <Card className="mt-4 border-electric-400/30">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <Sparkles className="h-4 w-4 text-electric-400" /> Code explanation{" "}
                  {explanation?.mode && <Badge className={cn("border-line", explanation.mode === "llm" ? "bg-violet-500/10 text-violet-300" : "bg-raised text-muted")}>{explanation.mode === "llm" ? "LLM" : "offline knowledge base"}</Badge>}
                </h2>
                <Button size="sm" variant="ghost" onClick={() => setExplainOpen(false)}>
                  Close
                </Button>
              </div>
              {explaining ? (
                <Spinner label="Analysing your sketch…" />
              ) : explainError ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-700">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {explainError}
                </div>
              ) : explanation ? (
                <div className="space-y-4">
                  {explainLine && explainedLineText && (
                    <div className="rounded-xl border border-line bg-raised p-3">
                      <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Selected line {explainLine}</div>
                      <pre className="overflow-x-auto font-mono text-xs text-electric-300">{explainedLineText}</pre>
                    </div>
                  )}
                  {explanation.summary && <Markdown text={explanation.summary} />}
                  {explanation.lines?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-muted">Lines in this sketch</div>
                      {explanation.lines.map((l: any, i: number) => (
                        <div key={i} className="rounded-xl border border-line bg-raised/40 p-3">
                          <pre className="mb-1.5 overflow-x-auto font-mono text-xs text-electric-300">{l.line}</pre>
                          <div className="grid gap-1.5 text-sm sm:grid-cols-2">
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">What it does</span>
                              <p className="text-body/90">{l.what}</p>
                            </div>
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Why it is needed</span>
                              <p className="text-body/90">{l.why}</p>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700">If you change it</span>
                              <p className="text-body/90">{l.whatIf}</p>
                            </div>
                            {l.fn && <div className="text-xs text-muted sm:col-span-2">Arduino function: <span className="font-mono text-electric-300">{l.fn}</span></div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {explanation.notes?.length > 0 && (
                    <div>
                      <div className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">Things to watch</div>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-body/90">
                        {explanation.notes.map((n: string, i: number) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {explanation.libraries?.length > 0 && (
                    <div className="text-sm text-muted">
                      Libraries used: {explanation.libraries.map((l: string) => (
                        <span key={l} className="chip mr-1.5">{l}</span>
                      ))}
                    </div>
                  )}
                  {explanation.functions?.length > 0 && (
                    <div className="text-sm text-muted">
                      Functions spotted: {explanation.functions.map((f: string) => (
                        <span key={f} className="chip mr-1.5 font-mono">{f}</span>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </Card>
          )}
        </div>

        {/* SIDE PANEL */}
        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Code2 className="h-4 w-4 text-electric-400" /> Sketch settings
            </h2>
            <div className="space-y-3">
              <Field label="Sketch title">
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
              </Field>
              <Field label="Target board">
                <select className="input" value={board} onChange={(e) => setBoard(e.target.value)}>
                  {Object.entries(BOARD_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                  {!BOARD_LABEL[board] && <option value={board}>{board}</option>}
                </select>
              </Field>
              <Field label="Load a template" hint="Templates replace the editor content.">
                <select className="input" value={templateKey} onChange={(e) => applyTemplate(e.target.value)}>
                  <option value="">— choose a template —</option>
                  {TEMPLATES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </Field>
              {template && (
                <div className="rounded-xl border border-line bg-raised/40 p-3 text-xs text-muted">
                  <div className="font-semibold text-body">{initial.title === template.title ? template.title : template.title}</div>
                  <p className="mt-1">{template.description}</p>
                  {noteText && <p className="mt-1.5 text-amber-700">{noteText}</p>}
                </div>
              )}
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => applyTemplate(templateKey || "blink")}>
                  <BookOpen className="h-3.5 w-3.5" /> Load template
                </Button>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Cpu className="h-4 w-4 text-electric-400" /> Compile & upload
            </h2>
            <div className="space-y-2 text-xs text-muted">
              <p>
                <strong className="text-body">Editing:</strong> available here in the browser with Monaco.
              </p>
              <p>
                <strong className="text-body">Compilation & simulation of code:</strong> not available in this build. No Arduino CLI or cloud compile service is configured on the server, so this page does not pretend to compile. Download the .ino and compile it in the Arduino IDE.
              </p>
              <p>
                <strong className="text-body">Hardware upload:</strong> requires the Arduino IDE, arduino-cli, or a local bridge that is not part of this build. Only connect a board with your explicit permission.
              </p>
            </div>
            <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={connectSerial}>
              <Upload className="h-3.5 w-3.5" /> Connect serial port (Web Serial)
            </Button>
            {serialStatus && <p className="mt-2 rounded-xl border border-line bg-raised/50 p-2.5 text-[11px] text-muted">{serialStatus}</p>}
          </Card>

          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Lightbulb className="h-4 w-4 text-amber-400" /> Tips
            </h2>
            <ul className="space-y-1.5 text-xs text-muted">
              <li>• Click a code line, then press <strong className="text-body">Explain line</strong> for a description, the reason and what changes if you edit it.</li>
              <li>• Press <strong className="text-body">Format</strong> to fix indentation with braces.</li>
              <li>• Every sketch in a lesson is in the same Arduino C/C++ language.</li>
              <li>• Save sketches to your account to open them later on any device.</li>
            </ul>
          </Card>

          <div className="flex gap-2">
            <Button size="sm" variant="secondary" className="flex-1" onClick={copyCode}>
              <Copy className="h-3.5 w-3.5" /> Copy code
            </Button>
            <Button size="sm" variant="secondary" className="flex-1" onClick={downloadIno}>
              <Download className="h-3.5 w-3.5" /> Download .ino
            </Button>
          </div>
          <div className="rounded-xl border border-line bg-raised/30 px-3 py-2 text-[11px] text-muted">
            <strong className="text-body">Hardware note:</strong> simulation of code is not available. To see the LED results visually, use the{" "}
            <a href="/circuit-lab" className="link">
              Circuit Lab
            </a>{" "}
            simulator for supported LED and button circuits.
          </div>
        </aside>
      </div>

      {/* SAVE MODAL */}
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title={currentId ? "Update sketch" : "Save sketch"}>
        <div className="space-y-4">
          <Field label="Project title">
            <input className="input" value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} maxLength={80} autoFocus />
          </Field>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <span className="chip">{BOARD_LABEL[board] || board}</span>
            <span className="chip">{lineCount} lines</span>
            <span className="chip">{code.length} characters</span>
          </div>
          {!user && <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">You are not logged in. Log in to save code projects to your account.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveProject} loading={saving}>
              <Save className="h-4 w-4" /> {currentId ? "Update" : "Save"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* LOAD MODAL */}
      <Modal open={loadOpen} onClose={() => setLoadOpen(false)} title="My code projects" wide>
        {loadingProject ? (
          <Spinner label="Opening sketch…" />
        ) : !user ? (
          <div className="space-y-3 text-sm text-muted">
            <p>Log in to see your saved code projects.</p>
            <Button onClick={() => nav("/login", { state: { from: "/code-lab" } })}>Log in</Button>
          </div>
        ) : projects.length === 0 ? (
          <div className="space-y-2 text-sm text-muted">
            <p>No saved sketches yet. Write code and press Save to keep it here.</p>
            <p className="text-xs">Templates are always available in the side panel.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {projects.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-raised/40 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{p.title}</div>
                  <div className="text-xs text-muted">
                    {BOARD_LABEL[p.boardType] || p.boardType} · updated {new Date(p.updatedAt * 1000).toLocaleString()}
                  </div>
                </div>
                <Button size="sm" onClick={() => openProject(p.id)} loading={loadingProject}>
                  <FolderOpen className="h-3.5 w-3.5" /> Open
                </Button>
                <Button size="sm" variant="ghost" onClick={() => deleteProject(p)} aria-label="Delete project">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
