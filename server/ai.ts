import { all, get, parseJson } from "./db";

// ---------------------------------------------------------------------------
// LLM configuration (optional). Any OpenAI-compatible chat completions endpoint.
// ---------------------------------------------------------------------------
const LLM_API_KEY = process.env.LLM_API_KEY || "";
const LLM_BASE_URL = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
const LLM_MODEL = process.env.LLM_MODEL || "gpt-4o-mini";

export function aiMode(): "llm" | "offline" {
  return LLM_API_KEY ? "llm" : "offline";
}

const SYSTEM_PROMPT = `You are the Arduino Academy learning assistant: an Arduino tutor, electronics teacher, circuit design guide, programming tutor, debugging assistant and project mentor.
Rules:
- Be accurate and practical. Use simple English and short paragraphs or bullet lists.
- NEVER invent datasheet specifications, pin numbers, or register values. If you are not sure about a specific part, say so and tell the student to check the linked manufacturer datasheet.
- Never claim that a circuit was physically tested.
- When the student asks how to connect a component, use exactly these sections:
  Component name
  Board
  Connection table with columns: Component pin | Board pin | Purpose
  Voltage compatibility
  Required additional components
  Explanation
- If different modules have different pinouts, say so and ask for the exact module or a photo of its labels.
- Safety: never suggest connecting mains voltage to a breadboard. Warn about Li-ion short circuits, motor current, and 5 V on 3.3 V-only pins. If someone describes smoke, heat or burning, tell them to disconnect power first.
- Keep answers focused (normally under 300 words). Use code blocks for Arduino code.`;

async function callLLM(messages: { role: "system" | "user" | "assistant"; content: string }[]): Promise<string> {
  const resp = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_API_KEY}` },
    body: JSON.stringify({ model: LLM_MODEL, messages, temperature: 0.2, max_tokens: 900 }),
    signal: AbortSignal.timeout(40000),
  });
  if (!resp.ok) throw new Error(`LLM request failed with status ${resp.status}`);
  const json: any = await resp.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new Error("LLM returned an empty answer");
  return String(text).trim();
}

// ---------------------------------------------------------------------------
// Offline knowledge base (used when LLM_API_KEY is not set)
// ---------------------------------------------------------------------------
interface KbEntry {
  slug: string;
  name: string;
  category: string;
  kind: string;
  text: string;
  data: any;
}

let kbCache: KbEntry[] | null = null;
function kb(): KbEntry[] {
  if (kbCache) return kbCache;
  const rows = all<any>("SELECT slug, name, category, description, data FROM components WHERE published = 1");
  kbCache = rows.map((r) => {
    const d = parseJson<any>(r.data, {});
    return { slug: r.slug, name: r.name, category: r.category, kind: d.kind ?? "component", text: `${r.name} ${r.slug.replace(/-/g, " ")} ${r.category} ${d.partNumber ?? ""} ${d.description ?? ""}`.toLowerCase(), data: d };
  });
  return kbCache;
}

const ALIASES: Record<string, string[]> = {
  dht11: ["dht11", "dht 11"],
  dht22: ["dht22", "dht 22", "am2302"],
  "hc-sr04": ["hc-sr04", "hc sr04", "ultrasonic", "hcsr04"],
  pir: ["pir", "hc-sr501", "motion sensor"],
  mq135: ["mq135", "mq-135", "mq 135", "gas sensor", "air quality"],
  "ir-sensor": ["ir sensor", "infrared sensor", "ir obstacle", "tcrt5000"],
  "flame-sensor": ["flame sensor", "fire sensor"],
  "soil-moisture": ["soil moisture", "soil sensor", "moisture sensor"],
  "rain-sensor": ["rain sensor", "rain sensor module"],
  ldr: ["ldr", "photoresistor", "light sensor", "light dependent resistor"],
  "rfid-rc522": ["rc522", "rfid", "mfrc522", "rfid reader"],
  mpu6050: ["mpu6050", "mpu 6050", "gy521", "imu", "accelerometer"],
  bmp180: ["bmp180", "bmp 180", "pressure sensor", "barometer"],
  ds18b20: ["ds18b20", "ds18b20", "temperature probe"],
  "load-cell-hx711": ["hx711", "load cell", "weight sensor", "scale sensor"],
  "gps-neo6m": ["neo-6m", "neo6m", "gps module", "gps"],
  "servo-sg90": ["servo", "sg90", "mg996r", "servo motor"],
  "dc-motor-l298n": ["l298n", "l293d", "dc motor", "motor driver", "tb6612"],
  "stepper-28byj-48": ["stepper", "28byj-48", "uln2003", "stepper motor"],
  "relay-module": ["relay module", "relay"],
  "oled-ssd1306": ["oled", "ssd1306", "oled display"],
  "lcd1602-i2c": ["lcd", "16x2", "1602", "lcd display", "liquidcrystal"],
  "esp32-devkit": ["esp32", "devkit"],
  "potentiometer": ["potentiometer", "pot", "variable resistor"],
  "resistor": ["resistor", "ohms", "pull-up", "pull up", "pull-down"],
  "capacitor": ["capacitor", "decoupling", "electrolytic"],
  "inductor": ["inductor", "coil"],
  "diode": ["diode", "1n4007", "flyback"],
  "led": ["led", "light emitting diode"],
  "zener-diode": ["zener"],
  "transistor-bjt": ["transistor", "bjt", "bc547", "2n2222", "npn", "pnp"],
  "mosfet": ["mosfet", "irfz44n", "irlz44n", "logic level mosfet"],
  "switch": ["switch", "toggle switch"],
  "push-button": ["push button", "pushbutton", "button", "tactile"],
  "buzzer": ["buzzer", "piezo", "tone"],
  "voltage-regulator": ["lm7805", "7805", "regulator", "ams1117", "ldo"],
  "integrated-circuit": ["ic", "ne555", "555 timer", "74hc595", "shift register", "dip"],
  "op-amp": ["op-amp", "op amp", "opamp", "lm358", "lm741", "amplifier"],
  "logic-gates": ["logic gate", "nand", "74hc00", "and gate", "or gate", "inverter"],
  "crystal": ["crystal", "oscillator", "16 mhz"],
  "connectors": ["connector", "jumper", "header", "jst", "barrel jack"],
  "fuse": ["fuse", "ptc"],
  "battery": ["battery", "18650", "li-ion", "lipo", "9v battery"],
  "breadboard": ["breadboard"],
};

const BOARD_CONTEXT = ["arduino uno", "uno", "arduino", "esp32", "nano", "mega", "leonardo"];

function findEntry(message: string): KbEntry | null {
  const m = message.toLowerCase();
  let best: { entry: KbEntry; score: number } | null = null;
  for (const entry of kb()) {
    const names = new Set<string>([entry.name.toLowerCase(), entry.slug.replace(/-/g, " "), ...(ALIASES[entry.slug] ?? [])]);
    for (const n of names) {
      if (n.length < 2) continue;
      const re = new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`);
      if (re.test(m)) {
        const score = n.length + (entry.kind === "module" ? 2 : 0);
        if (!best || score > best.score) best = { entry, score };
      }
    }
  }
  return best?.entry ?? null;
}

