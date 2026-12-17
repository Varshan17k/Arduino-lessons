/**
 * Shared circuit model, validation and simulation engine.
 * Used by the browser Circuit Lab (live feedback) and by the server (challenge grading, save checks).
 *
 * Simulation support is deliberately small and honest:
 *   SUPPORTED: LED + resistor + Arduino/ESP32 digital pin / 5V / 3.3V, push button, buzzer (on/off)
 *   NOT SIMULATED (validation only): sensors, displays, motors, relays, capacitors, potentiometers
 */

export type PinKind = "power" | "gnd" | "digital" | "analog" | "pwm" | "i2c" | "spi" | "signal" | "passive";

export interface PinDef {
  id: string;
  label: string;
  kind: PinKind;
  x: number;
  y: number;
  /** Voltage of this pin when it is a supply output (e.g. 5 or 3.3). */
  supplyVolts?: number;
  /** True when the pin can safely receive 5 V even on a 3.3 V board (e.g. ESP32 VIN). */
  tolerant5v?: boolean;
  /** Pin must be connected for the component to work. */
  required?: boolean;
  desc?: string;
}

export interface PropDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  default: string;
}

export interface ComponentDef {
  type: string;
  name: string;
  category: string;
  description: string;
  width: number;
  height: number;
  pins: PinDef[];
  internalGroups?: string[][];
  props?: PropDef[];
  simulate: "supported" | "partial" | "display-only";
  /** Highest voltage allowed on signal/power inputs. Defaults to 5. */
  maxPinVoltage?: number;
  voltageNote: string;
}

export interface CircuitComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  label?: string;
  props?: Record<string, string>;
}

export interface WireEnd {
  comp: string;
  pin: string;
}
export interface Wire {
  id: string;
  from: WireEnd;
  to: WireEnd;
  color: string;
}
export interface CircuitData {
  components: CircuitComponent[];
  wires: Wire[];
}

const P = (
  id: string,
  label: string,
  kind: PinKind,
  x: number,
  y: number,
  extra: Partial<PinDef> = {},
): PinDef => ({ id, label, kind, x, y, ...extra });

const UNO_DIGITAL = ["13", "12", "11", "10", "9", "8", "7", "6", "5", "4", "3", "2"].map((n, i) =>
  P(`D${n}`, `D${n}${["3", "5", "6", "9", "10", "11"].includes(n) ? "~" : ""}`, "pwm", 38 + i * 19, 0, {
    desc: ["3", "5", "6", "9", "10", "11"].includes(n) ? "Digital pin with PWM (~)" : "Digital pin",
  }),
);

