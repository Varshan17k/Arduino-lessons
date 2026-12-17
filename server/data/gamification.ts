import type { ChallengeInput, QuestionInput } from "./types";

export interface AchievementInput {
  code: string;
  name: string;
  description: string;
  xp: number;
  icon: string;
}

export const achievements: AchievementInput[] = [
  { code: "first-lesson", name: "First Step", description: "Complete your first lesson.", xp: 10, icon: "Footprints" },
  { code: "lessons-10", name: "Getting Serious", description: "Complete 10 lessons.", xp: 50, icon: "BookOpen" },
  { code: "lessons-25", name: "Knowledge Seeker", description: "Complete 25 lessons.", xp: 120, icon: "GraduationCap" },
  { code: "course-complete", name: "Course Graduate", description: "Complete every lesson of a course.", xp: 100, icon: "Trophy" },
  { code: "first-quiz", name: "Quiz Rookie", description: "Submit your first quiz attempt.", xp: 10, icon: "HelpCircle" },
  { code: "quiz-perfect", name: "Perfectionist", description: "Score 100% on a quiz.", xp: 50, icon: "Target" },
  { code: "quiz-master", name: "Quiz Master", description: "Score 80% or more on 10 different quizzes.", xp: 150, icon: "Medal" },
  { code: "circuit-first", name: "Circuit Designer", description: "Save your first circuit in the Circuit Lab.", xp: 25, icon: "CircuitBoard" },
  { code: "circuit-valid", name: "Certified Wiring", description: "Build a simulated LED circuit with no validation errors.", xp: 50, icon: "BadgeCheck" },
  { code: "first-project", name: "Project Builder", description: "Complete your first project.", xp: 50, icon: "Hammer" },
  { code: "projects-5", name: "Project Veteran", description: "Complete 5 projects.", xp: 150, icon: "Wrench" },
  { code: "streak-3", name: "Consistent Learner", description: "Learn 3 days in a row.", xp: 30, icon: "Flame" },
  { code: "streak-7", name: "Week Warrior", description: "Learn 7 days in a row.", xp: 70, icon: "Flame" },
  { code: "first-code", name: "Code Saver", description: "Save your first code project in the Code Lab.", xp: 20, icon: "Code2" },
  { code: "challenges-5", name: "Challenger", description: "Complete 5 challenges in the Challenge Arena.", xp: 75, icon: "Swords" },
  { code: "problem-solver", name: "Problem Solver", description: "Mark a troubleshooting case as resolved.", xp: 25, icon: "LifeBuoy" },
];

const pinOptions = ["D2", "D3", "D4", "D9", "D10"];