/** Structured wiring guides for the most requested connections. Pin numbers follow the lessons in this platform. */
interface WiringGuide {
  component: string;
  board: string;
  rows: { pin: string; boardPin: string; purpose: string }[];
  voltage: string;
  extras: string[];
  notes: string[];
}
const GUIDES: Record<string, WiringGuide> = {
  dht11: {
    component: "DHT11 temperature & humidity sensor (3-pin module)",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power (3.3–5 V; check the module label)" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "DATA", boardPin: "D2 (any digital pin)", purpose: "Single-wire data signal" },
    ],
    voltage: "3.3–5 V for the module and the signal. For a bare 4-pin DHT11: pin order VCC, DATA, NC, GND, and add a 10 kΩ pull-up from DATA to VCC.",
    extras: ["10 kΩ pull-up resistor on DATA only for the bare 4-pin sensor (3-pin modules already have one)", "Optional 100 nF capacitor across VCC–GND"],
    notes: ["Not I2C. Use a digital pin with the DHT sensor library.", "Different DHT11 modules have different pin orders: check the labels on your module."],
  },
  dht22: {
    component: "DHT22 / AM2302 temperature & humidity sensor",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power (3.3–5 V)" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "DATA", boardPin: "D2 (any digital pin)", purpose: "Single-wire data signal" },
    ],
    voltage: "3.3–5 V. Bare part needs a 10 kΩ pull-up on DATA.",
    extras: ["10 kΩ pull-up from DATA to VCC for bare sensors", "100 nF decoupling capacitor (optional)"],
    notes: ["Use DHTTYPE DHT22 in the sketch and read at most every 2 seconds."],
  },
  "hc-sr04": {
    component: "HC-SR04 ultrasonic distance sensor",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power" },
      { pin: "TRIG", boardPin: "D9", purpose: "10 µs trigger pulse (output)" },
      { pin: "ECHO", boardPin: "D10", purpose: "Echo pulse input (measures time)" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
    ],
    voltage: "5 V supply and 5 V ECHO output. On an ESP32, divide ECHO with 1 kΩ (ECHO→pin) and 2 kΩ (pin→GND) to get about 3.3 V.",
    extras: ["For ESP32: 1 kΩ + 2 kΩ resistor divider on ECHO", "For ESP32 5 V supply: use the VIN/5V pin"],
    notes: ["Any two digital pins work; TRIG must be an output and ECHO an input.", "Distance (cm) = pulseIn(ECHO, HIGH) × 0.034 / 2."],
  },
  pir: {
    component: "HC-SR501 PIR motion sensor",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power (4.5–20 V)" },
      { pin: "OUT", boardPin: "D2", purpose: "Digital HIGH when motion is detected" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
    ],
    voltage: "5 V supply; OUT is 3.3 V logic, which also works with 5 V Arduino inputs and ESP32 inputs.",
    extras: [],
    notes: ["Allow about 60 s warm-up after power-on.", "Adjust the sensitivity and delay potentiometers on the module."],
  },
  ldr: {
    component: "LDR (GL5528 photoresistor)",
    board: "Arduino UNO",
    rows: [
      { pin: "LDR lead 1", boardPin: "5V", purpose: "High side of the voltage divider" },
      { pin: "LDR lead 2", boardPin: "A0 (and one end of a 10 kΩ resistor to GND)", purpose: "Middle of the divider — analog reading" },
      { pin: "10 kΩ resistor other end", boardPin: "GND", purpose: "Low side of the divider" },
    ],
    voltage: "Passive sensor; the divider works from 5 V or 3.3 V.",
    extras: ["10 kΩ fixed resistor as the divider's low side"],
    notes: ["With the LDR on the high side, the analog reading rises in darkness.", "Read with analogRead(A0)."],
  },
  "oled-ssd1306": {
    component: "OLED SSD1306 0.96\" 128×64 (I2C)",
    board: "Arduino UNO",
    rows: [
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "VCC", boardPin: "5V (module) or 3.3V", purpose: "Power (3.3–5 V on the module)" },
      { pin: "SDA", boardPin: "A4", purpose: "I2C data" },
      { pin: "SCL", boardPin: "A5", purpose: "I2C clock" },
    ],
    voltage: "3.3–5 V module. I2C address: 0x3C (sometimes 0x3D).",
    extras: ["Adafruit SSD1306 + Adafruit GFX libraries"],
    notes: ["On ESP32: SDA → GPIO21, SCL → GPIO22 by default.", "Run an I2C scanner if the display stays blank."],
  },
  "lcd1602-i2c": {
    component: "LCD 1602 with I2C backpack (PCF8574)",
    board: "Arduino UNO",
    rows: [
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "VCC", boardPin: "5V", purpose: "Power" },
      { pin: "SDA", boardPin: "A4", purpose: "I2C data" },
      { pin: "SCL", boardPin: "A5", purpose: "I2C clock" },
    ],
    voltage: "5 V. Typical I2C address: 0x27 or 0x3F.",
    extras: ["LiquidCrystal I2C library"],
    notes: ["Turn the contrast potentiometer on the backpack if the screen is blank."],
  },
  "relay-module": {
    component: "1-channel 5 V relay module",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power for the coil and driver" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "IN", boardPin: "D7", purpose: "Control signal (many modules are active LOW)" },
      { pin: "COM / NO", boardPin: "Load supply in series with the load", purpose: "Switches the load when the relay is on" },
    ],
    voltage: "5 V module. Coil current ≈ 70–90 mA (from the 5 V rail, not the GPIO). Contacts switch the load circuit; keep mains out of breadboards.",
    extras: ["Load on its own supply through COM and NO", "Proper enclosure for any voltage above 30 V"],
    notes: ["If the relay works backwards, your module is active LOW: LOW = on.", "Never run a motor through the relay coil pins or the Arduino 5 V pin."],
  },
  "servo-sg90": {
    component: "SG90 hobby servo",
    board: "Arduino UNO",
    rows: [
      { pin: "Signal (orange/yellow)", boardPin: "D9", purpose: "50 Hz control signal (Servo library)" },
      { pin: "VCC (red)", boardPin: "External 5 V supply", purpose: "Motor power (100–500 mA)" },
      { pin: "GND (brown/black)", boardPin: "GND (Arduino AND supply ground)", purpose: "Common ground" },
    ],
    voltage: "4.8–6 V supply. The signal is 3.3 V/5 V logic.",
    extras: ["Separate 5 V supply (for example 4×AA or a 5 V 2 A adapter)", "100–470 µF capacitor across the servo supply"],
    notes: ["Do not power a moving servo from the Arduino 5 V pin: the board may reset."],
  },
  "rfid-rc522": {
    component: "RFID RC522 module",
    board: "Arduino UNO",
    rows: [
      { pin: "3.3V", boardPin: "3.3V", purpose: "Power — 3.3 V ONLY" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "SDA / SS", boardPin: "D10", purpose: "SPI chip select" },
      { pin: "SCK", boardPin: "D13", purpose: "SPI clock" },
      { pin: "MOSI", boardPin: "D11", purpose: "SPI data in" },
      { pin: "MISO", boardPin: "D12", purpose: "SPI data out" },
      { pin: "RST", boardPin: "D9", purpose: "Reset" },
    ],
    voltage: "3.3 V supply and 3.3 V logic. Never connect the 3.3V pin to 5 V.",
    extras: ["MFRC522 library", "Optional external 3.3 V supply if the Arduino's 3.3 V pin is weak"],
    notes: ["Some 8-pin modules tolerate 5 V on VCC, but check your exact board. The safest is 3.3 V."],
  },
  mpu6050: {
    component: "MPU6050 (GY-521 module)",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V (GY-521 module) or 3.3V bare chip", purpose: "Power" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "SDA", boardPin: "A4", purpose: "I2C data" },
      { pin: "SCL", boardPin: "A5", purpose: "I2C clock" },
    ],
    voltage: "3.3 V chip; the GY-521 module has a regulator and level shifters so VCC can be 3.3–5 V. I2C address 0x68 (AD0 low).",
    extras: ["Adafruit MPU6050 library or Wire-based code (100 kHz I2C)"],
    notes: ["Calibrate gyro offsets at start-up (average readings at rest)."],
  },
  bmp180: {
    component: "BMP180 (GY-68 module)",
    board: "Arduino UNO",
    rows: [
      { pin: "VIN / VCC", boardPin: "5V (module) or 3.3V", purpose: "Power" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "SDA", boardPin: "A4", purpose: "I2C data" },
      { pin: "SCL", boardPin: "A5", purpose: "I2C clock" },
    ],
    voltage: "3.3 V chip; the GY-68 module works from 3.3–5 V. I2C address 0x77.",
    extras: ["Adafruit BMP085 library (supports BMP180)"],
    notes: ["Pressure is returned in pascals; divide by 100 for hPa."],
  },
  ds18b20: {
    component: "DS18B20 1-Wire temperature sensor",
    board: "Arduino UNO",
    rows: [
      { pin: "GND (black / left pin, flat side facing you)", boardPin: "GND", purpose: "Ground" },
      { pin: "DQ / DATA (yellow / middle pin)", boardPin: "D2", purpose: "1-Wire data" },
      { pin: "VDD (red / right pin)", boardPin: "5V", purpose: "Power (3.0–5.5 V)" },
    ],
    voltage: "3.0–5.5 V. A 4.7 kΩ pull-up from DATA to VCC is required.",
    extras: ["4.7 kΩ resistor between DATA and 5 V", "OneWire + DallasTemperature libraries"],
    notes: ["Waterproof probe wire colours: red = VDD, black = GND, yellow/white = DATA (verify with your probe)."],
  },
  mq135: {
    component: "MQ-135 air quality sensor module",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Heater power (≈ 150 mA)" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "AOUT", boardPin: "A0", purpose: "Analog gas reading" },
      { pin: "DOUT (if present)", boardPin: "D2 (optional)", purpose: "Digital threshold output from the comparator" },
    ],
    voltage: "5 V supply. AOUT can reach 5 V: use a 10 kΩ / 20 kΩ divider before an ESP32 pin.",
    extras: ["For ESP32: 10 kΩ series + 20 kΩ to GND on AOUT"],
    notes: ["Warm-up takes minutes for stable readings. Raw readings are not calibrated ppm values.", "Not a life-safety device."],
  },
  "esp32-devkit": {
    component: "ESP32 DevKit V1 (30-pin)",
    board: "ESP32",
    rows: [
      { pin: "Power", boardPin: "USB 5 V or VIN", purpose: "Power input (3.3 V logic regulator on board)" },
      { pin: "I2C SDA", boardPin: "GPIO 21", purpose: "Default I2C data" },
      { pin: "I2C SCL", boardPin: "GPIO 22", purpose: "Default I2C clock" },
      { pin: "Analog inputs", boardPin: "GPIO 32–39 (e.g. 34, 35)", purpose: "ADC inputs; 34–39 are input only" },
      { pin: "UART0", boardPin: "GPIO 1 (TX), GPIO 3 (RX)", purpose: "USB serial — avoid for other parts" },
    ],
    voltage: "3.3 V logic, NOT 5 V tolerant. Use a divider or level shifter for 5 V signals. Avoid GPIO 6–11 (flash).",
    extras: ["Level shifter or resistor divider for any 5 V sensor output", "A data-capable USB cable and the CP210x/CH340 driver for uploads"],
    notes: ["In the Arduino IDE select board 'ESP32 Dev Module' and use Serial at 115200 baud."],
  },
  "soil-moisture": {
    component: "Soil moisture sensor (FC-28 type module)",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V (or a digital pin for on-demand power)", purpose: "Power" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "A0 / AOUT", boardPin: "A0", purpose: "Analog moisture reading" },
    ],
    voltage: "3.3–5 V module. The analog output is a voltage between 0 and the supply.",
    extras: ["Optional: power VCC from D7 and switch it on only while reading to reduce corrosion"],
    notes: ["Calibrate dry and wet readings in your own soil. Capacitive sensors last longer than resistive probes."],
  },
  "flame-sensor": {
    component: "Flame sensor module (KY-026)",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "A0", boardPin: "A0", purpose: "Analog IR reading (falls near a flame)" },
      { pin: "D0", boardPin: "D2 (optional)", purpose: "Digital flame trigger (LOW = flame)" },
    ],
    voltage: "3.3–5 V module.",
    extras: [],
    notes: ["Adjust the potentiometer for the D0 threshold. Sunlight contains IR and can cause false triggers."],
  },
  "ir-sensor": {
    component: "IR obstacle / line sensor module (FC-51)",
    board: "Arduino UNO",
    rows: [
      { pin: "VCC", boardPin: "5V", purpose: "Power" },
      { pin: "GND", boardPin: "GND", purpose: "Ground" },
      { pin: "OUT", boardPin: "D2", purpose: "Digital output (threshold by potentiometer)" },
    ],
    voltage: "3.3–5 V module; OUT is a logic level near the supply voltage.",
    extras: [],
    notes: ["Adjust the potentiometer so the on-board LED changes state on your surface."],
  },
  "buzzer": {
    component: "Passive buzzer (5 V)",
    board: "Arduino UNO",
    rows: [
      { pin: "+", boardPin: "D8", purpose: "Tone signal" },
      { pin: "−", boardPin: "GND", purpose: "Ground" },
    ],
    voltage: "5 V buzzer. If it draws more than about 20 mA, drive it with an NPN transistor.",
    extras: ["NPN transistor + 1 kΩ base resistor + flyback diode if the buzzer is loud or the pin gets warm"],
    notes: ["Use tone(8, frequency) for a passive buzzer; use digitalWrite(8, HIGH) for an active buzzer."],
  },
  "led": {
    component: "LED (5 mm)",
    board: "Arduino UNO",
    rows: [
      { pin: "Anode (long leg, +)", boardPin: "D9 through a 220 Ω resistor", purpose: "Drive signal" },
      { pin: "Cathode (short leg, flat side)", boardPin: "GND", purpose: "Return path" },
    ],
    voltage: "Forward voltage ≈ 2.0 V (red/green/yellow), ≈ 3.0–3.2 V (blue/white). Never connect an LED directly across 5 V.",
    extras: ["220 Ω – 330 Ω series resistor (5 V red/green); 150 Ω for a 3.3 V blue LED if you accept a lower current"],
    notes: ["Pin 13 also drives the on-board LED."],
  },
  "push-button": {
    component: "Push button (4-pin tactile)",
    board: "Arduino UNO",
    rows: [
      { pin: "Terminal pair 1 (one leg)", boardPin: "D2", purpose: "Input with internal pull-up" },
      { pin: "Terminal pair 2 (diagonally opposite leg)", boardPin: "GND", purpose: "Pulls the pin LOW when pressed" },
    ],
    voltage: "Logic-level only (use 5 V or 3.3 V with INPUT_PULLUP).",
    extras: ["No resistor needed with INPUT_PULLUP; optional 50 ms software debounce"],
    notes: ["The 4-pin package has two internally connected pairs. Using two pins that are already connected makes the button read pressed all the time."],
  },
  "transistor-bjt": {
    component: "NPN transistor as a low-side switch (BC547 / 2N2222A)",
    board: "Arduino UNO",
    rows: [
      { pin: "Base", boardPin: "D7 through a 1 kΩ resistor", purpose: "Control current" },
      { pin: "Emitter", boardPin: "GND", purpose: "Return path (NPN low-side switch)" },
      { pin: "Collector", boardPin: "Load negative side (load positive to 5 V/12 V)", purpose: "Switches the load current" },
    ],
    voltage: "Base drive 3.3–5 V through a resistor. Collector-emitter must stay within the transistor's rating (BC547: 100 mA, 45 V).",
    extras: ["1 kΩ base resistor", "Flyback diode across relay coils and motors (1N4007, band toward +)"],
    notes: ["Pin order varies: BC547 in TO-92 is C–B–E with the flat side toward you; 2N2222A is E–B–C. Check your part's datasheet."],
  },
  "mosfet": {
    component: "N-channel MOSFET as a switch (IRLZ44N logic-level)",
    board: "Arduino UNO",
    rows: [
      { pin: "Gate", boardPin: "D9 through a 100 Ω resistor (plus 10 kΩ from gate to GND)", purpose: "Control voltage" },
      { pin: "Source", boardPin: "GND", purpose: "Return path" },
      { pin: "Drain", boardPin: "Load negative side (load positive to its own supply)", purpose: "Switches the load current" },
    ],
    voltage: "Use a logic-level MOSFET (IRLZ44N/AO3400) for 3.3–5 V gate drive. IRFZ44N needs about 10 V on the gate to fully turn on.",
    extras: ["100 Ω gate resistor", "10 kΩ gate pull-down", "Flyback diode across motors (1N4007 or Schottky)"],
    notes: ["Connect the load supply GND and the Arduino GND together."],
  },
};