export const COMPONENT_DEFS: ComponentDef[] = [
  {
    type: "arduino-uno",
    name: "Arduino UNO",
    category: "Board",
    description: "ATmega328P board, 5 V logic. Digital pins D2–D13, analog A0–A5, power pins 5V, 3V3, GND, VIN.",
    width: 300,
    height: 180,
    simulate: "partial",
    maxPinVoltage: 5,
    voltageNote: "5 V logic. Each pin: 20 mA recommended, 40 mA max. Never connect two output pins together.",
    pins: [
      ...UNO_DIGITAL,
      P("A0", "A0", "analog", 30, 180, { desc: "Analog input, 0–5 V" }),
      P("A1", "A1", "analog", 54, 180),
      P("A2", "A2", "analog", 78, 180),
      P("A3", "A3", "analog", 102, 180),
      P("A4", "A4", "i2c", 126, 180, { desc: "I2C SDA / analog" }),
      P("A5", "A5", "i2c", 150, 180, { desc: "I2C SCL / analog" }),
      P("5V", "5V", "power", 182, 180, { supplyVolts: 5, desc: "Regulated 5 V output" }),
      P("3V3", "3.3V", "power", 204, 180, { supplyVolts: 3.3, desc: "3.3 V output, ≈ 50 mA max" }),
      P("GND", "GND", "gnd", 226, 180, { desc: "Ground" }),
      P("GND2", "GND", "gnd", 246, 180, { desc: "Ground" }),
      P("VIN", "VIN", "power", 270, 180, { desc: "External 7–12 V input" }),
    ],
  },
  {
    type: "esp32",
    name: "ESP32 DevKit",
    category: "Board",
    description: "ESP32-WROOM-32 board with Wi-Fi + Bluetooth. 3.3 V logic.",
    width: 220,
    height: 200,
    simulate: "partial",
    maxPinVoltage: 3.3,
    voltageNote: "3.3 V logic. Pins are NOT 5 V tolerant. GPIO 34–39 are input only. VIN accepts 5 V.",
    pins: [
      P("3V3", "3V3", "power", 0, 20, { supplyVolts: 3.3 }),
      P("GND", "GND", "gnd", 0, 40),
      P("D15", "GPIO15", "digital", 0, 62),
      P("D2", "GPIO2", "digital", 0, 80),
      P("D4", "GPIO4", "digital", 0, 98),
      P("D5", "GPIO5", "digital", 0, 116),
      P("D18", "GPIO18", "digital", 0, 134),
      P("D19", "GPIO19", "digital", 0, 152),
      P("D21", "GPIO21", "i2c", 0, 170, { desc: "Default I2C SDA" }),
      P("D22", "GPIO22", "i2c", 0, 188, { desc: "Default I2C SCL" }),
      P("VIN", "VIN", "power", 220, 20, { tolerant5v: true, desc: "5 V USB input" }),
      P("GND2", "GND", "gnd", 220, 40),
      P("D23", "GPIO23", "digital", 220, 62),
      P("D13", "GPIO13", "digital", 220, 80),
      P("D12", "GPIO12", "digital", 220, 98),
      P("D14", "GPIO14", "digital", 220, 116),
      P("D27", "GPIO27", "digital", 220, 134),
      P("D26", "GPIO26", "digital", 220, 152),
      P("D25", "GPIO25", "digital", 220, 170),
      P("D33", "GPIO33", "digital", 220, 188),
    ],
  },
  {
    type: "breadboard",
    name: "Breadboard",
    category: "Prototyping",
    description: "Solderless breadboard. The + rail and − rail are each one continuous connection.",
    width: 360,
    height: 130,
    simulate: "supported",
    voltageNote: "Low-power prototyping only. Not for mains or motors.",
    pins: [
      P("+T", "+ rail", "power", 30, 0, { desc: "Positive rail (full length)" }),
      P("+T2", "+ rail", "power", 180, 0, { desc: "Positive rail (same connection)" }),
      P("−T", "− rail", "gnd", 90, 0, { desc: "Negative rail (full length)" }),
      P("−T2", "− rail", "gnd", 300, 0),
      P("+B", "+ rail", "power", 30, 130),
      P("+B2", "+ rail", "power", 180, 130),
      P("−B", "− rail", "gnd", 90, 130),
      P("−B2", "− rail", "gnd", 300, 130),
    ],
    internalGroups: [
      ["+T", "+T2", "+B", "+B2"],
      ["−T", "−T2", "−B", "−B2"],
    ],
  },
  {
    type: "led",
    name: "LED",
    category: "Output",
    description: "Light-emitting diode. Anode (A) is the longer leg; cathode (K) goes to GND.",
    width: 64,
    height: 50,
    simulate: "supported",
    voltageNote: "Needs a series resistor. Forward voltage depends on colour: red ≈ 2.0 V, green ≈ 2.1 V, blue/white ≈ 3.0–3.2 V.",
    pins: [P("A", "A (anode)", "passive", 0, 25, { required: true }), P("K", "K (cathode)", "passive", 64, 25, { required: true })],
    props: [
      {
        key: "color",
        label: "Colour",
        default: "red",
        options: [
          { value: "red", label: "Red (Vf 2.0 V)" },
          { value: "green", label: "Green (Vf 2.1 V)" },
          { value: "yellow", label: "Yellow (Vf 2.0 V)" },
          { value: "blue", label: "Blue (Vf 3.0 V)" },
          { value: "white", label: "White (Vf 3.2 V)" },
        ],
      },
    ],
  },
  {
    type: "resistor",
    name: "Resistor",
    category: "Passive",
    description: "Limits current. Set its value in ohms in the properties panel.",
    width: 92,
    height: 30,
    simulate: "supported",
    voltageNote: "1/4 W typical. P = I²R must stay below the rating.",
    pins: [P("A", "Terminal 1", "passive", 0, 15, { required: true }), P("B", "Terminal 2", "passive", 92, 15, { required: true })],
    props: [
      {
        key: "ohms",
        label: "Resistance",
        default: "220",
        options: [
          { value: "100", label: "100 Ω" },
          { value: "220", label: "220 Ω" },
          { value: "330", label: "330 Ω" },
          { value: "470", label: "470 Ω" },
          { value: "1000", label: "1 kΩ" },
          { value: "4700", label: "4.7 kΩ" },
          { value: "10000", label: "10 kΩ" },
          { value: "100000", label: "100 kΩ" },
        ],
      },
    ],
  },
  {
    type: "capacitor",
    name: "Capacitor",
    category: "Passive",
    description: "Stores charge; smooths and filters. Not simulated — display only.",
    width: 60,
    height: 60,
    simulate: "display-only",
    voltageNote: "Check polarity (electrolytic) and voltage rating.",
    pins: [P("1", "Terminal 1", "passive", 0, 30), P("2", "Terminal 2", "passive", 60, 30)],
  },
  {
    type: "diode",
    name: "Diode",
    category: "Semiconductor",
    description: "Conducts from anode (A) to cathode (K). Forward drop ≈ 0.7 V.",
    width: 70,
    height: 40,
    simulate: "display-only",
    voltageNote: "1N4007: 1 A, 1000 V. Cathode is marked with a band.",
    pins: [P("A", "Anode", "passive", 0, 20), P("K", "Cathode", "passive", 70, 20)],
  },
  {
    type: "push-button",
    name: "Push Button",
    category: "Input",
    description: "Momentary switch between its two terminals. Press it in the simulation panel.",
    width: 84,
    height: 60,
    simulate: "supported",
    voltageNote: "Logic use only: connect between a pin and GND with INPUT_PULLUP.",
    pins: [P("A", "Terminal 1", "passive", 0, 30), P("B", "Terminal 2", "passive", 84, 30)],
  },
  {
    type: "potentiometer",
    name: "Potentiometer",
    category: "Input",
    description: "Variable resistor (voltage divider). Not simulated.",
    width: 96,
    height: 64,
    simulate: "display-only",
    voltageNote: "Typical 10 kΩ. Outer legs to 5 V and GND, wiper to an analog pin.",
    pins: [P("A", "End 1", "passive", 0, 32), P("W", "Wiper", "analog", 48, 64), P("B", "End 2", "passive", 96, 32)],
  },
  {
    type: "buzzer",
    name: "Buzzer",
    category: "Output",
    description: "Passive buzzer driven with tone(). Simulation shows on/off when powered.",
    width: 64,
    height: 64,
    simulate: "partial",
    voltageNote: "5 V buzzer. Driven with tone(pin, freq) or digitalWrite for active types.",
    pins: [P("+", "+", "passive", 32, 0, { required: true }), P("−", "−", "passive", 32, 64, { required: true })],
  },
  {
    type: "ldr",
    name: "LDR (Photoresistor)",
    category: "Sensor",
    description: "Resistance falls with light. Needs a divider resistor. Not simulated.",
    width: 64,
    height: 50,
    simulate: "display-only",
    voltageNote: "Passive. Use in a divider with 10 kΩ to A0.",
    pins: [P("A", "Terminal 1", "passive", 0, 25), P("B", "Terminal 2", "passive", 64, 25)],
  },
  {
    type: "dht11",
    name: "DHT11",
    category: "Sensor",
    description: "Temperature and humidity sensor, single-wire DATA. Not simulated.",
    width: 110,
    height: 110,
    simulate: "display-only",
    voltageNote: "3.3–5 V. Module includes pull-up; bare part needs 10 kΩ on DATA.",
    pins: [
      P("VCC", "VCC", "power", 25, 0, { required: true }),
      P("DATA", "DATA", "digital", 55, 0, { required: true, desc: "Single-wire data → any digital pin" }),
      P("GND", "GND", "gnd", 85, 0, { required: true }),
    ],
  },
  {
    type: "ultrasonic",
    name: "HC-SR04 Ultrasonic",
    category: "Sensor",
    description: "Distance sensor. TRIG starts a measurement, ECHO gives the pulse width.",
    width: 120,
    height: 80,
    simulate: "display-only",
    voltageNote: "5 V supply. ECHO outputs 5 V — use a divider before an ESP32 pin.",
    pins: [
      P("VCC", "VCC", "power", 0, 16, { required: true }),
      P("TRIG", "TRIG", "digital", 0, 32, { required: true }),
      P("ECHO", "ECHO", "digital", 0, 48, { required: true }),
      P("GND", "GND", "gnd", 0, 64, { required: true }),
    ],
  },
  {
    type: "pir",
    name: "PIR (HC-SR501)",
    category: "Sensor",
    description: "Motion detector with a digital output.",
    width: 90,
    height: 100,
    simulate: "display-only",
    voltageNote: "4.5–20 V supply; OUT is 3.3 V HIGH on motion.",
    pins: [
      P("VCC", "VCC", "power", 20, 0, { required: true }),
      P("OUT", "OUT", "digital", 45, 0, { required: true }),
      P("GND", "GND", "gnd", 70, 0, { required: true }),
    ],
  },
  {
    type: "servo",
    name: "Servo Motor",
    category: "Actuator",
    description: "Hobby servo: PWM signal controls the angle. Power from a separate 5 V supply.",
    width: 100,
    height: 76,
    simulate: "display-only",
    voltageNote: "4.8–6 V supply, 100–500 mA. Signal is 3.3 V/5 V logic.",
    pins: [
      P("SIG", "Signal", "pwm", 0, 22, { required: true }),
      P("VCC", "VCC", "power", 0, 38, { required: true }),
      P("GND", "GND", "gnd", 0, 54, { required: true }),
    ],
  },
  {
    type: "lcd",
    name: "LCD 16×2 (I2C)",
    category: "Display",
    description: "Character LCD with I2C backpack. Not simulated.",
    width: 200,
    height: 86,
    simulate: "display-only",
    voltageNote: "5 V. I2C address usually 0x27 or 0x3F.",
    pins: [
      P("GND", "GND", "gnd", 30, 86, { required: true }),
      P("VCC", "VCC", "power", 60, 86, { required: true }),
      P("SDA", "SDA", "i2c", 110, 86, { required: true }),
      P("SCL", "SCL", "i2c", 140, 86, { required: true }),
    ],
  },
  {
    type: "oled",
    name: "OLED 0.96\" (I2C)",
    category: "Display",
    description: "128×64 OLED display, SSD1306. Not simulated.",
    width: 130,
    height: 96,
    simulate: "display-only",
    voltageNote: "3.3–5 V module. I2C address 0x3C (sometimes 0x3D).",
    pins: [
      P("GND", "GND", "gnd", 20, 96, { required: true }),
      P("VCC", "VCC", "power", 44, 96, { required: true }),
      P("SCL", "SCL", "i2c", 82, 96, { required: true }),
      P("SDA", "SDA", "i2c", 108, 96, { required: true }),
    ],
  },
  {
    type: "relay",
    name: "Relay Module",
    category: "Actuator",
    description: "5 V relay module with driver. COM/NO/NC switch the load. Not simulated.",
    width: 120,
    height: 76,
    simulate: "display-only",
    voltageNote: "5 V module, coil ≈ 70–90 mA from the 5 V rail. Many modules are active LOW.",
    pins: [
      P("VCC", "VCC", "power", 0, 16, { required: true }),
      P("GND", "GND", "gnd", 0, 32, { required: true }),
      P("IN", "IN", "digital", 0, 48, { required: true }),
      P("COM", "COM", "passive", 120, 16),
      P("NO", "NO", "passive", 120, 36),
      P("NC", "NC", "passive", 120, 56),
    ],
  },
];

