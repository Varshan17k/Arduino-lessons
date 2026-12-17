import type { CourseInput } from "./curriculum-types";
import type { ComponentInput, LessonInput } from "./types";
import { level1 } from "./curriculum-types";
import { level3 } from "./curriculum-arduino";
import { level4 } from "./curriculum-sensors";
import { level5, level6, level7 } from "./curriculum-advanced";
import { components } from "./components";

export interface LearningPath {
  key: string;
  title: string;
  description: string;
  courseSlugs: string[];
  icon: string;
}

/** Level 2 is generated from the component knowledge base: one lesson per component
 *  with all 13 required points, so the KB and the curriculum never disagree. */
export function componentToLesson(c: ComponentInput): LessonInput {
  const pins = c.pins.map((p) => `- **${p.name}**: ${p.role}`).join("\n");
  return {
    title: c.name,
    summary: c.description,
    duration: 12,
    sections: [
      { heading: "1–2. What it is and why we use it", body: `${c.what}\n\n${c.why}` },
      { heading: "3–4. How it works and what is inside", body: `${c.how}\n\n${c.inside}` },
      { heading: "5–6. Pin identification and pin configuration", body: `${pins}\n\n**Interface:** ${c.interface}\n\n**Voltage:** ${c.voltage}` },
      { heading: "7. Circuit symbol", body: c.symbol + (c.circuit ? `\n\n**Example circuit:** ${c.circuit}` : "") },
      { heading: "8. Practical applications", body: c.applications.map((a) => `- ${a}`).join("\n") },
      { heading: "9–10. Advantages and limitations", body: `**Advantages**\n${c.advantages.map((a) => `- ${a}`).join("\n")}\n\n**Limitations**\n${c.limitations.map((a) => `- ${a}`).join("\n")}` },
      { heading: "11. Common mistakes", body: c.mistakes.map((m) => `- ${m}`).join("\n") },
      { heading: "12. Practical experiment", body: c.experiment },
    ],
    code: c.exampleCode ? { language: "arduino", source: c.exampleCode } : undefined,
    activity: c.experiment,
    quiz: c.quiz,
    simulated: c.simulate,
  };
}

export const level2: CourseInput = {
  slug: "electronic-components",
  title: "Electronic Components",
  subtitle: "Level 2 · Know every part in your parts box",
  description:
    "A detailed lesson for every component: what it is, why it is used, how it works inside, pin identification, circuit symbol, applications, advantages, limitations, common mistakes, an experiment, and a quiz.",
  category: "Electronics",
  difficulty: "Beginner",
  level: 2,
  pathKey: "circuits",
  accent: "cyan",
  icon: "Cpu",
  modules: [
    {
      title: "Passive Components",
      lessons: components.filter((c) => ["resistor", "capacitor", "inductor", "potentiometer", "ldr", "thermistor", "crystal"].includes(c.slug)).map(componentToLesson),
    },
    {
      title: "Diodes and Transistors",
      lessons: components.filter((c) => ["diode", "led", "zener-diode", "transistor-bjt", "mosfet"].includes(c.slug)).map(componentToLesson),
    },
    {
      title: "Switching and Protection",
      lessons: components.filter((c) => ["relay", "switch", "push-button", "fuse", "connectors", "breadboard"].includes(c.slug)).map(componentToLesson),
    },
    {
      title: "Power, ICs and Audio",
      lessons: components.filter((c) => ["battery", "voltage-regulator", "buzzer", "integrated-circuit", "op-amp", "logic-gates"].includes(c.slug)).map(componentToLesson),
    },
  ],
};

export const courses: CourseInput[] = [level1, level2, level3, level4, level5, level6, level7];

export const learningPaths: LearningPath[] = [
  { key: "beginner", title: "Path A · Complete Arduino Beginner", description: "From zero electronics to writing your own Arduino programs and completing beginner projects.", courseSlugs: ["electronics-fundamentals", "electronic-components", "arduino-fundamentals"], icon: "Rocket" },
  { key: "programming", title: "Path B · Arduino Programming", description: "Deepen your C/C++ skills for microcontrollers: functions, arrays, millis(), serial, libraries.", courseSlugs: ["arduino-fundamentals", "microcontrollers-embedded-systems"], icon: "Code2" },
  { key: "circuits", title: "Path C · Electronics and Circuit Design", description: "Understand components, circuit laws, and analog/digital design; build a strong circuit lab habit.", courseSlugs: ["electronics-fundamentals", "electronic-components", "advanced-electronics"], icon: "CircuitBoard" },
  { key: "sensors", title: "Path D · Sensors and Actuators", description: "Interface real sensors, motors, relays and displays using the right bus and the right voltage.", courseSlugs: ["arduino-fundamentals", "sensors-and-actuators"], icon: "Radio" },
  { key: "iot", title: "Path E · ESP32 and IoT", description: "Connect devices to Wi-Fi, Bluetooth, MQTT and cloud dashboards.", courseSlugs: ["arduino-fundamentals", "sensors-and-actuators", "esp32-and-iot"], icon: "Wifi" },
  { key: "embedded", title: "Path F · Embedded Systems", description: "Learn how microcontrollers work inside: memory, interrupts, timers, and real-time design.", courseSlugs: ["arduino-fundamentals", "microcontrollers-embedded-systems"], icon: "Cpu" },
  { key: "advanced", title: "Path G · Advanced Semiconductor Electronics", description: "Semiconductors, BJT/MOSFET operation, op-amps, filters, power supplies, PCB design, FPGA and VLSI.", courseSlugs: ["electronic-components", "advanced-electronics"], icon: "Atom" },
];

export type { CourseInput };