function wiringFor(message: string): { slug: string; guide: WiringGuide; entry?: KbEntry } | null {
  const m = message.toLowerCase();
  const wantsWiring = /\b(connect|wire|wiring|pinout|which pin|pins?|hook up|interface)\b/.test(m);
  if (!wantsWiring && !/\bhow (do|to) .*(connect|wire)/.test(m)) return null;
  const entry = findEntry(message);
  if (!entry) return null;
  const guide = GUIDES[entry.slug];
  if (!guide) return null;
  return { slug: entry.slug, guide, entry };
}

function guideToMarkdown(g: WiringGuide, notes: string[]): string {
  const lines = [
    `**Component:** ${g.component}`,
    `**Board:** ${g.board}`,
    "",
    "| Component pin | Board pin | Purpose |",
    "| --- | --- | --- |",
    ...g.rows.map((r) => `| ${r.pin} | ${r.boardPin} | ${r.purpose} |`),
    "",
    `**Voltage compatibility:** ${g.voltage}`,
    "",
    `**Required additional components:** ${g.extras.length ? g.extras.join("; ") : "None for the basic connection (check the notes)."}`,
    "",
    "**Explanation:** " + notes.join(" "),
  ];
  return lines.join("\n");
}

function searchLessons(message: string): { title: string; id: number; summary: string }[] {
  const words = message.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !["what", "does", "this", "that", "work", "works", "with", "from", "have", "code", "arduino", "please", "explain", "about", "which", "when", "where", "why"].includes(w));
  if (words.length === 0) return [];
  const rows = all<any>("SELECT id, title, summary FROM lessons WHERE published = 1");
  const scored = rows
    .map((r) => {
      const t = `${r.title} ${r.summary}`.toLowerCase();
      return { ...r, score: words.reduce((s, w) => s + (t.includes(w) ? 1 : 0), 0) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return scored;
}

function offlineAnswer(message: string): { answer: string; wiring?: any; sources: { title: string; kind: string; slug: string }[] } {
  const m = message.toLowerCase().trim();
  const sources: { title: string; kind: string; slug: string }[] = [];

  const lower = m;
  if (/(smoke|burning|smell|too hot|melting)/.test(lower)) {
    return {
      answer:
        "**Stop and disconnect power first.** Do not touch hot parts.\n\nThen check the usual causes:\n- A short circuit between 5 V and GND (or supply and GND).\n- A component drawing more current than its rating (LED without resistor, motor from the Arduino 5 V pin, wrong resistor power rating).\n- Reversed polarity on a polarised part (electrolytic capacitor, diode, module).\n\nAfter it cools, check the circuit with a multimeter in continuity mode and rebuild it in the Circuit Lab to see the validation messages. If you tell me which part got hot, I can narrow it down.\n\n*Safety note: this is general guidance, not a hardware inspection.*",
      sources: [{ title: "Basic Electrical Safety", kind: "lesson", slug: "electronics-fundamentals" }],
    };
  }

  if (/\b(compiler? error|error message|not compile|compile error|does not compile|won't compile|syntax error)\b/.test(lower)) {
    return {
      answer:
        "To explain a compiler error I need the exact text. Please paste the **first** error lines from the IDE console, for example:\n\n`sketch.ino:12:5: error: expected ';' before '}' token`\n\nThe most common Arduino compile errors are:\n- **expected ';'** — a missing semicolon on the line before the reported line.\n- **'x' was not declared in this scope** — a variable is used before it is declared, or a typo in its name (C++ is case-sensitive).\n- **expected '}' at end of input** — a missing closing brace.\n- **No such file or directory** — a library is not installed (`#include <...>`).\n- **too few arguments to function** — a function call is missing a parameter.\n\nPaste the error text here and I will explain that specific message. The Troubleshooting Centre also has a guided path for compilation errors.",
      sources: [{ title: "Troubleshooting: Code compilation errors", kind: "troubleshooting", slug: "compile-errors" }],
    };
  }

  // Wiring question
  const w = wiringFor(message);
  if (w) {
    const extraNotes = [w.guide.notes.join(" "), w.entry?.data?.wiring ? `Lesson wiring: ${w.entry.data.wiring}` : ""].filter(Boolean);
    sources.push({ title: w.guide.component, kind: "component", slug: w.slug });
    return {
      answer: guideToMarkdown(w.guide, extraNotes) + "\n\n*If your module has different pin labels, tell me the exact module or board name — pinouts differ between modules.*",
      wiring: w.guide,
      sources,
    };
  }

  // Knowledge base entry explanation
  const entry = findEntry(message);
  if (entry) {
    sources.push({ title: entry.name, kind: entry.kind === "module" ? "module" : "component", slug: entry.slug });
    const d = entry.data;
    const parts: string[] = [];
    if (d.what) {
      parts.push(`**${entry.name}**\n\n${d.what}\n\n**Why it is used:** ${d.why}\n\n**How it works:** ${d.how}`);
      if (d.inside) parts.push(`**Inside:** ${d.inside}`);
      if (d.pins?.length) parts.push("**Pins:**\n" + d.pins.map((p: any) => `- ${p.name}: ${p.role}`).join("\n"));
      if (d.voltage) parts.push(`**Voltage:** ${d.voltage}`);
      if (d.mistakes?.length) parts.push("**Common mistakes:**\n" + d.mistakes.slice(0, 4).map((x: string) => `- ${x}`).join("\n"));
      if (d.wiring) parts.push(`**Wiring:** ${d.wiring}`);
      if (d.exampleCode) parts.push("```arduino\n" + d.exampleCode + "\n```");
    } else {
      parts.push(`**${entry.name}**\n\n${d.description ?? d.what ?? ""}`);
      if (d.interface) parts.push(`**Interface:** ${d.interface}`);
      if (d.voltage) parts.push(`**Voltage:** ${d.voltage}`);
      if (d.specs) parts.push("**Key specifications:**\n" + Object.entries(d.specs).map(([k, v]) => `- ${k}: ${v}`).join("\n"));
    }
    parts.push(`\nFull details (including datasheet link) are on the Component page: **/components/${entry.slug}**.`);
    return { answer: parts.join("\n\n"), sources };
  }

  // Topic keywords
  if (/\b(gpio|general purpose input)\b/.test(lower)) {
    return {
      answer: "**GPIO** means General Purpose Input/Output: a pin on the microcontroller that software can configure as an input (read a voltage or a button) or an output (drive an LED, a relay driver, a signal).\n\nOn the Arduino UNO, `pinMode(pin, OUTPUT)` makes a pin an output and `digitalWrite(pin, HIGH/LOW)` sets 5 V or 0 V. `pinMode(pin, INPUT_PULLUP)` makes it an input with an internal pull-up resistor.\n\nGood to know:\n- A UNO pin can source about 20 mA (40 mA absolute maximum).\n- PWM pins (3, 5, 6, 9, 10, 11) can use `analogWrite()`.\n- ESP32 GPIOs are 3.3 V only and are not 5 V tolerant.",
      sources: [{ title: "Arduino UNO Pins and Power", kind: "lesson", slug: "arduino-fundamentals" }],
    };
  }
  if (/\b(ohms? law|voltage divider)\b/.test(lower)) {
    return { answer: "**Ohm's law:** V = I × R, so I = V / R and R = V / I. Power is P = V × I = I²R.\n\n**Voltage divider:** two resistors in series across a voltage. The middle point is Vout = Vin × R2 / (R1 + R2), where R2 is the resistor from OUT to GND. It is used to scale sensor signals and to bring 5 V down to 3.3 V (for example 1 kΩ in series and 2 kΩ to GND gives 5 × 2/3 ≈ 3.3 V).\n\nRemember: a divider is only accurate if the load at OUT is much higher resistance than R2.", sources: [{ title: "Ohm's Law and Power", kind: "lesson", slug: "electronics-fundamentals" }] };
  }
  if (/\b(pwm)\b/.test(lower)) {
    return { answer: "**PWM (Pulse Width Modulation)** switches a pin between HIGH and LOW very fast and varies the fraction of time it is HIGH (the duty cycle).\n\nOn the Arduino UNO: `analogWrite(pin, 0..255)` on pins 3, 5, 6, 9, 10, 11. Average voltage ≈ 5 V × value / 255. It is used for LED brightness and DC motor speed. It is not a true analog voltage — an RC low-pass filter can smooth it.\n\nThe ESP32 also has PWM (LEDC) on most pins and two true DAC outputs (GPIO 25 and 26).", sources: [{ title: "Analog Input and PWM Output", kind: "lesson", slug: "arduino-fundamentals" }] };
  }
  if (/\b(i2c|spi|uart|serial)\b/.test(lower) && /\b(difference|compare|vs|versus|which|when)\b/.test(lower)) {
    return { answer: "**Quick comparison**\n\n| | UART | I2C | SPI |\n| --- | --- | --- | --- |\n| Wires | TX, RX (2) | SDA, SCL (2) | SCK, MOSI, MISO, CS (4) |\n| Devices | 2 (point to point) | Many, addressed | Many, one CS pin each |\n| Speed | 9600–115200 baud typical | 100–400 kHz | MHz |\n| UNO pins | D0/D1 (USB serial) | A4 SDA, A5 SCL | D11 MOSI, D12 MISO, D13 SCK, D10 CS |\n| Examples | GPS, Bluetooth | OLED, LCD backpack, MPU6050, BMP180 | RC522 RFID, SD card |\n\nChoose UART for 2 devices and longer cables, I2C for many slow sensors on 2 wires, SPI for fast devices like SD cards and displays.", sources: [{ title: "Sensor Interfaces", kind: "lesson", slug: "sensors-and-actuators" }] };
  }

  const lessons = searchLessons(message);
  if (lessons.length > 0) {
    const l = lessons[0];
    sources.push(...lessons.map((x) => ({ title: x.title, kind: "lesson" as const, slug: String(x.id) })));
    return {
      answer: `I found related lessons in the curriculum.\n\n**${l.title}** — ${l.summary}\n\n${lessons.slice(1).map((x) => `- **${x.title}** — ${x.summary}`).join("\n")}\n\nOpen the lesson from the Courses page, or ask a more specific question (for example "how do I connect a DHT11 to an Arduino UNO" or "explain analogWrite").\n\n*This answer comes from the offline knowledge base. An LLM key can be configured on the server for free-form questions.*`,
      sources,
    };
  }

  return {
    answer:
      "I can help with Arduino, electronics, components, sensors, circuits, code and projects. In this offline mode I answer from the platform's knowledge base. Try asking:\n\n- \"How do I connect a DHT11 to an Arduino UNO?\"\n- \"How does an LDR work?\"\n- \"What is the difference between I2C and SPI?\"\n- \"Why is my LED not lighting?\"\n- \"What is GPIO?\"\n\nFor line-by-line code help, open the **Code Lab** and use **Explain line**. For guided debugging, open the **Troubleshooting Centre**.\n\n*The server is running the offline knowledge-base mode. Set LLM_API_KEY on the server to enable free-form AI answers.*",
    sources: [],
  };
}

export async function aiAsk(message: string, history: { role: "user" | "assistant"; content: string }[] = []) {
  const mode = aiMode();
  if (mode === "llm") {
    try {
      const messages: { role: "system" | "user" | "assistant"; content: string }[] = [{ role: "system", content: SYSTEM_PROMPT + "\n\nKnowledge base index (names only): " + kb().map((k) => k.name).join(", ") }];
      for (const h of history.slice(-6)) messages.push({ role: h.role, content: String(h.content).slice(0, 4000) });
      messages.push({ role: "user", content: message });
      const answer = await callLLM(messages);
      const entry = findEntry(message);
      return { answer, mode, sources: entry ? [{ title: entry.name, kind: entry.kind === "module" ? "module" : "component", slug: entry.slug }] : [] };
    } catch (e) {
      const fallback = offlineAnswer(message);
      return { ...fallback, mode: "offline", note: "The AI service could not be reached, so this answer comes from the offline knowledge base." };
    }
  }
  return { ...offlineAnswer(message), mode: "offline" };
}

// ---------------------------------------------------------------------------
// Code explanation (offline static analysis + optional LLM)
// ---------------------------------------------------------------------------
interface LineRule {
  re: RegExp;
  fn: string;
  what: string;
  why: string;
  whatIf: string;
}

const LINE_RULES: LineRule[] = [
  { re: /^\s*#include\s*[<"]([^>"]+)[>"]/, fn: "#include <library>", what: "Includes the header file of a library so its functions and classes can be used.", why: "The library code (for example Servo or DHT) must be declared before you call it.", whatIf: "If you remove it, the compiler reports that the library's names are not declared. If the library is not installed, the compiler reports 'No such file or directory'." },
  { re: /^\s*#define\s+(\w+)\s+(.+)/, fn: "#define", what: "Defines a name that the preprocessor replaces with the given text everywhere in the file.", why: "It gives a readable name to a constant value or option, with no RAM cost.", whatIf: "Changing it changes every place the name is used. Removing it causes 'not declared' errors wherever the name appears." },
  { re: /\bconst\s+(int|float|long|byte|char|bool)\s+(\w+)\s*=\s*([^;]+);/, fn: "const declaration", what: "Declares a named constant and stores its value in flash, not SRAM.", why: "Pin numbers and limits stay readable and cannot be changed by accident.", whatIf: "Changing the value changes the pin or limit used by every statement that refers to this name. Trying to assign to it later is a compile error." },
  { re: /^\s*void\s+setup\s*\(\s*\)/, fn: "setup()", what: "Defines the setup function. It runs once after power-on or reset.", why: "Pins, Serial and libraries are configured here before the repeating code starts.", whatIf: "Code placed here runs only once. If you put blinking logic here, it runs a single time and then stops." },
  { re: /^\s*void\s+loop\s*\(\s*\)/, fn: "loop()", what: "Defines the main function that Arduino calls again and again while the board is powered.", why: "It holds the behaviour that should repeat continuously.", whatIf: "Slow or blocking code here (long delay()) makes the whole sketch unresponsive. Use millis() for multiple tasks." },
  { re: /^\s*void\s+(\w+)\s*\(([^)]*)\)/, fn: "user-defined function", what: "Defines your own function that groups a block of code under a name.", why: "Functions avoid repeating code and make loop() easier to read.", whatIf: "Changing the parameter list means every call must pass matching values. Forgetting to call the function means its code never runs." },
  { re: /\bpinMode\s*\(\s*([^,]+),\s*([^)]+)\)/, fn: "pinMode(pin, mode)", what: "Configures a pin as INPUT, OUTPUT or INPUT_PULLUP.", why: "An output must be configured before driving a load; an input should have a defined level (a pull-up) to avoid floating readings.", whatIf: "If you forget OUTPUT, digitalWrite has no effect and the LED stays off. If you change to INPUT, the pin becomes high-impedance and cannot supply current." },
  { re: /\bdigitalWrite\s*\(\s*([^,]+),\s*([^)]+)\)/, fn: "digitalWrite(pin, value)", what: "Sets a digital output pin HIGH (5 V on UNO) or LOW (0 V).", why: "This is how the sketch switches an LED, relay driver, buzzer transistor, or other digital input.", whatIf: "Swapping HIGH and LOW inverts the output. Writing to an INPUT pin only enables or disables its pull-up resistor instead of driving it." },
  { re: /\bdigitalRead\s*\(\s*([^)]+)\)/, fn: "digitalRead(pin)", what: "Reads a digital pin and returns HIGH or LOW.", why: "It reads buttons, switches, PIR output, and other digital sensors.", whatIf: "Reading a floating input gives random results: enable INPUT_PULLUP or add a resistor. Reading a pin configured as OUTPUT returns the driven level." },
  { re: /\banalogRead\s*\(\s*([^)]+)\)/, fn: "analogRead(pin)", what: "Reads an analog pin (A0–A5 on the UNO) and returns 0–1023 (10-bit) for 0–5 V.", why: "Analog sensors (LDR, thermistor, potentiometer, soil, gas) output a voltage that must be digitised.", whatIf: "Reading a digital pin number instead of an analog pin reads the wrong input. On an ESP32 the range is 0–4095 and the maximum is 3.3 V." },
  { re: /\banalogWrite\s*\(\s*([^,]+),\s*([^)]+)\)/, fn: "analogWrite(pin, value)", what: "Outputs a PWM signal on pins 3, 5, 6, 9, 10, 11 with a duty cycle from 0 to 255.", why: "PWM dims LEDs and controls motor speed.", whatIf: "On a non-PWM pin, analogWrite acts like digitalWrite (HIGH if value ≥ 128). Remember the value range is 0–255, not 0–1023." },
  { re: /\bdelayMicroseconds\s*\(/, fn: "delayMicroseconds(µs)", what: "Pauses the sketch for a number of microseconds (millionths of a second).", why: "Very short, accurate waits such as the 10 µs trigger pulse of the HC-SR04.", whatIf: "Too long a value can exceed the function's accurate range (about 16383 µs on AVR). It still blocks the sketch." },
  { re: /\bdelay\s*\(\s*([^)]+)\)/, fn: "delay(ms)", what: "Pauses the sketch for the given number of milliseconds.", why: "Simple timing for blinking and sequences.", whatIf: "The board does nothing else during the delay — buttons are not read and other tasks freeze. The value in ms: delay(1000) is one second." },
  { re: /\bmillis\s*\(\s*\)/, fn: "millis()", what: "Returns the number of milliseconds since the board started, as an unsigned long.", why: "It lets you measure elapsed time without blocking, so several tasks can run at once.", whatIf: "If the result is stored in an int, it overflows after about 32 seconds. Compare with unsigned subtraction: millis() - last >= interval." },
  { re: /\bSerial\.begin\s*\(\s*([^)]+)\)/, fn: "Serial.begin(baud)", what: "Starts serial communication at the given baud rate (bits per second).", why: "The Serial Monitor and Plotter must use the same baud rate.", whatIf: "If the monitor uses a different rate, the text appears garbled. On the ESP32 the usual rate is 115200; on the UNO 9600." },
  { re: /\bSerial\.print(ln)?\s*\((.*)\)/, fn: "Serial.print() / println()", what: "Sends a value as text to the Serial Monitor (println adds a new line).", why: "It is the main debugging output: you can see sensor values and program state.", whatIf: "Removing it removes the printed line. For a float you can pass a second argument for decimal places, e.g. Serial.println(t, 2). Printing inside an interrupt routine can hang." },
  { re: /\bSerial\.available\s*\(\s*\)/, fn: "Serial.available()", what: "Returns how many bytes are waiting in the serial receive buffer.", why: "You should only read when data exists.", whatIf: "Calling Serial.read() without checking returns −1 when the buffer is empty." },
  { re: /\bSerial\.read\s*\(\s*\)/, fn: "Serial.read()", what: "Reads and removes one byte from the serial receive buffer (returns −1 if empty).", why: "Reads commands typed in the Serial Monitor or data from another device.", whatIf: "The result is a character code: '1' is 49, not 1. Use Serial.parseInt() for numbers." },
  { re: /\btone\s*\(\s*([^,)]+),\s*([^,)]+)/, fn: "tone(pin, frequency)", what: "Generates a square wave at the given frequency (Hz) on the pin.", why: "It plays a pitch on a passive buzzer.", whatIf: "Removing it leaves the buzzer silent. tone() uses a hardware timer: on AVR it affects PWM on pins 3 and 11. use noTone(pin) to stop." },
  { re: /\bnoTone\s*\(/, fn: "noTone(pin)", what: "Stops the tone generated on the pin.", why: "It silences a passive buzzer after playing a sound.", whatIf: "Without it the last tone keeps playing (or continues for the optional duration given to tone())." },
  { re: /\battachInterrupt\s*\(/, fn: "attachInterrupt()", what: "Attaches an interrupt service routine to an external interrupt pin (2 or 3 on the UNO).", why: "It reacts to an event immediately without polling.", whatIf: "Without it the event is only noticed when loop() next checks the pin. The ISR must be very short and shared variables must be volatile." },
  { re: /\bmap\s*\(\s*([^)]+)\)/, fn: "map(value, fromLow, fromHigh, toLow, toHigh)", what: "Rescales a number from one range to another using integer maths.", why: "It converts a 0–1023 analog reading into a 0–255 PWM value, for example.", whatIf: "map() uses integer maths and does not clamp: values outside the input range give results outside the output range, so follow it with constrain()." },
  { re: /\bconstrain\s*\(\s*([^)]+)\)/, fn: "constrain(x, low, high)", what: "Limits a value to the range low..high.", why: "It keeps PWM or servo values inside their valid limits.", whatIf: "Without it an out-of-range value can be passed to analogWrite or Servo.write()." },
  { re: /\bWire\.(begin|beginTransmission|endTransmission|requestFrom|read|write)\s*\(([^)]*)\)/, fn: "Wire (I2C)", what: "Uses the I2C bus: start it, address a device, write register or data bytes, and read bytes back.", why: "OLEDs, LCD backpacks, MPU6050, BMP180 and many sensors talk over I2C.", whatIf: "Forgetting Wire.begin() in setup() means no communication. On the UNO SDA is A4 and SCL is A5." },
  { re: /\bSerial\.println\s*\(\s*(F\()?"/, fn: "Serial.println(\"text\")", what: "Prints a text message followed by a new line.", why: "It reports program state, results and errors to the Serial Monitor.", whatIf: "Removing it removes that message. Wrap long constant strings in F(\"...\") to keep them in flash instead of SRAM." },
  { re: /\b(if|else if)\s*\(/, fn: "if / else if", what: "Runs the following block only when the condition is true.", why: "It makes decisions, for example reacting to a sensor threshold or a button state.", whatIf: "A common bug is using '=' (assignment) instead of '==' (comparison). Changing the condition changes when the block runs." },
  { re: /\bfor\s*\(\s*(int\s+)?(\w+)\s*=\s*([^;]+);\s*([^;]+);\s*([^)]+)\)/, fn: "for loop", what: "Repeats a block a fixed number of times: initialise, test the condition, update.", why: "It is used to step through pins, arrays and sequences without repeating code.", whatIf: "A wrong condition (e.g. <= when you meant <) runs the loop one extra time. An off-by-one index can read or write past the end of an array." },
    { re: /\bwhile\s*\(/, fn: "while loop", what: "Repeats a block while the condition stays true.", why: "It waits for something (a connection, a button, a value) when the number of passes is not known.", whatIf: "If the condition never becomes false the sketch hangs. Always make sure the condition can change inside the loop." },
  { re: /\breturn\b/, fn: "return", what: "Ends the current function and optionally sends a value back to the caller.", why: "It sends a computed result (e.g. a distance or a temperature) to the code that called the function.", whatIf: "In a non-void function every path must return a value, otherwise the compiler warns or errors. In loop(), return just ends this pass." },
  { re: /^\s*\/\//, fn: "comment", what: "A comment: the compiler ignores everything after // on this line.", why: "It documents what the code does for the next person reading it (including future you).", whatIf: "Comments have no effect on behaviour." },
];

const CODE_NOTES: { id: string; re: RegExp; text: string }[] = [
  { id: "assign-in-if", re: /\bif\s*\([^=]*[^=!<>]=[^=][^)]*\)/, text: "Possible bug: a single '=' appears inside an if condition. '=' assigns a value; use '==' to compare." },
  { id: "delay-in-isr", re: /ISR\s*\(|attachInterrupt/, text: "Interrupt tip: keep ISRs short. Do not call delay() or Serial inside them — set a volatile flag and handle it in loop()." },
  { id: "int-millis", re: /int\s+\w*millis|int\s+last\w*\s*=\s*0[\s\S]*millis\(\)/, text: "Timing tip: store millis() values in unsigned long, not int (an int overflows after about 32 s on AVR)." },
  { id: "missing-begin", re: /\bSerial\.(print|println|read|available)\b/, text: "" },
  { id: "micros-range", re: /delayMicroseconds\s*\(\s*(\d{5,})\s*\)/, text: "delayMicroseconds() is only accurate up to about 16383 µs on AVR. Use delay() for longer waits." },
  { id: "string-class", re: /\bString\s+\w+/, text: "Memory tip: the String class allocates dynamic memory and can fragment the UNO's 2 KB SRAM in long-running sketches. Prefer char buffers with snprintf()." },
  { id: "no-setup-loop", re: /^(?![\s\S]*void\s+setup\s*\()[\s\S]*$/, text: "No setup() function was found. Every Arduino sketch needs setup() and loop()." },
];

export interface CodeExplanationLine {
  line: number;
  code: string;
  fn: string;
  what: string;
  why: string;
  whatIf: string;
}

/** Heuristic static explanation of Arduino code: recognises the lines that call known Arduino functions. */
export function explainCodeOffline(code: string, targetLine?: number) {
  const lines = code.replace(/\r/g, "").split("\n");
  const out: CodeExplanationLine[] = [];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line === "{" || line === "}") return;
    if (targetLine !== undefined && i + 1 !== targetLine) return;
    // Skip comments and pure declarations of variables we don't recognise
    for (const rule of LINE_RULES) {
      const m = raw.match(rule.re);
      if (!m) continue;
      let what = rule.what;
      let whatIf = rule.whatIf;
      // Fill in details for simple, well-known calls
      if (rule.fn === "pinMode(pin, mode)" && m[1] && m[2]) {
        const mode = m[2].trim();
        what = `Configures pin ${m[1].trim()} as ${mode}.`;
        if (mode === "OUTPUT") whatIf = "With OUTPUT the pin can source or sink current (about 20 mA recommended on the UNO). Changing it to INPUT makes it high-impedance so it cannot drive a load.";
        if (mode === "INPUT_PULLUP") whatIf = "INPUT_PULLUP enables an internal pull-up of about 20–50 kΩ, so the pin reads HIGH when nothing pulls it to GND. Without it the input floats.";
      }
      if (rule.fn === "digitalWrite(pin, value)" && m[1] && m[2]) {
        what = `Writes ${m[2].trim()} to pin ${m[1].trim()}: ${m[2].trim() === "HIGH" ? "5 V on UNO (the LED/output turns on)" : m[2].trim() === "LOW" ? "0 V (the LED/output turns off)" : "the given logic level"}.`;
      }
      if (rule.fn === "digitalRead(pin)" && m[1]) what = `Reads the logic level on pin ${m[1].trim()} and returns HIGH or LOW.`;
      if (rule.fn === "analogRead(pin)" && m[1]) what = `Reads the analog voltage on pin ${m[1].trim()} and returns a number from 0 to 1023 (0–5 V on the UNO).`;
      if (rule.fn === "analogWrite(pin, value)" && m[1] && m[2]) what = `Outputs a PWM signal on pin ${m[1].trim()} with duty cycle ${m[2].trim()} of 255 (≈ ${Math.round((Number(m[2].trim()) / 255) * 100) || "?"}% on time when the value is a constant).`;
      if (rule.fn === "delay(ms)" && m[1]) what = `Pauses the whole sketch for ${m[1].trim()} milliseconds before continuing.`;
      if (rule.fn === "Serial.begin(baud)" && m[1]) what = `Starts serial communication at ${m[1].trim()} baud. The Serial Monitor must use the same rate.`;
      if (rule.fn === "map(value, fromLow, fromHigh, toLow, toHigh)" && m[1]) {
        const args = m[1].split(",").map((s: string) => s.trim());
        if (args.length === 5) what = `Rescales ${args[0]} from the range ${args[1]}–${args[2]} into the range ${args[3]}–${args[4]} (integer maths, no clamping).`;
      }
      out.push({ line: i + 1, code: line, fn: rule.fn, what, why: rule.why, whatIf });
      return;
    }
    // Generic declaration / assignment
    const decl = raw.match(/^\s*(int|float|long|unsigned long|byte|bool|boolean|char|String|const\s+int|Servo|[A-Z]\w+)\s+(\w+)\s*(=\s*(.+))?;/);
    if (decl) {
      const text = decl[4] ? `Declares the variable "${decl[2]}" of type ${decl[1].replace("const ", "")} and gives it the value ${decl[4]}.` : `Declares the variable "${decl[2]}" of type ${decl[1].replace("const ", "")} without a value.`;
      if (targetLine !== undefined || LINE_RULES.length) {
        // only include generic lines when explaining one specific line
        if (targetLine !== undefined) out.push({ line: i + 1, code: line, fn: "variable declaration", what: text, why: "Variables store values that the program reads and changes while it runs.", whatIf: "Changing the type can change the range of values (for example int overflows at 32767 on the UNO while long does not). Changing the initial value changes the program's starting state." });
      }
    }
  });

  // Only include rules that matched in the whole-code view; skip generic assignments there.
  const notes: string[] = [];
  if (/Serial\.(print|println|read|available)\b/.test(code) && !/Serial\.begin\s*\(/.test(code)) {
    notes.push("Serial is used but Serial.begin() was not found. Serial output does not work until Serial.begin() has been called in setup().");
  }
  for (const n of CODE_NOTES) {
    if (n.id === "missing-begin" || n.id === "no-setup-loop") continue;
    if (n.re.test(code)) notes.push(n.text);
  }
  if (!/void\s+setup\s*\(/.test(code) || !/void\s+loop\s*\(/.test(code)) notes.push("An Arduino sketch needs both void setup() and void loop(). One of them is missing.");
  // Tools / libraries used
  const libs = [...code.matchAll(/^\s*#include\s*[<"]([^>"]+)[>"]/gm)].map((m) => m[1]);
  const fns = [...new Set(out.map((o) => o.fn))];

  const summary =
    targetLine !== undefined
      ? out[0]
        ? `Line ${targetLine}: ${out[0].what}`
        : `Line ${targetLine} does not call a recognised Arduino function. It may be a declaration, part of an expression, a comment, or a brace.`
      : `This sketch has about ${lines.length} lines. ${out.length} line(s) call recognised Arduino functions: ${fns.join(", ") || "none"}.` + (libs.length ? ` Libraries included: ${libs.join(", ")}.` : "");

  return { mode: "offline" as const, summary, lines: out, notes, libraries: libs, functions: fns };
}

export async function explainCode(code: string, targetLine?: number) {
  if (aiMode() === "llm") {
    try {
      const snippet = targetLine !== undefined ? `Explain line ${targetLine} of this Arduino sketch. Give: what the line does, why it is required, what happens if it changes, and which Arduino function is involved.\n\n\`\`\`cpp\n${code.slice(0, 6000)}\n\`\`\`` : `Explain this Arduino sketch line by line for a beginner. For each important line say what it does, why it is required, what happens if it changes, and which Arduino function is involved.\n\n\`\`\`cpp\n${code.slice(0, 6000)}\n\`\`\``;
      const text = await callLLM([{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: snippet }]);
      return { mode: "llm" as const, summary: text, lines: [], notes: [], libraries: [], functions: [] };
    } catch {
      return explainCodeOffline(code, targetLine);
    }
  }
  return explainCodeOffline(code, targetLine);
}

/** Small helper used by the troubleshooting form when the student pastes code. */
export function quickCodeHints(code: string): string[] {
  const hints: string[] = [];
  if (!code.trim()) return hints;
  const r = explainCodeOffline(code);
  for (const n of r.notes) if (!hints.includes(n)) hints.push(n);
  if (/\bdigitalWrite\b/.test(code) && !/\bpinMode\s*\(\s*[^,]+,\s*OUTPUT\s*\)/.test(code)) hints.push("digitalWrite() is used but no pinMode(pin, OUTPUT) was found. Check that the pin is configured as an output in setup().");
  if (/\banalogWrite\s*\(\s*[^,]+,\s*(\d{4,})\s*\)/.test(code)) hints.push("analogWrite() was called with a value above 255. The valid PWM range is 0–255.");
  if (/\bdigitalRead\s*\(\s*(\d+)\s*\)/.test(code)) {
    const hasPullup = /INPUT_PULLUP/.test(code);
    if (!hasPullup) hints.push("digitalRead() is used without INPUT_PULLUP and no external resistor mentioned: make sure the input has a defined level (pull-up or pull-down).");
  }
  return hints;
}