export const DEF_BY_TYPE: Record<string, ComponentDef> = Object.fromEntries(COMPONENT_DEFS.map((d) => [d.type, d]));
export const WIRE_COLORS = ["#ef4444", "#0f172a", "#22c55e", "#facc15", "#3b82f6", "#a855f7", "#f97316", "#e2e8f0"];

export function pinKey(comp: string, pin: string) {
  return `${comp}:${pin}`;
}
export function parsePinKey(key: string): WireEnd {
  const i = key.indexOf(":");
  return { comp: key.slice(0, i), pin: key.slice(i + 1) };
}
export function propOf(comp: CircuitComponent, key: string, fallback = ""): string {
  const def = DEF_BY_TYPE[comp.type];
  if (comp.props && comp.props[key] != null) return comp.props[key];
  const p = def?.props?.find((x) => x.key === key);
  return p ? p.default : fallback;
}
export function ledForwardVoltage(color: string) {
  return { red: 2.0, green: 2.1, yellow: 2.0, blue: 3.0, white: 3.2 }[color] ?? 2.0;
}

// ---------------- Netlist ----------------
class UnionFind {
  parent = new Map<string, string>();
  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x);
    let r = x;
    while (this.parent.get(r) !== r) r = this.parent.get(r)!;
    while (this.parent.get(x) !== r) {
      const n = this.parent.get(x)!;
      this.parent.set(x, r);
      x = n;
    }
    return r;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export interface Netlist {
  uf: UnionFind;
  /** All pin keys, grouped by net root. */
  nets: Map<string, string[]>;
  netOf: (comp: string, pin: string) => string;
  /** Component lookup by id. */
  comps: Map<string, CircuitComponent>;
}