export const challenges: ChallengeInput[] = [
  {
    slug: "identify-resistor",
    title: "Challenge 1 · Identify the resistor",
    description: "Pick the resistor from a group of components and read its value.",
    difficulty: "Beginner",
    type: "quiz",
    xp: 40,
    data: {
      questions: [
        { type: "identify", prompt: "Which of these is a resistor?", options: ["Resistor", "Capacitor", "Diode", "Inductor"], answer: 0, explanation: "The zig-zag symbol (or open rectangle in IEC) is a resistor." },
        { type: "identify", prompt: "Which component is the transistor?", options: ["Transistor", "Relay", "Buzzer", "Fuse"], answer: 0, explanation: "A BJT symbol has three terminals with an arrow on the emitter." },
        { type: "mcq", prompt: "A resistor reads brown–black–orange–gold. What is its value?", options: ["10 kΩ ±5%", "1 kΩ ±5%", "100 kΩ ±5%", "10 Ω ±10%"], answer: 0, explanation: "Brown 1, black 0, orange ×1000 → 10,000 Ω = 10 kΩ. Gold = ±5%." },
        { type: "identify", prompt: "Which component's symbol uses a triangle touching a bar?", options: ["Diode", "Resistor", "Capacitor", "Switch"], answer: 0, explanation: "The triangle points from anode to cathode, which is the bar." },
      ] as QuestionInput[],
    },
  },
  {
    slug: "connect-led-arduino",
    title: "Challenge 2 · Connect an LED to Arduino UNO",
    description: "Build a working LED circuit in the Circuit Lab: Arduino UNO, a resistor, and an LED, correctly wired and simulated.",
    difficulty: "Beginner",
    type: "circuit",
    xp: 60,
    data: {
      task: "Open the Circuit Lab. Place an Arduino UNO, a resistor, and an LED. Connect 5V → resistor → LED anode and LED cathode → GND (or D9 → resistor → LED anode → GND and set D9 HIGH). Validate with no errors and run the simulation until the LED is lit.",
      requiredTypes: ["arduino-uno", "resistor", "led"],
      checks: [
        { kind: "connected", label: "LED cathode is connected to a GND pin", from: { type: "led", pins: ["K"] }, to: { type: "arduino-uno", pins: ["GND"] } },
        { kind: "connected", label: "LED anode reaches a 5V pin or digital pin through the resistor", from: { type: "resistor", pins: ["B"] }, to: { type: "led", pins: ["A"] }, orPin: { type: "arduino-uno", pins: ["D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13", "5V"] } },
      ],
      requireSimulation: { ledLit: true },
    },
  },
  {
    slug: "find-code-error",
    title: "Challenge 3 · Find and fix the code error",
    description: "The button toggle sketch has a bug. Fix it in the Code Lab and submit.",
    difficulty: "Beginner",
    type: "code",
    xp: 50,
    data: {
      task: "A button on D2 with INPUT_PULLUP should toggle the LED on D9 once per press. The sketch toggles many times, or never. Find the bug and fix it. Submit your corrected code.",
      starter: "const int BUTTON = 2;\nconst int LED = 9;\nint lastState = HIGH;\n\nvoid setup() {\n  pinMode(BUTTON, INPUT_PULLUP);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  int reading = digitalRead(BUTTON);\n  if (reading != lastState) {\n    if (reading = LOW) {\n      digitalWrite(LED, !digitalRead(LED));\n    }\n    lastState = reading;\n  }\n}",
      checks: [
        { kind: "notContains", value: "reading = LOW", hint: "An assignment is used where a comparison belongs." },
        { kind: "contains", value: "==", hint: "Compare the reading with LOW using ==." },
        { kind: "contains", value: "digitalRead(LED)", hint: "Keep the toggle of the LED." },
        { kind: "notRegex", value: "if\\s*\\(\\s*reading\\s*=\\s*LOW\\s*\\)", hint: "Still using = instead of ==." },
      ],
      note: "Optional improvement: add a 50 ms debounce with millis().",
    },
  },
  {
    slug: "dht11-pins",
    title: "Challenge 4 · DHT11 pin connections",
    description: "Choose the correct wiring and code settings for a DHT11 module with an Arduino UNO.",
    difficulty: "Beginner",
    type: "quiz",
    xp: 40,
    data: {
      questions: [
        { type: "pin", prompt: "A 3-pin DHT11 module is used with an Arduino UNO. Where does DATA go?", options: ["Any digital pin, e.g. D2", "A0 only", "The 5V pin", "SCL (A5)"], answer: 0, explanation: "The DHT protocol is a custom single-wire digital protocol on any digital pin. It is not I2C and not an analog signal." },
        { type: "pin", prompt: "Where do VCC and GND of a 5 V-compatible DHT11 module connect?", options: ["VCC → 5V, GND → GND", "VCC → A0, GND → D2", "VCC → 3.3V only, GND → D13", "VCC → TX, GND → RX"], answer: 0, explanation: "VCC to 5 V (3.3 V also works for many DHT11 parts) and GND to GND." },
        { type: "mcq", prompt: "Which test must you add for a bare 4-pin DHT11 (no module board)?", options: ["A 4.7 kΩ–10 kΩ pull-up resistor from DATA to VCC", "A 220 Ω resistor in series with VCC", "A diode on DATA", "A 100 µF capacitor on DATA"], answer: 0, explanation: "The bare sensor needs a pull-up on the data line. 3-pin modules already include one." },
        { type: "pin", prompt: "A DHT11 with the flat side facing you, legs down, has 4 pins. What is the second pin from the left?", options: ["DATA", "VCC", "GND", "NC"], answer: 0, explanation: "The pin order is VCC, DATA, NC, GND (legs down, front grid side facing you). Check the datasheet of your exact part." },
      ] as QuestionInput[],
    },
  },
  {
    slug: "predict-output",
    title: "Challenge 5 · Predict the output",
    description: "Read the code and predict what the Serial Monitor prints.",
    difficulty: "Intermediate",
    type: "quiz",
    xp: 60,
    data: {
      questions: [
        { type: "output", prompt: "What does the Serial Monitor print?", code: "int x = 0;\nfor (int i = 1; i <= 4; i++) {\n  x += i * 2;\n}\nSerial.println(x);", options: ["20", "10", "12", "24"], answer: 0, explanation: "i × 2 = 2 + 4 + 6 + 8 = 20." },
        { type: "output", prompt: "What is printed?", code: "for (int i = 0; i < 3; i++) {\n  for (int j = 0; j < 2; j++) {\n    Serial.print(\"*\");\n  }\n  Serial.println();\n}", options: ["Three lines, each with '**'", "Two lines, each with '***'", "Six lines with '*'", "One line with '******'"], answer: 0, explanation: "The outer loop runs 3 times (one line each), the inner loop prints two stars per line." },
        { type: "output", prompt: "What is printed?", code: "int a = 7, b = 2;\nSerial.println(a / b);\nSerial.println(a % b);", options: ["3 then 1", "3.5 then 1", "3 then 2", "4 then 1"], answer: 0, explanation: "Integer division 7 / 2 = 3. The remainder 7 % 2 = 1." },
        { type: "output", prompt: "The pin 13 LED starts LOW. How many times does it change state in 1 second?", code: "unsigned long last = 0;\nbool on = false;\nvoid loop() {\n  if (millis() - last >= 250) {\n    last = millis();\n    on = !on;\n    digitalWrite(13, on);\n  }\n}", options: ["4", "2", "8", "1"], answer: 0, explanation: "A toggle every 250 ms gives 1000 / 250 = 4 toggles per second (two full on/off cycles)." },
      ] as QuestionInput[],
    },
  },
  {
    slug: "temperature-circuit",
    title: "Challenge 6 · Design a temperature-monitoring circuit",
    description: "Wire a DHT11 and an OLED or LED to an Arduino UNO in the Circuit Lab and pass validation.",
    difficulty: "Intermediate",
    type: "circuit",
    xp: 80,
    data: {
      task: "Place an Arduino UNO and a DHT11. Connect DHT11 VCC → Arduino 5V, GND → Arduino GND, DATA → any digital pin (e.g. D2). Validation must show no 'unconnected required pins' error for the DHT11.",
      requiredTypes: ["arduino-uno", "dht11"],
      checks: [
        { kind: "connected", label: "DHT11 VCC → Arduino 5V", from: { type: "dht11", pins: ["VCC"] }, to: { type: "arduino-uno", pins: ["5V"] } },
        { kind: "connected", label: "DHT11 GND → Arduino GND", from: { type: "dht11", pins: ["GND"] }, to: { type: "arduino-uno", pins: ["GND"] } },
        { kind: "connected", label: "DHT11 DATA → an Arduino digital pin", from: { type: "dht11", pins: ["DATA"] }, to: { type: "arduino-uno", pins: ["D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13"] }, note: "Any digital pin is valid. A pull-up resistor from DATA to VCC is needed for a bare sensor." },
      ],
    },
  },
  {
    slug: "ultrasonic-detector",
    title: "Challenge 7 · Build an ultrasonic distance detector",
    description: "Wire an HC-SR04 to an Arduino UNO in the Circuit Lab with TRIG and ECHO on digital pins.",
    difficulty: "Intermediate",
    type: "circuit",
    xp: 80,
    data: {
      task: "Place an Arduino UNO and an HC-SR04 (Ultrasonic). Connect VCC → 5V, GND → GND, TRIG and ECHO → two different digital pins.",
      requiredTypes: ["arduino-uno", "ultrasonic"],
      checks: [
        { kind: "connected", label: "HC-SR04 VCC → Arduino 5V", from: { type: "ultrasonic", pins: ["VCC"] }, to: { type: "arduino-uno", pins: ["5V"] } },
        { kind: "connected", label: "HC-SR04 GND → Arduino GND", from: { type: "ultrasonic", pins: ["GND"] }, to: { type: "arduino-uno", pins: ["GND"] } },
        { kind: "connected", label: "HC-SR04 TRIG → a digital pin", from: { type: "ultrasonic", pins: ["TRIG"] }, to: { type: "arduino-uno", pins: ["D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13"] } },
        { kind: "connected", label: "HC-SR04 ECHO → a digital pin", from: { type: "ultrasonic", pins: ["ECHO"] }, to: { type: "arduino-uno", pins: ["D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13"] } },
      ],
    },
  },
  {
    slug: "esp32-wifi-project",
    title: "Challenge 8 · ESP32 Wi-Fi monitoring project",
    description: "Write the core of an ESP32 Wi-Fi connection and web server sketch and pass the code checks.",
    difficulty: "Advanced",
    type: "code",
    xp: 100,
    data: {
      task: "Write an ESP32 sketch that: includes WiFi.h, starts Serial at 115200, connects to Wi-Fi with WiFi.begin(SSID, PASS), waits until WiFi.status() == WL_CONNECTED, prints WiFi.localIP(), and calls server.handleClient() in loop(). Submit from the Code Lab (select the Vision Challenge 8 template).",
      starter: "#include <WiFi.h>\n\nconst char* SSID = \"YOUR_WIFI\";\nconst char* PASS = \"YOUR_PASS\";\n\nvoid setup() {\n  // TODO: start Serial, connect to Wi-Fi, print the IP address\n}\n\nvoid loop() {\n  // TODO: keep the server responsive\n}",
      checks: [
        { kind: "contains", value: "WiFi.begin(", hint: "Start the connection with WiFi.begin(SSID, PASS)." },
        { kind: "contains", value: "WL_CONNECTED", hint: "Wait until WiFi.status() == WL_CONNECTED." },
        { kind: "contains", value: "WiFi.localIP()", hint: "Print the IP address so you can open the web page." },
        { kind: "contains", value: "server.handleClient()", hint: "The web server needs server.handleClient() in loop()." },
        { kind: "contains", value: "115200", hint: "ESP32 Serial Monitor default is 115200 baud." },
      ],
    },
  },
];

export const pinHintsForChallenge = pinOptions;
