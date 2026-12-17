import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Cloud,
  FolderOpen,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Minus,
  Play,
  Plus,
  RotateCw,
  Save,
  Square,
  Trash2,
  Wand2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  COMPONENT_DEFS,
  DEF_BY_TYPE,
  WIRE_COLORS,
  pinKey,
  simulateCircuit,
  validateCircuit,
  type CircuitComponent,
  type CircuitData,
  type ComponentDef,
  type PinDef,
  type PinKind,
  type SimResult,
  type SimState,
  type Wire,
} from "@shared/circuit";
import { api, toast, useAuth } from "../lib/api";
import { Badge, Button, Card, Field, Modal, Spinner } from "../components/ui";
import { cn } from "../lib/utils";

// ---------- geometry helpers ----------
function rotPoint(px: number, py: number, w: number, h: number, rot: number) {
  const cx = w / 2;
  const cy = h / 2;
  const a = ((rot || 0) * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
}
function pinWorld(comp: CircuitComponent, def: ComponentDef, pin: PinDef) {
  const p = rotPoint(pin.x, pin.y, def.width, def.height, comp.rotation || 0);
  return { x: comp.x + p.x, y: comp.y + p.y };
}

const PIN_COLORS: Record<PinKind, string> = {
  power: "#ef4444",
  gnd: "#0f172a",
  digital: "#0ea5e9",
  pwm: "#0ea5e9",
  analog: "#f59e0b",
  i2c: "#a855f7",
  spi: "#ec4899",
  signal: "#14b8a6",
  passive: "#94a3b8",
};

const LED_COLORS: Record<string, string> = { red: "#ef4444", green: "#22c55e", yellow: "#eab308", blue: "#3b82f6", white: "#f8fafc" };

function emptyCircuit(): CircuitData {
  return {
    components: [
      { id: "uno1", type: "arduino-uno", x: 70, y: 70, rotation: 0 },
      { id: "bb1", type: "breadboard", x: 470, y: 80, rotation: 0 },
    ],
    wires: [],
  };
}

let uid = 1;
function newId(prefix: string) {
  uid += 1;
  return `${prefix}${Date.now().toString(36).slice(-4)}${uid}`;
}

// ---------- component drawings (local coordinates 0..w, 0..h) ----------
function CompBody({ def, comp, sim }: { def: ComponentDef; comp: CircuitComponent; sim: SimResult | null }) {
  const w = def.width;
  const h = def.height;
  const type = def.type;
  const prop = (k: string, fb = "") => comp.props?.[k] ?? def.props?.find((p) => p.key === k)?.default ?? fb;

  switch (type) {
    case "arduino-uno":
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={14} fill="#0e7490" stroke="#22d3ee" strokeOpacity={0.55} strokeWidth={2} />
          <rect x={26} y={44} width={46} height={30} rx={3} fill="#94a3b8" />
          <rect x={22} y={86} width={92} height={44} rx={4} fill="#cbd5e1" stroke="#64748b" />
          <text x={68} y={112} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#0f172a" fontWeight="bold">
            USB-B
          </text>
          <rect x={110} y={40} width={118} height={62} rx={5} fill="#0f172a" stroke="#334155" />
          {Array.from({ length: 14 }).map((_, i) => (
            <rect key={`t${i}`} x={114 + i * 8} y={33} width={3.5} height={8} fill="#cbd5e1" />
          ))}
          {Array.from({ length: 14 }).map((_, i) => (
            <rect key={`b${i}`} x={114 + i * 8} y={101} width={3.5} height={8} fill="#cbd5e1" />
          ))}
          <text x={169} y={68} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#38bdf8" fontWeight="bold">
            ATMEGA328P
          </text>
          <text x={169} y={82} textAnchor="middle" fontSize={7} fontFamily="monospace" fill="#94a3b8">
            16 MHz · 5 V logic
          </text>
          <rect x={144} y={126} width={40} height={16} rx={2} fill="#1e293b" stroke="#475569" />
          <text x={164} y={137} textAnchor="middle" fontSize={7} fontFamily="monospace" fill="#cbd5e1">
            16.000
          </text>
          <circle cx={268} cy={44} r={6} fill="#f87171" />
          <circle cx={252} cy={44} r={6} fill="#4ade80" />
          <text x={284} y={140} fontSize={11} fontFamily="monospace" fill="#a5f3fc" fontWeight="bold">
            UNO
          </text>
          <text x={22} y={160} fontSize={8} fontFamily="monospace" fill="#bae6fd">
            {comp.label || "Arduino UNO R3"}
          </text>
        </g>
      );
    case "esp32":
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={10} fill="#1e293b" stroke="#38bdf8" strokeOpacity={0.55} strokeWidth={2} />
          <rect x={58} y={26} width={104} height={132} rx={6} fill="#334155" stroke="#64748b" />
          <rect x={68} y={34} width={84} height={36} rx={3} fill="none" stroke="#94a3b8" />
          <path d="M74 44 H146 M74 52 H146 M74 60 H146" stroke="#94a3b8" strokeWidth={2} fill="none" />
          <text x={110} y={104} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#e2e8f0" fontWeight="bold">
            ESP32
          </text>
          <text x={110} y={118} textAnchor="middle" fontSize={7} fontFamily="monospace" fill="#94a3b8">
            WROOM-32
          </text>
          <text x={110} y={140} textAnchor="middle" fontSize={7} fontFamily="monospace" fill="#7dd3fc">
            Wi-Fi + BLE
          </text>
          <rect x={96} y={172} width={28} height={14} rx={2} fill="#94a3b8" />
          <text x={110} y={17} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#bae6fd">
            3.3 V logic
          </text>
        </g>
      );
    case "breadboard":
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={8} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={1.5} />
          <line x1={12} y1={16} x2={w - 12} y2={16} stroke="#ef4444" strokeWidth={1.5} />
          <line x1={12} y1={30} x2={w - 12} y2={30} stroke="#3b82f6" strokeWidth={1.5} />
          <line x1={12} y1={h - 16} x2={w - 12} y2={h - 16} stroke="#ef4444" strokeWidth={1.5} />
          <line x1={12} y1={h - 30} x2={w - 12} y2={h - 30} stroke="#3b82f6" strokeWidth={1.5} />
          <text x={14} y={13} fontSize={8} fill="#ef4444" fontFamily="monospace">
            +
          </text>
          <text x={14} y={27} fontSize={8} fill="#3b82f6" fontFamily="monospace">
            −
          </text>
          {Array.from({ length: 11 }).map((_, i) => (
            <g key={i}>
              {Array.from({ length: 5 }).map((_, j) => (
                <circle key={j} cx={34 + i * 29} cy={48 + j * 8} r={1.8} fill="#64748b" />
              ))}
              {Array.from({ length: 5 }).map((_, j) => (
                <circle key={`b${j}`} cx={34 + i * 29} cy={88 + j * 8} r={1.8} fill="#64748b" />
              ))}
            </g>
          ))}
          <rect x={14} y={78} width={w - 28} height={8} fill="#cbd5e1" />
        </g>
      );
    case "led": {
      const color = LED_COLORS[prop("color", "red")] || "#ef4444";
      const res = sim?.leds.find((l) => l.compId === comp.id);
      const on = !!res?.on;
      const bright = res?.brightness ?? 0;
      return (
        <g>
          <line x1={0} y1={25} x2={20} y2={25} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={44} y1={25} x2={64} y2={25} stroke="#94a3b8" strokeWidth={2.5} />
          {on && <circle cx={32} cy={25} r={26 + bright * 10} fill={color} opacity={0.18 + bright * 0.25} />}
          <circle cx={32} cy={25} r={14} fill={on ? color : "#1e293b"} stroke={color} strokeWidth={2} opacity={on ? 0.95 : 1} />
          <circle cx={27} cy={20} r={4} fill="#ffffff" opacity={on ? 0.55 : 0.15} />
          <line x1={44} y1={11} x2={44} y2={39} stroke="#0f172a" strokeWidth={2} />
        </g>
      );
    }
    case "resistor":
      return (
        <g>
          <line x1={0} y1={15} x2={22} y2={15} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={70} y1={15} x2={92} y2={15} stroke="#94a3b8" strokeWidth={2.5} />
          <rect x={22} y={4} width={48} height={22} rx={8} fill="#d6b98c" stroke="#8a6d3b" />
          <rect x={32} y={4} width={4} height={22} fill="#7c2d12" />
          <rect x={40} y={4} width={4} height={22} fill="#b91c1c" />
          <rect x={48} y={4} width={4} height={22} fill="#7c2d12" />
          <rect x={58} y={4} width={4} height={22} fill="#ca8a04" />
          <text x={46} y={-5} textAnchor="middle" fontSize={10} fontFamily="monospace" fill="#e2e8f0" fontWeight="bold" className="select-none">
            {prop("ohms", "220")} Ω
          </text>
        </g>
      );
    case "capacitor":
      return (
        <g>
          <line x1={0} y1={30} x2={24} y2={30} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={36} y1={30} x2={60} y2={30} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={24} y1={12} x2={24} y2={48} stroke="#cbd5e1" strokeWidth={3} />
          <line x1={36} y1={12} x2={36} y2={48} stroke="#cbd5e1" strokeWidth={3} />
          <text x={30} y={62} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#e2e8f0">
            C
          </text>
        </g>
      );
    case "diode":
      return (
        <g>
          <line x1={0} y1={20} x2={18} y2={20} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={52} y1={20} x2={70} y2={20} stroke="#94a3b8" strokeWidth={2.5} />
          <polygon points="18,6 18,34 50,20" fill="#1e293b" stroke="#cbd5e1" strokeWidth={2} />
          <line x1={52} y1={6} x2={52} y2={34} stroke="#cbd5e1" strokeWidth={3} />
        </g>
      );
    case "push-button": {
      const down = !!sim && false;
      return (
        <g>
          <line x1={0} y1={30} x2={20} y2={30} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={64} y1={30} x2={84} y2={30} stroke="#94a3b8" strokeWidth={2.5} />
          <rect x={20} y={16} width={44} height={28} rx={5} fill="#1e293b" stroke="#64748b" strokeWidth={1.5} />
          <circle cx={42} cy={30} r={9} fill={down ? "#38bdf8" : "#334155"} stroke="#94a3b8" strokeWidth={2} />
        </g>
      );
    }
    case "potentiometer":
      return (
        <g>
          <line x1={0} y1={32} x2={20} y2={32} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={76} y1={32} x2={96} y2={32} stroke="#94a3b8" strokeWidth={2.5} />
          <rect x={20} y={10} width={56} height={44} rx={6} fill="#1e293b" stroke="#64748b" strokeWidth={1.5} />
          <circle cx={48} cy={30} r={13} fill="#334155" stroke="#94a3b8" strokeWidth={2} />
          <line x1={48} y1={30} x2={48} y2={20} stroke="#38bdf8" strokeWidth={2} />
          <line x1={48} y1={42} x2={48} y2={64} stroke="#94a3b8" strokeWidth={2.5} />
        </g>
      );
    case "buzzer": {
      const on = !!sim?.buzzers.find((b) => b.compId === comp.id)?.on;
      return (
        <g>
          <line x1={32} y1={0} x2={32} y2={12} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={32} y1={52} x2={32} y2={64} stroke="#94a3b8" strokeWidth={2.5} />
          <circle cx={32} cy={32} r={20} fill={on ? "#1e3a5f" : "#0f172a"} stroke={on ? "#38bdf8" : "#64748b"} strokeWidth={2} />
          <circle cx={32} cy={32} r={4} fill="#475569" />
          {on && (
            <g stroke="#38bdf8" strokeWidth={1.5} fill="none" opacity={0.8}>
              <path d="M56 20 Q62 32 56 44" />
              <path d="M62 14 Q72 32 62 50" />
            </g>
          )}
        </g>
      );
    }
    case "ldr":
      return (
        <g>
          <line x1={0} y1={25} x2={20} y2={25} stroke="#94a3b8" strokeWidth={2.5} />
          <line x1={44} y1={25} x2={64} y2={25} stroke="#94a3b8" strokeWidth={2.5} />
          <circle cx={32} cy={25} r={13} fill="#d6b98c" stroke="#8a6d3b" strokeWidth={1.5} />
          <path d="M32 12 V38 M24 22 l4 -6 M28 20 l4 -6 M32 20 l4 -6" stroke="#7c2d12" strokeWidth={1.5} fill="none" />
        </g>
      );
    case "dht11":
      return (
        <g>
          <rect x={10} y={18} width={90} height={84} rx={6} fill="#38bdf8" stroke="#0284c7" strokeWidth={1.5} />
          {Array.from({ length: 5 }).map((_, i) => (
            <rect key={i} x={20 + i * 15} y={28} width={9} height={44} rx={2} fill="#0c4a6e" opacity={0.65} />
          ))}
          <text x={55} y={90} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#e0f2fe" fontWeight="bold">
            DHT11
          </text>
        </g>
      );
    case "ultrasonic":
      return (
        <g>
          <rect x={14} y={10} width={92} height={60} rx={5} fill="#1d4ed8" stroke="#93c5fd" strokeWidth={1.5} />
          <circle cx={40} cy={40} r={19} fill="#0f172a" stroke="#cbd5e1" strokeWidth={2} />
          <circle cx={80} cy={40} r={19} fill="#0f172a" stroke="#cbd5e1" strokeWidth={2} />
          <circle cx={40} cy={40} r={11} fill="none" stroke="#64748b" />
          <circle cx={80} cy={40} r={11} fill="none" stroke="#64748b" />
          <text x={60} y={78} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#e0f2fe">
            HC-SR04
          </text>
        </g>
      );
    case "pir":
      return (
        <g>
          <rect x={8} y={10} width={74} height={84} rx={8} fill="#16a34a" stroke="#86efac" strokeWidth={1.5} />
          <circle cx={45} cy={52} r={28} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={2} />
          <path d="M28 38 H62 M24 52 H66 M28 66 H62" stroke="#cbd5e1" strokeWidth={2} />
          <text x={45} y={90} textAnchor="middle" fontSize={7} fontFamily="monospace" fill="#052e16">
            HC-SR501
          </text>
        </g>
      );
    case "servo":
      return (
        <g>
          <rect x={16} y={16} width={68} height={52} rx={5} fill="#1e40af" stroke="#93c5fd" strokeWidth={1.5} />
          <rect x={6} y={28} width={12} height={28} fill="#1e3a8a" stroke="#93c5fd" />
          <circle cx={72} cy={34} r={13} fill="#0f172a" stroke="#cbd5e1" strokeWidth={2} />
          <rect x={68} y={14} width={36} height={7} rx={3} fill="#e2e8f0" />
          <text x={50} y={62} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#dbeafe">
            SERVO
          </text>
        </g>
      );
    case "lcd":
      return (
        <g>
          <rect x={4} y={4} width={w - 8} height={68} rx={6} fill="#166534" stroke="#22c55e" strokeWidth={1.5} />
          <rect x={14} y={14} width={w - 28} height={46} rx={3} fill="#052e16" stroke="#14532d" />
          <text x={26} y={36} fontSize={14} fontFamily="monospace" fill="#bbf7d0">
            Hello, World!
          </text>
          <text x={26} y={54} fontSize={12} fontFamily="monospace" fill="#86efac">
            Temp: 25.0 C
          </text>
        </g>
      );
    case "oled":
      return (
        <g>
          <rect x={4} y={4} width={w - 8} height={78} rx={6} fill="#1e40af" stroke="#93c5fd" strokeWidth={1.5} />
          <rect x={16} y={16} width={w - 32} height={52} rx={3} fill="#020617" stroke="#334155" />
          <text x={26} y={34} fontSize={11} fontFamily="monospace" fill="#38bdf8">
            Arduino Academy
          </text>
          <text x={26} y={50} fontSize={10} fontFamily="monospace" fill="#a5f3fc">
            Dist: 42 cm
          </text>
          <text x={26} y={62} fontSize={8} fontFamily="monospace" fill="#64748b">
            SSD1306 128x64
          </text>
        </g>
      );
    case "relay":
      return (
        <g>
          <rect x={4} y={4} width={w - 8} height={h - 8} rx={6} fill="#1d4ed8" stroke="#93c5fd" strokeWidth={1.5} />
          <text x={w / 2} y={34} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#e0f2fe" fontWeight="bold">
            5V RELAY
          </text>
          <text x={w / 2} y={52} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#bfdbfe">
            10 A · COM NO NC
          </text>
          <circle cx={w / 2} cy={22} r={4} fill="#ef4444" />
        </g>
      );
    default:
      return <rect x={0} y={0} width={w} height={h} rx={8} fill="#1e293b" stroke="#64748b" />;
  }
}