export function buildNetlist(data: CircuitData, closedSwitches: Set<string> = new Set()): Netlist {
  const uf = new UnionFind();
  const comps = new Map<string, CircuitComponent>();
  for (const c of data.components) {
    comps.set(c.id, c);
    const def = DEF_BY_TYPE[c.type];
    if (!def) continue;
    for (const p of def.pins) uf.find(pinKey(c.id, p.id));
    for (const group of def.internalGroups ?? []) {
      for (let i = 1; i < group.length; i++) uf.union(pinKey(c.id, group[0]), pinKey(c.id, group[i]));
    }
  }
  for (const w of data.wires) {
    if (!comps.has(w.from.comp) || !comps.has(w.to.comp)) continue;
    if (!uf.parent.has(pinKey(w.from.comp, w.from.pin)) || !uf.parent.has(pinKey(w.to.comp, w.to.pin))) continue;
    uf.union(pinKey(w.from.comp, w.from.pin), pinKey(w.to.comp, w.to.pin));
  }
  // closed push buttons merge their two terminals
  for (const id of closedSwitches) {
    const c = comps.get(id);
    if (c && c.type === "push-button") uf.union(pinKey(id, "A"), pinKey(id, "B"));
  }
  const nets = new Map<string, string[]>();
  for (const key of uf.parent.keys()) {
    const r = uf.find(key);
    if (!nets.has(r)) nets.set(r, []);
    nets.get(r)!.push(key);
  }
  return { uf, nets, comps, netOf: (comp, pin) => uf.find(pinKey(comp, pin)) };
}

// ---------------- Validation ----------------
export interface Issue {
  level: "error" | "warning" | "info";
  code: string;
  message: string;
  hint: string;
  components?: string[];
}

const GND_KINDS: PinKind[] = ["gnd"];