// ---------- main page ----------
interface SavedCircuit {
  id: number;
  title: string;
  componentCount: number;
  wireCount: number;
  updatedAt: number;
}

export default function CircuitLabPage() {
  const [params, setParams] = useSearchParams();
  const user = useAuth((s) => s.user);
  const userReady = useAuth((s) => s.ready);
  const nav = useNavigate();

  const [circuit, setCircuit] = useState<CircuitData>(() => emptyCircuit());
  const [selectedComp, setSelectedComp] = useState<string | null>(null);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [pendingPin, setPendingPin] = useState<{ comp: string; pin: string } | null>(null);
  const [wireColor, setWireColor] = useState(WIRE_COLORS[0]);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [panning, setPanning] = useState<{ sx: number; sy: number; vx: number; vy: number } | null>(null);
  const [mouseWorld, setMouseWorld] = useState<{ x: number; y: number } | null>(null);

  // simulation
  const [simOn, setSimOn] = useState(false);
  const [pinStates, setPinStates] = useState<SimState["pinStates"]>({});
  const [pressed, setPressed] = useState<Record<string, boolean>>({});

  // persistence
  const [saved, setSaved] = useState<SavedCircuit[]>([]);
  const [loadOpen, setLoadOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingCircuit, setLoadingCircuit] = useState(false);
  const [currentCircuitId, setCurrentCircuitId] = useState<number | null>(null);

  // challenge integration
  const challengeSlug = params.get("challenge");
  const [challenge, setChallenge] = useState<any>(null);
  const [challengeResult, setChallengeResult] = useState<any>(null);
  const [submittingChallenge, setSubmittingChallenge] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const issues = useMemo(() => validateCircuit(circuit), [circuit]);
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  const simResult = useMemo(() => (simOn ? simulateCircuit(circuit, { pinStates, pressed }) : null), [simOn, circuit, pinStates, pressed]);

  const compById = useMemo(() => new Map(circuit.components.map((c) => [c.id, c])), [circuit.components]);

  // ---------- saved circuits ----------
  const refreshSaved = useCallback(() => {
    if (!user) return setSaved([]);
    api("/circuits/mine")
      .then((r) => setSaved(r.items))
      .catch(() => setSaved([]));
  }, [user?.id]);
  useEffect(refreshSaved, [user?.id, refreshSaved]);

  const loadCircuitById = useCallback(
    async (id: number) => {
      if (!user) {
        toast.info("Log in to load your saved circuits.");
        return;
      }
      setLoadingCircuit(true);
      try {
        const r = await api(`/circuits/${id}`);
        setCircuit(r.circuit_data && Array.isArray(r.circuit_data.components) ? r.circuit_data : emptyCircuit());
        setCurrentCircuitId(r.id);
        setSaveTitle(r.title);
        setSelectedComp(null);
        setSelectedWire(null);
        setPendingPin(null);
        setLoadOpen(false);
        setSimOn(false);
        setPinStates({});
        setPressed({});
        toast.success(`Loaded "${r.title}"`);
      } catch (e: any) {
        toast.error(e.message);
      } finally {
        setLoadingCircuit(false);
      }
    },
    [user?.id],
  );

  // auto-load from ?load=<id>
  const loadParam = params.get("load");
  useEffect(() => {
    if (userReady && user && loadParam) {
      loadCircuitById(Number(loadParam));
      params.delete("load");
      setParams(params, { replace: true });
    }
  }, [userReady, user?.id, loadParam]);

  // challenge
  useEffect(() => {
    if (!challengeSlug) {
      setChallenge(null);
      return;
    }
    api(`/challenges/${challengeSlug}`)
      .then((r) => setChallenge(r.challenge))
      .catch(() => setChallenge(null));
  }, [challengeSlug]);

  // Esc cancels a pending wire and clears the selection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingPin(null);
        setSelectedWire(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---------- coordinate conversion ----------
  const toWorld = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    // svg uses viewBox 0 0 1000 640 with preserveAspectRatio="xMidYMid meet"
    const scaleFit = Math.min(rect.width / 1000, rect.height / 640);
    const offX = (rect.width - 1000 * scaleFit) / 2;
    const offY = (rect.height - 640 * scaleFit) / 2;
    const vx = (clientX - rect.left - offX) / scaleFit;
    const vy = (clientY - rect.top - offY) / scaleFit;
    return { x: (vx - view.x) / view.scale, y: (vy - view.y) / view.scale };
  }, [view]);

  // wheel zoom (non-passive listener so we can prevent page scroll)
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const scaleFit = Math.min(rect.width / 1000, rect.height / 640);
      const offX = (rect.width - 1000 * scaleFit) / 2;
      const offY = (rect.height - 640 * scaleFit) / 2;
      const mx = (e.clientX - rect.left - offX) / scaleFit;
      const my = (e.clientY - rect.top - offY) / scaleFit;
      setView((v) => {
        const next = Math.min(2.2, Math.max(0.5, v.scale * (e.deltaY < 0 ? 1.1 : 0.9)));
        const wx = (mx - v.x) / v.scale;
        const wy = (my - v.y) / v.scale;
        return { scale: next, x: mx - wx * next, y: my - wy * next };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ---------- mutations ----------
  const addComponent = (type: string, x: number, y: number) => {
    const def = DEF_BY_TYPE[type];
    if (!def) return;
    const comp: CircuitComponent = { id: newId(type.split("-")[0].slice(0, 3)), type, x: Math.round(x - def.width / 2), y: Math.round(y - def.height / 2), rotation: 0 };
    if (def.props) comp.props = Object.fromEntries(def.props.map((p) => [p.key, p.default]));
    setCircuit((c) => ({ ...c, components: [...c.components, comp] }));
    setSelectedComp(comp.id);
    setSelectedWire(null);
  };

  const removeComp = (id: string) => {
    setCircuit((c) => ({
      components: c.components.filter((x) => x.id !== id),
      wires: c.wires.filter((w) => w.from.comp !== id && w.to.comp !== id),
    }));
    setSelectedComp(null);
    setPendingPin(null);
  };

  const rotateComp = (id: string) => {
    setCircuit((c) => ({ ...c, components: c.components.map((x) => (x.id === id ? { ...x, rotation: ((x.rotation || 0) + 90) % 360 } : x)) }));
  };

  const removeWire = (id: string) => {
    setCircuit((c) => ({ ...c, wires: c.wires.filter((w) => w.id !== id) }));
    setSelectedWire(null);
  };

  const updateProp = (id: string, key: string, value: string) => {
    setCircuit((c) => ({ ...c, components: c.components.map((x) => (x.id === id ? { ...x, props: { ...(x.props || {}), [key]: value } } : x)) }));
  };

  const handlePinClick = (comp: string, pin: string) => {
    if (selectedWire) setSelectedWire(null);
    if (!pendingPin) {
      setPendingPin({ comp, pin });
      return;
    }
    if (pendingPin.comp === comp && pendingPin.pin === pin) {
      setPendingPin(null);
      return;
    }
    if (pendingPin.comp === comp) {
      toast.error("Connect two different components (or two pins). A wire cannot join two pins on the same part.");
      return;
    }
    const exists = circuit.wires.some(
      (w) =>
        (w.from.comp === pendingPin.comp && w.from.pin === pendingPin.pin && w.to.comp === comp && w.to.pin === pin) ||
        (w.to.comp === pendingPin.comp && w.to.pin === pendingPin.pin && w.from.comp === comp && w.from.pin === pin),
    );
    if (exists) {
      toast.info("These pins are already connected.");
      setPendingPin(null);
      return;
    }
    const wire: Wire = { id: newId("w"), from: pendingPin, to: { comp, pin }, color: wireColor };
    setCircuit((c) => ({ ...c, wires: [...c.wires, wire] }));
    setPendingPin(null);
  };

  const resetWorkspace = () => {
    setCircuit(emptyCircuit());
    setSelectedComp(null);
    setSelectedWire(null);
    setPendingPin(null);
    setCurrentCircuitId(null);
    setSaveTitle("");
    setSimOn(false);
    setPinStates({});
    setPressed({});
    setView({ x: 0, y: 0, scale: 1 });
  };

  const clearAll = () => {
    setCircuit({ components: [], wires: [] });
    setSelectedComp(null);
    setSelectedWire(null);
    setPendingPin(null);
  };

  const saveCircuit = async () => {
    if (!user) {
      toast.info("Log in to save circuits to your account.");
      nav("/login", { state: { from: "/circuit-lab" } });
      return;
    }
    const title = saveTitle.trim();
    if (!title) {
      toast.error("Give the circuit a title first.");
      return;
    }
    if (circuit.components.length === 0) {
      toast.error("Add at least one component before saving.");
      return;
    }
    setSaving(true);
    try {
      if (currentCircuitId) {
        const r = await api(`/circuits/${currentCircuitId}`, { method: "PUT", body: { title, circuit_data: circuit } });
        toast.success(r.valid ? "Circuit updated. No errors found." : `Circuit updated with ${r.issues.filter((i: any) => i.level === "error").length} error(s). Check the issues panel.`);
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      } else {
        const r = await api("/circuits", { body: { title, circuit_data: circuit } });
        setCurrentCircuitId(r.id);
        toast.success(r.valid ? "Circuit saved. No errors found." : `Circuit saved with ${r.issues.filter((i: any) => i.level === "error").length} error(s). Check the issues panel.`);
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      }
      setSaveOpen(false);
      refreshSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const submitChallenge = async () => {
    if (!challengeSlug) return;
    if (!user) {
      toast.info("Log in to submit a challenge.");
      nav("/login", { state: { from: `/circuit-lab?challenge=${challengeSlug}` } });
      return;
    }
    setSubmittingChallenge(true);
    try {
      const r = await api(`/challenges/${challengeSlug}/submit`, { body: { circuit_data: circuit } });
      setChallengeResult(r);
      if (r.passed) {
        toast.success(r.xpAwarded > 0 ? `Challenge passed! +${r.xpAwarded} XP` : "Challenge passed!");
        for (const a of r.newAchievements || []) toast.info(`Badge earned: ${a.name}`);
      } else {
        toast.error("Not passed yet. Read the checks and fix the circuit.");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmittingChallenge(false);
    }
  };

  // ---------- pointer handlers on the SVG ----------
  const onBgPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setSelectedComp(null);
    setSelectedWire(null);
    setPanning({ sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const w = toWorld(e.clientX, e.clientY);
    setMouseWorld(w);
    if (dragging) {
      const x = Math.round(w.x - dragging.dx);
      const y = Math.round(w.y - dragging.dy);
      setCircuit((c) => ({ ...c, components: c.components.map((k) => (k.id === dragging.id ? { ...k, x, y } : k)) }));
    } else if (panning) {
      setView((v) => ({ ...v, x: panning.vx + (e.clientX - panning.sx), y: panning.vy + (e.clientY - panning.sy) }));
    }
  };
  const onPointerUp = () => {
    setDragging(null);
    setPanning(null);
  };

  const onCompPointerDown = (e: React.PointerEvent, comp: CircuitComponent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSelectedComp(comp.id);
    setSelectedWire(null);
    const w = toWorld(e.clientX, e.clientY);
    setDragging({ id: comp.id, dx: w.x - comp.x, dy: w.y - comp.y });
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  // palette drop
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData("application/x-aa-comp") || e.dataTransfer.getData("text/plain");
    if (!type || !DEF_BY_TYPE[type]) return;
    const w = toWorld(e.clientX, e.clientY);
    addComponent(type, w.x, w.y);
  };

  const zoomBy = (f: number) => setView((v) => ({ ...v, scale: Math.min(2.2, Math.max(0.5, v.scale * f)) }));
  const fitView = () => setView({ x: 0, y: 0, scale: 1 });

  const selComp = selectedComp ? compById.get(selectedComp) : null;
  const selDef = selComp ? DEF_BY_TYPE[selComp.type] : null;
  const selWire = selectedWire ? circuit.wires.find((w) => w.id === selectedWire) : null;

  // pin connection summary for the selected component
  const connections = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!selComp) return map;
    for (const w of circuit.wires) {
      const add = (a: { comp: string; pin: string }, b: { comp: string; pin: string }) => {
        if (a.comp !== selComp.id) return;
        const bc = compById.get(b.comp);
        const bd = bc ? DEF_BY_TYPE[bc.type] : null;
        const bl = bd?.pins.find((p) => p.id === b.pin)?.label || b.pin;
        const key = a.pin;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(`${bd?.name || b.comp} · ${bl}`);
      };
      add(w.from, w.to);
      add(w.to, w.from);
    }
    return map;
  }, [circuit.wires, selComp, compById]);

  const pendingLabel = useMemo(() => {
    if (!pendingPin) return null;
    const c = compById.get(pendingPin.comp);
    const d = c ? DEF_BY_TYPE[c.type] : null;
    return `${d?.name || pendingPin.comp} · ${d?.pins.find((p) => p.id === pendingPin.pin)?.label || pendingPin.pin}`;
  }, [pendingPin, compById]);

  const pendingWorld = pendingPin && compById.get(pendingPin.comp) && DEF_BY_TYPE[compById.get(pendingPin.comp)!.type] ? (() => {
    const c = compById.get(pendingPin.comp)!;
    const d = DEF_BY_TYPE[c.type];
    const p = d.pins.find((x) => x.id === pendingPin.pin)!;
    return pinWorld(c, d, p);
  })() : null;

  const boards = circuit.components.filter((c) => c.type === "arduino-uno" || c.type === "esp32");
  const buttons = circuit.components.filter((c) => c.type === "push-button");

  return (
    <div className="mx-auto max-w-[1500px] px-3 py-6 sm:px-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-electric-400">Interactive laboratory</div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Circuit Lab</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Drag parts from the palette, click a pin and then another pin to add a wire. Validation runs live.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setLoadOpen(true)}>
            <FolderOpen className="h-4 w-4" /> My circuits
          </Button>
          <Button variant="secondary" size="sm" onClick={() => { setSaveTitle(saveTitle || "My circuit"); setSaveOpen(true); }}>
            <Save className="h-4 w-4" /> Save
          </Button>
          <Button variant="outline" size="sm" onClick={resetWorkspace}>
            Reset
          </Button>
        </div>
      </div>

      {/* CHALLENGE BANNER */}
      {challenge && (
        <Card className="mb-4 border-violet-400/40 bg-violet-500/10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge className="border-violet-400/40 bg-violet-500/15 text-violet-200">Circuit challenge</Badge>
                <span className="text-sm font-bold">{challenge.title}</span>
                <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">+{challenge.xp} XP</Badge>
              </div>
              <p className="text-sm text-muted">{challenge.data?.task}</p>
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {(challenge.data?.checks || []).map((c: any, i: number) => (
                  <li key={i}>• {c.label}</li>
                ))}

              </ul>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <Button onClick={submitChallenge} loading={submittingChallenge}>
                <CheckCircle2 className="h-4 w-4" /> Submit circuit
              </Button>
              <Link to="/challenges" className="text-center text-xs text-muted hover:text-body">
                Back to challenge arena
              </Link>
            </div>
          </div>
          {challengeResult && (
            <div className="mt-4 space-y-1.5 border-t border-violet-400/20 pt-3">
              <div className={cn("text-sm font-bold", challengeResult.passed ? "text-emerald-700" : "text-rose-700")}>{challengeResult.passed ? "Passed! ✓" : "Not passed yet"}</div>
              {challengeResult.feedback.map((f: any, i: number) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  {f.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
                  <span>
                    {f.label}
                    {!f.ok && f.hint && <span className="block text-xs text-muted">Hint: {f.hint}</span>}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)_320px]">
        {/* PALETTE */}
        <aside className="order-2 xl:order-1">
          <div className="xl:sticky xl:top-20">
            <Card className="p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                <Layers className="h-3.5 w-3.5" /> Component palette
              </div>
              <p className="mb-2 text-[11px] text-muted">Drag a part onto the canvas, or click it to place it in the centre.</p>
              <div className="grid max-h-[260px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 xl:max-h-[560px] xl:grid-cols-1">
                {COMPONENT_DEFS.map((d) => (
                  <button
                    key={d.type}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/x-aa-comp", d.type);
                      e.dataTransfer.setData("text/plain", d.type);
                      e.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => {
                      const rect = wrapRef.current?.getBoundingClientRect();
                      const cx = rect ? (rect.width / 2 - view.x) / view.scale : 400;
                      const cy = rect ? (rect.height / 2 - view.y) / view.scale : 250;
                      addComponent(d.type, cx + Math.random() * 40 - 20, cy + Math.random() * 30 - 15);
                    }}
                    className="group flex items-center gap-2 rounded-xl border border-line bg-raised/40 px-2.5 py-2 text-left transition hover:border-electric-400/60 hover:bg-raised"
                    title={`${d.description}\nSimulation: ${d.simulate}`}
                  >
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        d.simulate === "supported" ? "bg-emerald-400" : d.simulate === "partial" ? "bg-amber-400" : "bg-slate-500",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{d.name}</span>
                      <span className="block truncate text-[10px] text-muted">{d.category}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-1 text-[10px] text-muted">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" /> Simulation supported
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Partially simulated (buzzer on/off)
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-500" /> Validation only (not simulated)
                </div>
              </div>
            </Card>
          </div>
        </aside>

        {/* CANVAS */}
        <div className="order-1 min-w-0 xl:order-2">
          {/* toolbar */}
          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-panel/80 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Wire</span>
              {WIRE_COLORS.map((c) => (
                <button key={c} onClick={() => setWireColor(c)} className={cn("h-5 w-5 rounded-full border-2", wireColor === c ? "border-electric-400 ring-2 ring-electric-400/40" : "border-white/30")} style={{ background: c }} aria-label={`Wire colour ${c}`} />
              ))}
            </div>
            <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
            <button onClick={() => zoomBy(0.9)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-body" title="Zoom out">
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-10 text-center text-xs text-muted">{Math.round(view.scale * 100)}%</span>
            <button onClick={() => zoomBy(1.1)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-body" title="Zoom in">
              <Plus className="h-4 w-4" />
            </button>
            <button onClick={fitView} className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-muted hover:bg-raised hover:text-body" title="Reset view">
              <Maximize2 className="h-3.5 w-3.5" /> Fit
            </button>
            <div className="ml-auto flex items-center gap-2">
              <span className={cn("hidden items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold sm:flex", errors.length === 0 ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-700")}>
                {errors.length === 0 ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {errors.length === 0 ? "No errors" : `${errors.length} error${errors.length === 1 ? "" : "s"}`}
                {warnings.length > 0 && ` · ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`}
              </span>

            </div>
          </div>

          <div ref={wrapRef} className="relative overflow-hidden rounded-2xl border border-line bg-ink-950" style={{ height: "min(68vh, 640px)", minHeight: 420 }}>
            <svg
              ref={svgRef}
              viewBox="0 0 1000 640"
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full touch-none select-none"
              style={{ cursor: panning ? "grabbing" : dragging ? "grabbing" : "default" }}
              onPointerDown={onBgPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
            >
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M20 0 H0 V20" fill="none" stroke="#1e293b" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="1000" height="640" fill="#070b16" />
              <rect x="0" y="0" width="1000" height="640" fill="url(#grid)" />
              <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
                {/* WIRES */}
                {circuit.wires.map((w) => {
                  const a = compById.get(w.from.comp);
                  const b = compById.get(w.to.comp);
                  if (!a || !b) return null;
                  const da = DEF_BY_TYPE[a.type];
                  const db = DEF_BY_TYPE[b.type];
                  if (!da || !db) return null;
                  const pa = da.pins.find((p) => p.id === w.from.pin);
                  const pb = db.pins.find((p) => p.id === w.to.pin);
                  if (!pa || !pb) return null;
                  const A = pinWorld(a, da, pa);
                  const B = pinWorld(b, db, pb);
                  const horizontal = Math.abs(A.x - B.x) > Math.abs(A.y - B.y);
                  const mid = horizontal ? `M ${A.x} ${A.y} C ${(A.x + B.x) / 2} ${A.y}, ${(A.x + B.x) / 2} ${B.y}, ${B.x} ${B.y}` : `M ${A.x} ${A.y} C ${A.x} ${(A.y + B.y) / 2}, ${B.x} ${(A.y + B.y) / 2}, ${B.x} ${B.y}`;
                  const light = w.color === "#0f172a" || w.color === "#1e293b";
                  return (
                    <g key={w.id}>
                      <path d={mid} fill="none" stroke="transparent" strokeWidth={14} className="cursor-pointer" onPointerDown={(e) => { e.stopPropagation(); setSelectedWire(w.id); setSelectedComp(null); }} />
                      <path d={mid} fill="none" stroke={selectedWire === w.id ? "#38bdf8" : light ? "#64748b" : w.color} strokeWidth={selectedWire === w.id ? 4.5 : 3} strokeLinecap="round" pointerEvents="none" />
                      {selectedWire === w.id && <path d={mid} fill="none" stroke="#38bdf8" strokeWidth={8} opacity={0.25} pointerEvents="none" />}
                    </g>
                  );
                })}

                {/* pending wire */}
                {pendingPin && pendingWorld && (
                  <>
                    <line x1={pendingWorld.x} y1={pendingWorld.y} x2={mouseWorld?.x ?? pendingWorld.x} y2={mouseWorld?.y ?? pendingWorld.y} stroke={wireColor === "#0f172a" ? "#94a3b8" : wireColor} strokeWidth={2.5} strokeDasharray="6 5" pointerEvents="none" />
                    <circle cx={pendingWorld.x} cy={pendingWorld.y} r={9} fill="none" stroke="#38bdf8" strokeWidth={2.5} pointerEvents="none">
                      <animate attributeName="r" values="7;12;7" dur="1.1s" repeatCount="indefinite" />
                    </circle>
                  </>
                )}

                {/* COMPONENTS */}
                {circuit.components.map((comp) => {
                  const def = DEF_BY_TYPE[comp.type];
                  if (!def) return null;
                  const isSel = selectedComp === comp.id;
                  return (
                    <g key={comp.id} transform={`translate(${comp.x} ${comp.y}) rotate(${comp.rotation || 0} ${def.width / 2} ${def.height / 2})`}>
                      <g onPointerDown={(e) => onCompPointerDown(e, comp)} style={{ cursor: "move" }} className="[&_text]:select-none">
                        {isSel && <rect x={-6} y={-6} width={def.width + 12} height={def.height + 12} rx={12} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="7 5" />}
                        <CompBody def={def} comp={comp} sim={simResult} />
                      </g>
                      {def.pins.map((pin) => {
                        const isPending = pendingPin?.comp === comp.id && pendingPin?.pin === pin.id;
                        const connected = circuit.wires.some((w) => (w.from.comp === comp.id && w.from.pin === pin.id) || (w.to.comp === comp.id && w.to.pin === pin.id));
                        const pc = PIN_COLORS[pin.kind] || "#94a3b8";
                        return (
                          <g key={pin.id} className="cursor-crosshair" onPointerDown={(e) => { e.stopPropagation(); handlePinClick(comp.id, pin.id); }}>
                            <circle cx={pin.x} cy={pin.y} r={11} fill="transparent" />
                            {isPending && <circle cx={pin.x} cy={pin.y} r={9} fill="#38bdf8" opacity={0.3} />}
                            <circle cx={pin.x} cy={pin.y} r={isPending ? 5.5 : 4.2} fill={connected ? pc : "#0b1120"} stroke={isPending ? "#7dd3fc" : pc} strokeWidth={2} />
                            {(comp.type === "arduino-uno" ? pin.kind !== "gnd" || pin.id === "GND" : def.pins.length <= 12) && (
                              <text x={pin.x} y={pin.y + (pin.y === 0 || pin.y === def.height ? (pin.y === 0 ? -9 : 15) : 3)} textAnchor="middle" fontSize={comp.type === "arduino-uno" ? 6.5 : 7.5} fontFamily="monospace" fill={comp.type === "breadboard" ? "#0f172a" : "#cbd5e1"} pointerEvents="none">
                                {pin.label}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </g>
            </svg>

            {circuit.components.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center text-slate-400">
                <Wand2 className="mb-2 h-8 w-8 text-electric-400" />
                <div className="text-sm font-semibold text-slate-200">Your workspace is empty</div>
                <div className="mt-1 max-w-xs text-xs">Drag a component from the palette here, or click Reset to restore the starter workspace.</div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1.5">
              {pendingPin && <span className="rounded-lg bg-electric-500/20 px-2 py-1 text-[11px] text-electric-200">Now click the second pin to finish the wire ({pendingLabel}). Esc cancels.</span>}
              {!pendingPin && <span className="rounded-lg bg-black/50 px-2 py-1 text-[11px] text-slate-400">Click a pin to start a wire · drag background to pan · scroll to zoom</span>}
            </div>

          </div>

          {/* Simulation removed: validation-only Circuit Lab */}
        </div>

        {/* INSPECTOR */}
        <aside className="order-3">
          <div className="space-y-3 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
            {/* Selection */}
            {selComp && selDef ? (
              <Card className="p-4">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold">{selDef.name}</h2>
                  <Badge className={cn("border-line", selDef.simulate === "supported" ? "bg-emerald-500/10 text-emerald-700" : selDef.simulate === "partial" ? "bg-amber-500/10 text-amber-700" : "bg-raised text-muted")}>
                    {selDef.simulate === "supported" ? "simulated" : selDef.simulate === "partial" ? "partial" : "validation only"}
                  </Badge>
                </div>
                <p className="mb-2 text-xs text-muted">{selDef.description}</p>
                <div className="mb-3 rounded-lg border border-line bg-raised/50 p-2 text-[11px] text-muted">{selDef.voltageNote}</div>

                {selDef.props && selDef.props.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {selDef.props.map((p) => (
                      <label key={p.key} className="block">
                        <span className="label">{p.label}</span>
                        <select className="input py-1.5 text-xs" value={selComp.props?.[p.key] ?? p.default} onChange={(e) => updateProp(selComp.id, p.key, e.target.value)}>
                          {p.options.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                )}

                <div className="mb-3 flex gap-2">
                  <Button size="sm" variant="secondary" className="flex-1" onClick={() => rotateComp(selComp.id)}>
                    <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                  </Button>
                  <Button size="sm" variant="danger" className="flex-1" onClick={() => removeComp(selComp.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>

                <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">Pin information</div>
                <ul className="space-y-1.5">
                  {selDef.pins.map((p) => {
                    const conn = connections.get(p.id) || [];
                    const isPending = pendingPin?.comp === selComp.id && pendingPin?.pin === p.id;
                    return (
                      <li key={p.id} className={cn("rounded-lg border px-2.5 py-1.5 text-xs", isPending ? "border-electric-400 bg-electric-500/10" : "border-line bg-raised/40")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold" style={{ color: PIN_COLORS[p.kind] === "#0f172a" ? "#94a3b8" : PIN_COLORS[p.kind] }}>
                            {p.label}
                          </span>
                          <span className="text-[10px] uppercase tracking-wide text-muted">{p.kind}{p.required ? " · required" : ""}</span>
                        </div>
                        {p.desc && <div className="mt-0.5 text-muted">{p.desc}</div>}
                        <div className="mt-1 text-[11px] text-muted">
                          {conn.length > 0 ? (
                            <span className="text-emerald-700">Connected to: {conn.join(", ")}</span>
                          ) : (
                            <span>Not connected — click the pin, then click a pin on another part.</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ) : selWire ? (
              <Card className="p-4">
                <h2 className="mb-2 text-base font-bold">Wire</h2>
                <div className="mb-3 text-xs text-muted">
                  {(() => {
                    const a = compById.get(selWire.from.comp);
                    const b = compById.get(selWire.to.comp);
                    const da = a ? DEF_BY_TYPE[a.type] : null;
                    const db = b ? DEF_BY_TYPE[b.type] : null;
                    const la = da?.pins.find((p) => p.id === selWire.from.pin)?.label || selWire.from.pin;
                    const lb = db?.pins.find((p) => p.id === selWire.to.pin)?.label || selWire.to.pin;
                    return `${da?.name || selWire.from.comp} · ${la}  →  ${db?.name || selWire.to.comp} · ${lb}`;
                  })()}
                </div>
                <div className="mb-3 flex gap-1.5">
                  {WIRE_COLORS.map((c) => (
                    <button key={c} onClick={() => setCircuit((cc) => ({ ...cc, wires: cc.wires.map((w) => (w.id === selWire.id ? { ...w, color: c } : w)) }))} className={cn("h-6 w-6 rounded-full border-2", selWire.color === c ? "border-electric-400" : "border-white/30")} style={{ background: c }} aria-label={`Set wire colour ${c}`} />
                  ))}
                </div>
                <Button size="sm" variant="danger" className="w-full" onClick={() => removeWire(selWire.id)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete wire
                </Button>
              </Card>
            ) : (
              <Card className="p-4">
                <h2 className="mb-2 text-base font-bold">Pin connection assistant</h2>
                <p className="mb-2 text-xs text-muted">Select a component on the canvas to see its pins, electrical notes and what each pin is connected to. Click one pin and then a pin on another part to add a wire.</p>
                <ol className="ml-4 list-decimal space-y-1 text-xs text-muted">
                  <li>Drag a part from the palette onto the canvas.</li>
                  <li>Click the first pin (it starts to pulse).</li>
                  <li>Click the second pin to finish the wire.</li>
                  <li>Read the Issues panel below for wrong connections.</li>
                </ol>
              </Card>
            )}

            {/* ISSUES */}
            <Card className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-muted">
                  <AlertTriangle className="h-4 w-4 text-amber-400" /> Issues
                </h2>
                <div className="flex gap-1">
                  {errors.length > 0 && <Badge className="border-rose-400/30 bg-rose-500/10 text-rose-700">{errors.length} error</Badge>}
                  {warnings.length > 0 && <Badge className="border-amber-400/30 bg-amber-500/10 text-amber-700">{warnings.length} warn</Badge>}
                  {errors.length === 0 && warnings.length === 0 && <Badge className="border-emerald-400/30 bg-emerald-500/10 text-emerald-700">clear</Badge>}
                </div>
              </div>
              {issues.length === 0 ? (
                <p className="text-sm text-muted">{circuit.components.length === 0 ? "Add components to start validating." : "No issues found. The circuit passes the validation rules."}</p>
              ) : (
                <ul className="space-y-2">
                  {issues.map((i, idx) => (
                    <li
                      key={idx}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3 py-2 text-xs",
                        i.level === "error" ? "border-rose-400/30 bg-rose-500/5" : i.level === "warning" ? "border-amber-400/30 bg-amber-500/5" : "border-line bg-raised/40",
                      )}
                      onClick={() => {
                        if (i.components && i.components.length > 0) {
                          setSelectedComp(i.components[0]);
                          setSelectedWire(null);
                        }
                      }}
                    >
                      <div className="flex items-start gap-2">
                        {i.level === "error" ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" /> : i.level === "warning" ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" /> : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-400" />}
                        <div>
                          <div className="font-semibold text-body">{i.message}</div>
                          <div className="mt-0.5 text-muted">{i.hint}</div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {circuit.components.length > 0 && (
                <button onClick={clearAll} className="mt-3 text-xs text-muted underline-offset-2 hover:text-rose-700 hover:underline">
                  Clear the whole workspace
                </button>
              )}
            </Card>

            <div className="rounded-xl border border-line bg-raised/30 px-3 py-2 text-[11px] text-muted">
              <strong className="text-body">Honest limits:</strong> the simulator calculates LED current and buzzer on/off for simple DC circuits. It does not simulate sensors, displays, motors, timing or code. {circuit.components.length > 0 && `Parts: ${circuit.components.length} · Wires: ${circuit.wires.length}`}
            </div>
          </div>
        </aside>
      </div>

      {/* SAVE MODAL */}
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title={currentCircuitId ? "Update circuit" : "Save circuit"}>
        <div className="space-y-4">
          <Field label="Circuit title" hint="You can load, edit and delete saved circuits from 'My circuits'.">
            <input className="input" value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} placeholder="e.g. LED blink on D9" maxLength={80} autoFocus />
          </Field>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <span className="chip">{circuit.components.length} components</span>
            <span className="chip">{circuit.wires.length} wires</span>
            <span className={cn("chip", errors.length ? "text-rose-700" : "text-emerald-700")}>{errors.length ? `${errors.length} errors` : "no errors"}</span>
          </div>
          {!user && <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">You are not logged in. Log in to save the circuit to your account.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveCircuit} loading={saving}>
              <Cloud className="h-4 w-4" /> {currentCircuitId ? "Update" : "Save"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* LOAD MODAL */}
      <Modal open={loadOpen} onClose={() => setLoadOpen(false)} title="My saved circuits" wide>
        {loadingCircuit ? (
          <Spinner label="Loading circuit…" />
        ) : !user ? (
          <div className="space-y-3 text-sm text-muted">
            <p>Log in to view and load your saved circuits.</p>
            <Link to="/login" state={{ from: "/circuit-lab" }}>
              <Button>Log in</Button>
            </Link>
          </div>
        ) : saved.length === 0 ? (
          <p className="text-sm text-muted">You have not saved any circuits yet. Build something and press Save.</p>
        ) : (
          <div className="space-y-2">
            {saved.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-raised/40 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{s.title}</div>
                  <div className="text-xs text-muted">
                    {s.componentCount} components · {s.wireCount} wires · updated {new Date(s.updatedAt * 1000).toLocaleString()}
                  </div>
                </div>
                <Button size="sm" onClick={() => loadCircuitById(s.id)} loading={loadingCircuit}>
                  <FolderOpen className="h-3.5 w-3.5" /> Load
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!confirm(`Delete "${s.title}"? This cannot be undone.`)) return;
                    try {
                      await api(`/circuits/${s.id}`, { method: "DELETE" });
                      if (currentCircuitId === s.id) setCurrentCircuitId(null);
                      toast.success("Circuit deleted");
                      refreshSaved();
                    } catch (e: any) {
                      toast.error(e.message);
                    }
                  }}
                  aria-label="Delete circuit"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-muted">
          Want a guided breadboard activity first? <Link to="/breadboard" className="link">Open the breadboard trainer</Link>.
        </p>
      </Modal>
    </div>
  );
}