export function validateCircuit(data: CircuitData): Issue[] {
  const issues: Issue[] = [];
  const nl = buildNetlist(data);
  if (data.components.length === 0) return issues;

  const add = (level: Issue["level"], code: string, message: string, hint: string, components?: string[]) => {
    if (!issues.some((i) => i.code === code && i.message === message)) issues.push({ level, code, message, hint, components });
  };

  // Describe each net
  interface NetInfo {
    pins: { comp: CircuitComponent; def: ComponentDef; pin: PinDef }[];
    isGnd: boolean;
    supplyVolts: number[];
    hasGndPin: boolean;
    has5vSupply: boolean;
    digitalPins: { comp: CircuitComponent; pin: PinDef }[];
  }
  const info = new Map<string, NetInfo>();
  for (const [root, keys] of nl.nets) {
    const ni: NetInfo = { pins: [], isGnd: false, supplyVolts: [], hasGndPin: false, has5vSupply: false, digitalPins: [] };
    for (const k of keys) {
      const { comp: cid, pin: pid } = parsePinKey(k);
      const c = nl.comps.get(cid);
      if (!c) continue;
      const def = DEF_BY_TYPE[c.type];
      const pin = def?.pins.find((p) => p.id === pid);
      if (!def || !pin) continue;
      ni.pins.push({ comp: c, def, pin });
      if (pin.kind === "gnd") {
        ni.hasGndPin = true;
        ni.isGnd = true;
      }
      if (pin.supplyVolts) {
        ni.supplyVolts.push(pin.supplyVolts);
        if (pin.supplyVolts >= 4.5) ni.has5vSupply = true;
      }
      if (pin.kind === "digital" || pin.kind === "pwm") ni.digitalPins.push({ comp: c, pin });
    }
    info.set(root, ni);
  }

  const resistorBetween = (rootA: string, rootB: string): { ohms: number; comp: CircuitComponent } | null => {
    for (const c of data.components) {
      if (c.type !== "resistor") continue;
      const ra = nl.netOf(c.id, "A");
      const rb = nl.netOf(c.id, "B");
      if ((ra === rootA && rb === rootB) || (ra === rootB && rb === rootA)) {
        return { ohms: Number(propOf(c, "ohms", "220")) || 220, comp: c };
      }
    }
    return null;
  };

  // resistor reachability between nets (series chain across distinct nets)
  const bfsResistor = (from: string, isTarget: (root: string) => boolean): number | null => {
    const dist = new Map<string, number>([[from, 0]]);
    const queue = [from];
    while (queue.length) {
      queue.sort((a, b) => (dist.get(a) ?? 0) - (dist.get(b) ?? 0));
      const cur = queue.shift()!;
      if (isTarget(cur)) return dist.get(cur)!;
      for (const c of data.components) {
        if (c.type !== "resistor") continue;
        const ra = nl.netOf(c.id, "A");
        const rb = nl.netOf(c.id, "B");
        const ohms = Number(propOf(c, "ohms", "220")) || 220;
        let next: string | null = null;
        if (ra === cur && rb !== cur) next = rb;
        else if (rb === cur && ra !== cur) next = ra;
        if (next && !dist.has(next)) {
          dist.set(next, (dist.get(cur) ?? 0) + ohms);
          queue.push(next);
        }
      }
    }
    return null;
  };

  const isDrivenRoot = (root: string) => {
    const ni = info.get(root);
    return !!ni && (ni.supplyVolts.some((v) => v > 0) || ni.digitalPins.length > 0);
  };

  // 1. Short circuit: supply net that is also ground
  for (const [root, ni] of info) {
    if (ni.isGnd && ni.supplyVolts.some((v) => v > 0)) {
      add(
        "error",
        "short",
        "Short circuit: a power pin (5V/3.3V) is connected directly to GND.",
        "Remove the wire or component that joins the supply net to ground. Power off and check with a multimeter in continuity mode.",
        ni.pins.map((p) => p.comp.id),
      );
    }
  }

  // 2. Direct 5 V into 3.3 V-only pins
  for (const [root, ni] of info) {
    if (!ni.has5vSupply) continue;
    const victims = ni.pins.filter((p) => p.def.maxPinVoltage !== undefined && p.def.maxPinVoltage <= 3.3 && !p.pin.tolerant5v);
    // Report per-board-type, not per pin, to keep the message useful
    const seen = new Set<string>();
    for (const v of victims) {
      if (seen.has(v.def.name)) continue;
      seen.add(v.def.name);
      add(
        "error",
        "voltage-incompatible",
        `5 V is connected to ${v.def.name}, which only tolerates ${p(v.def.maxPinVoltage)} V.`,
        "Use a resistor divider (e.g. 1 kΩ + 2 kΩ) or a logic-level shifter between the 5 V signal and the 3.3 V pin.",
        [v.comp.id],
      );
    }
  }

  // 3. Two outputs on the same net
  for (const [root, ni] of info) {
    const boards = ni.pins.filter((p) => (p.pin.kind === "digital" || p.pin.kind === "pwm") && (p.def.type === "arduino-uno" || p.def.type === "esp32"));
    if (boards.length > 1) {
      add(
        "warning",
        "outputs-tied",
        `Two board pins are connected together (${boards.map((b) => b.pin.label).join(" and ")}).`,
        "Never tie two outputs together: if one is HIGH and the other LOW a large current flows. Use a resistor or separate pins.",
        boards.map((b) => b.comp.id),
      );
    }
  }

  // 4. LED checks
  for (const c of data.components) {
    if (c.type !== "led") continue;
    const aRoot = nl.netOf(c.id, "A");
    const kRoot = nl.netOf(c.id, "K");
    const aNet = info.get(aRoot)!;
    const kNet = info.get(kRoot)!;
    const aDriven = aNet.supplyVolts.some((v) => v > 0) || aNet.digitalPins.length > 0;
    const kDriven = kNet.supplyVolts.some((v) => v > 0) || kNet.digitalPins.length > 0;
    const aGnd = aNet.isGnd;
    const kGnd = kNet.isGnd;

    if (aGnd && (kDriven || bfsResistor(kRoot, isDrivenRoot) !== null)) {
      add("error", "led-reversed", "LED is reversed: the cathode (K) is toward the supply and the anode (A) is at GND.", "Turn the LED around: the long leg (anode) goes toward the resistor / Arduino pin, the short leg with the flat side goes to GND.", [c.id]);
      continue;
    }
    const drivenViaResistor = !aDriven && bfsResistor(aRoot, isDrivenRoot) !== null;
    if (!aDriven && !drivenViaResistor && !kDriven) {
      if (aNet.pins.length <= 1 && kNet.pins.length <= 1) continue; // completely unwired: reported by unconnected check
      add("warning", "led-unpowered", "The LED is not connected to a power source or an Arduino pin.", "Connect the LED anode to a resistor that leads to 5 V or a digital pin. Connect the cathode to GND.", [c.id]);
      continue;
    }
    if (!kGnd) {
      add("warning", "led-no-ground", "The LED cathode does not return to GND.", "Connect the LED cathode (short leg, flat side) to the Arduino GND or the breadboard − rail.", [c.id]);
      continue;
    }
    if (aDriven) {
      add("error", "missing-resistor", "The LED has no series resistor.", "Add a 220 Ω–330 Ω resistor between the Arduino pin (or 5 V) and the LED anode to limit the current to about 10–15 mA.", [c.id]);
    }
  }

  // 5. Missing ground when any wires exist
  if (data.wires.length > 0) {
    const anyGndConnected = [...info.values()].some((ni) => ni.isGnd && ni.pins.length >= 2);
    if (!anyGndConnected) {
      add("error", "missing-ground", "No ground connection found.", "Every circuit needs a GND path. Connect a GND pin from the Arduino/ESP32 to the components' ground (or the breadboard − rail).");
    }
  }

  // 6. Unconnected required pins
  for (const c of data.components) {
    if (c.type === "breadboard" || c.type === "arduino-uno" || c.type === "esp32") continue;
    const def = DEF_BY_TYPE[c.type];
    if (!def) continue;
    const unconnected = def.pins.filter((p) => p.required && (info.get(nl.netOf(c.id, p.id))?.pins.length ?? 0) <= 1);
    if (unconnected.length === 0) continue;
    const allOpen = unconnected.length === def.pins.filter((p) => p.required).length && def.pins.every((p) => (info.get(nl.netOf(c.id, p.id))?.pins.length ?? 0) <= 1);
    if (allOpen) continue; // placed but not wired yet
    add(
      "warning",
      "unconnected",
      `${def.name}: unconnected required pin(s): ${unconnected.map((p) => p.label).join(", ")}.`,
      "Wire every required pin: power (VCC) to 5 V or 3.3 V as the module allows, GND to GND, and signal pins to suitable Arduino pins.",
      [c.id],
    );
  }

  // 7. Info: 3.3 V supply feeding a 5 V module (no 5 V net)
  for (const c of data.components) {
    const def = DEF_BY_TYPE[c.type];
    if (!def || !["dht11", "ultrasonic", "pir", "relay", "lcd"].includes(c.type)) continue;
    const vcc = def.pins.find((p) => p.id === "VCC");
    if (!vcc) continue;
    const net = info.get(nl.netOf(c.id, vcc.id));
    if (net && net.supplyVolts.length > 0 && !net.supplyVolts.some((v) => v >= 4.5)) {
      add("info", "low-supply", `${def.name} is powered from 3.3 V.`, `${def.name} is normally a 5 V module. Some DHT11/PIR modules work at 3.3 V; others give wrong readings or do not work. Check the module.`, [c.id]);
    }
  }

  return issues;
}

function p(v: number | undefined) {
  return v === undefined ? "?" : String(v);
}

// ---------------- Simulation ----------------
export interface SimState {
  /** Pin states: key = `${compId}:${pinId}`, value = { mode: "HIGH" | "LOW" | "PWM", duty: 0..255 } */
  pinStates: Record<string, { mode: "HIGH" | "LOW" | "PWM"; duty: number }>;
  /** Pressed push buttons (component ids) */
  pressed: Record<string, boolean>;
}

export interface LedResult {
  compId: string;
  on: boolean;
  currentMa: number;
  brightness: number; // 0..1
  note: string;
}
export interface BuzzerResult {
  compId: string;
  on: boolean;
  note: string;
}
export interface SimResult {
  supported: boolean;
  leds: LedResult[];
  buzzers: BuzzerResult[];
  unsupported: string[];
  notes: string[];
}

export function simulateCircuit(data: CircuitData, state: SimState): SimResult {
  const pressedIds = new Set(Object.entries(state.pressed).filter(([, v]) => v).map(([k]) => k));
  const nl = buildNetlist(data, pressedIds);
  const notes: string[] = [];

  // For each net compute: ground?, driven voltage (max of sources)
  const netGround = new Map<string, boolean>();
  const netVolts = new Map<string, { volts: number; via: string }>();
  for (const c of data.components) {
    const def = DEF_BY_TYPE[c.type];
    if (!def) continue;
    for (const pin of def.pins) {
      const root = nl.netOf(c.id, pin.id);
      if (pin.kind === "gnd") netGround.set(root, true);
      if (pin.supplyVolts) {
        const v = pin.supplyVolts;
        if (!netVolts.has(root) || netVolts.get(root)!.volts < v) netVolts.set(root, { volts: v, via: `${def.name} ${pin.label}` });
      }
      if ((c.type === "arduino-uno" || c.type === "esp32") && (pin.kind === "digital" || pin.kind === "pwm")) {
        const st = state.pinStates[pinKey(c.id, pin.id)];
        if (!st || st.mode === "LOW") continue;
        const highV = c.type === "arduino-uno" ? 5 : 3.3;
        const v = st.mode === "PWM" ? (highV * Math.max(0, Math.min(255, st.duty))) / 255 : highV;
        if (v <= 0) continue;
        if (!netVolts.has(root) || netVolts.get(root)!.volts < v) netVolts.set(root, { volts: v, via: `${def.name} ${pin.label} ${st.mode === "PWM" ? `PWM ${st.duty}/255` : "HIGH"}` });
      }
    }
  }

  // Resistance path (Dijkstra-lite) across resistor edges from a net to any driven net
  const resistanceToDriven = (from: string): { ohms: number; volts: number; via: string } | null => {
    if (netVolts.has(from)) return { ohms: 0, ...netVolts.get(from)! };
    const dist = new Map<string, number>([[from, 0]]);
    const done = new Set<string>();
    while (true) {
      let cur: string | null = null;
      let best = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < best) { best = d; cur = k; }
      if (cur === null) return null;
      done.add(cur);
      if (netVolts.has(cur)) return { ohms: best, ...netVolts.get(cur)! };
      for (const c of data.components) {
        if (c.type !== "resistor") continue;
        const ra = nl.netOf(c.id, "A");
        const rb = nl.netOf(c.id, "B");
        const ohms = Number(propOf(c, "ohms", "220")) || 220;
        let next: string | null = null;
        if (ra === cur && rb !== cur) next = rb;
        else if (rb === cur && ra !== cur) next = ra;
        if (next && (!dist.has(next) || dist.get(next)! > best + ohms)) dist.set(next, best + ohms);
      }
    }
  };
  const resistanceToGround = (from: string): number | null => {
    if (netGround.get(from)) return 0;
    const dist = new Map<string, number>([[from, 0]]);
    const done = new Set<string>();
    while (true) {
      let cur: string | null = null;
      let best = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < best) { best = d; cur = k; }
      if (cur === null) return null;
      done.add(cur);
      if (netGround.get(cur)) return best;
      for (const c of data.components) {
        if (c.type !== "resistor") continue;
        const ra = nl.netOf(c.id, "A");
        const rb = nl.netOf(c.id, "B");
        const ohms = Number(propOf(c, "ohms", "220")) || 220;
        let next: string | null = null;
        if (ra === cur && rb !== cur) next = rb;
        else if (rb === cur && ra !== cur) next = ra;
        if (next && (!dist.has(next) || dist.get(next)! > best + ohms)) dist.set(next, best + ohms);
      }
    }
  };

  const leds: LedResult[] = [];
  const buzzers: BuzzerResult[] = [];
  let supportedCount = 0;
  const unsupported = new Set<string>();

  for (const c of data.components) {
    const def = DEF_BY_TYPE[c.type];
    if (!def) continue;
    if (def.simulate === "display-only") {
      if (c.type !== "breadboard") unsupported.add(def.name);
      continue;
    }
    if (c.type === "led") {
      supportedCount++;
      const aRoot = nl.netOf(c.id, "A");
      const kRoot = nl.netOf(c.id, "K");
      const vf = ledForwardVoltage(propOf(c, "color", "red"));
      // orientation 1: anode to source, cathode to ground (directly or via resistors)
      const src = resistanceToDriven(aRoot);
      const gndR = resistanceToGround(kRoot);
      const srcRev = resistanceToDriven(kRoot);
      const gndRev = resistanceToGround(aRoot);
      if (src && gndR !== null) {
        const totalR = src.ohms + gndR + 20; // +20 Ω internal / wiring
        const hasResistor = src.ohms + gndR > 0;
        if (!hasResistor) {
          leds.push({ compId: c.id, on: false, currentMa: 0, brightness: 0, note: "Not simulated: no series resistor (current would be excessive). Add a 220 Ω resistor." });
          continue;
        }
        const volts = src.volts;
        const currentA = Math.max(0, (volts - vf) / totalR);
        const ma = currentA * 1000;
        const on = ma >= 0.3 && volts > vf;
        leds.push({
          compId: c.id,
          on,
          currentMa: ma,
          brightness: Math.max(0, Math.min(1, ma / 20)),
          note: on ? `${ma.toFixed(1)} mA from ${volts.toFixed(1)} V through ${(src.ohms + gndR).toFixed(0)} Ω` : volts <= vf ? `Off: supply voltage ${volts.toFixed(1)} V is below the LED forward voltage (${vf} V).` : `Off: current too small (${ma.toFixed(2)} mA).`,
        });
      } else if (srcRev && gndRev !== null) {
        leds.push({ compId: c.id, on: false, currentMa: 0, brightness: 0, note: "LED is reversed: the anode is connected to GND." });
      } else {
        leds.push({ compId: c.id, on: false, currentMa: 0, brightness: 0, note: "Off: complete the circuit (source → resistor → anode, cathode → GND)." });
      }
    } else if (c.type === "buzzer") {
      supportedCount++;
      const pRoot = nl.netOf(c.id, "+");
      const mRoot = nl.netOf(c.id, "−");
      const src = resistanceToDriven(pRoot);
      const gnd = netGround.get(mRoot);
      if (src && gnd) {
        const on = src.volts > 1.5;
        buzzers.push({ compId: c.id, on, note: on ? `Powered from ${src.via} (${src.volts.toFixed(1)} V) — it will sound when driven by tone().` : "Off: voltage too low." });
      } else {
        buzzers.push({ compId: c.id, on: false, note: "Off: connect + to an Arduino pin and − to GND." });
      }
    } else if (c.type === "resistor") {
      supportedCount++;
      // power estimate: if both ends have a voltage difference through a driven net and ground
      const ra = nl.netOf(c.id, "A");
      const rb = nl.netOf(c.id, "B");
      const src = resistanceToDriven(ra) ?? resistanceToDriven(rb);
      const gnd = resistanceToGround(rb) !== null || resistanceToGround(ra) !== null;
      if (src && src.ohms > 0 && gnd && src.volts > 0) {
        // Only report the simple case where the resistor itself is the load path
        const ohms = Number(propOf(c, "ohms", "220")) || 220;
        const p = (src.volts * src.volts) / (ohms * 4); // rough share, not authoritative
        if (p > 0.25) notes.push(`${def.name} ${c.label ?? c.id}: estimated power may exceed 1/4 W. Check the resistor power rating.`);
      }
    } else if (c.type === "push-button") {
      supportedCount++;
    } else if (c.type === "arduino-uno" || c.type === "esp32" || c.type === "breadboard") {
      supportedCount++;
    }
  }

  if (unsupported.size > 0) notes.push(`Not simulated (validation and wiring only): ${[...unsupported].join(", ")}.`);
  if (data.components.length > 0 && supportedCount === 0) notes.push("This circuit has no components supported by the simulator yet. Validation still checks the wiring.");

  return { supported: supportedCount > 0, leds, buzzers, unsupported: [...unsupported], notes };
}

// ---------------- Challenge helpers ----------------
export interface ConnectedCheck {
  kind: "connected";
  label: string;
  from: { type: string; pins: string[] };
  to: { type: string; pins: string[] };
  note?: string;
  orPin?: { type: string; pins: string[] };
}

/** True when some pin of a `from`-component is on the same net as some pin of a `to`-component (optionally via an `orPin` component). */
export function challengeConnectionMet(data: CircuitData, check: ConnectedCheck): boolean {
  const nl = buildNetlist(data);
  const roots = new Set<string>();
  for (const c of data.components) {
    if (c.type !== check.from.type) continue;
    for (const pin of check.from.pins) roots.add(nl.netOf(c.id, pin));
  }
  // allow from.pins to connect through `orPin` (e.g. resistor) to the LED anode:
  // If orPin is given, accept when a from pin net equals a to pin net, OR the from net equals an orPin net and that orPin's other net equals a to pin net.
  for (const c of data.components) {
    if (c.type !== check.to.type) continue;
    for (const pin of check.to.pins) {
      const r = nl.netOf(c.id, pin);
      if (roots.has(r)) return true;
      if (check.orPin) {
        for (const oc of data.components) {
          if (oc.type !== check.orPin.type) continue;
          const def = DEF_BY_TYPE[oc.type];
          for (const opin of def.pins) {
            for (const opin2 of def.pins) {
              if (opin.id === opin2.id) continue;
              if (nl.netOf(oc.id, opin.id) === r && roots.has(nl.netOf(oc.id, opin2.id))) return true;
            }
          }
        }
      }
    }
  }
  return false;
}
