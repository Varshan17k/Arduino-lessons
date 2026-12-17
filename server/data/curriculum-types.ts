import type { LessonInput } from "./types";

export interface CourseInput {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  level: number;
  pathKey: string;
  accent: string;
  icon: string;
  modules: { title: string; lessons: LessonInput[] }[];
}

export const level1: CourseInput = {
  slug: "electronics-fundamentals",
  title: "Electronics Fundamentals",
  subtitle: "Level 1 · The language of every circuit",
  description:
    "Start from zero. Learn what voltage, current, resistance and power mean, apply Ohm's law, read circuit diagrams, use a breadboard and a multimeter, and stay safe around electricity.",
  category: "Electronics",
  difficulty: "Beginner",
  level: 1,
  pathKey: "circuits",
  accent: "cyan",
  icon: "Zap",
  modules: [
    {
      title: "Electricity and Ohm's Law",
      lessons: [
        {
          title: "What Is Electronics?",
          summary: "Electricity, electronics, and how the two are different.",
          duration: 8,
          sections: [
            { heading: "Electricity vs electronics", body: "**Electricity** is the flow of electric charge. **Electronics** is the control of that flow using components such as diodes, transistors, and microcontrollers.\n\nA lamp cable carries electricity. A phone charging circuit controls electricity, so it is electronics." },
            { heading: "Charge, voltage, and current", body: "- **Charge (Q)** is measured in coulombs (C). One coulomb is about 6.24 × 10¹⁸ electrons.\n- **Current (I)** is the rate of charge flow: I = Q / t. Unit: ampere (A). 1 A = 1 C/s. Most Arduino circuits use milliamps (mA): 1 A = 1000 mA.\n- **Voltage (V)** is the energy per unit charge: V = W / Q. Unit: volt (V). Voltage is a *difference* between two points, so it is always measured between two places." },
            { heading: "Conventional current", body: "Engineers draw current as flowing from **+ to −**, outside the source. Electrons actually move from − to +. This is called conventional current. Formulas use conventional current." },
            { heading: "DC and AC", body: "**Direct current (DC)** flows in one direction. Batteries, USB, and Arduino pins are DC.\n\n**Alternating current (AC)** changes direction. Wall sockets are AC (50 or 60 Hz depending on the country).\n\nThis course works almost entirely with low-voltage DC. Treat mains AC as dangerous and out of scope for breadboard work." },
          ],
          activity: "Look at five devices around you: phone charger, lamp, TV remote, laptop, torch. Write down whether each one is powered by AC, DC, or a battery, and its approximate voltage.",
          quiz: [
            { type: "mcq", prompt: "Which unit measures electric current?", options: ["Ampere", "Volt", "Ohm", "Watt"], answer: 0, explanation: "Current is measured in amperes (A). Voltage uses volts, resistance uses ohms, and power uses watts." },
            { type: "tf", prompt: "A 9 V battery is an AC source.", answer: false, explanation: "A battery gives direct current (DC). AC changes direction, like a wall socket." },
            { type: "fill", prompt: "1 A = how many mA? (number only)", answer: "1000", explanation: "1 ampere = 1000 milliamperes." },
          ],
        },
        {
          title: "Voltage, Current, and Resistance",
          summary: "The three quantities that describe every circuit, with a water analogy.",
          duration: 10,
          sections: [
            { heading: "The water analogy", body: "Imagine water in pipes:\n\n- **Voltage** is the water pressure.\n- **Current** is the water flow rate.\n- **Resistance** is a narrow pipe that restricts flow.\n\nA narrow pipe with high pressure still gives some flow. A very wide pipe with low pressure gives little flow." },
            { heading: "Voltage (V)", body: "Voltage is the electrical push. It is measured **across** two points with a voltmeter in parallel.\n\nCommon levels: 3.3 V and 5 V for logic and sensors, 9 V and 12 V for motors and adapters, 230 V or 120 V for mains." },
            { heading: "Current (I)", body: "Current is the flow. It is measured **through** a wire with an ammeter in series, or with a clamp meter.\n\nAn Arduino UNO pin can safely source or sink about 20 mA continuous (40 mA absolute maximum). An LED needs about 10–20 mA. A motor needs hundreds of milliamps to amps." },
            { heading: "Resistance (R)", body: "Resistance opposes flow. Unit: ohm (Ω). A wire has very low resistance. Air has very high resistance.\n\nResistance limits current, divides voltage, and sets time constants with capacitors." },
            { heading: "Measuring safely", body: "A voltmeter goes **in parallel** with the part. An ammeter goes **in series**, with the circuit opened and the meter placed in the gap. Never connect an ammeter directly across a battery: it is nearly a short circuit." },
          ],
          activity: "On a 5 V supply, connect a 330 Ω resistor. Measure the voltage across it (should be ≈ 5 V). Then set your meter to mA, break the circuit, and put the meter in series. Expected current: I = 5 / 330 ≈ 15 mA.",
          quiz: [
            { type: "mcq", prompt: "How is a voltmeter connected to measure a component?", options: ["In parallel with the component", "In series with the component", "Across the power supply only", "It does not matter"], answer: 0, explanation: "A voltmeter measures the difference between two points, so it goes in parallel." },
            { type: "mcq", prompt: "How is an ammeter connected?", options: ["In series, with the circuit opened", "In parallel with the component", "Directly across the battery", "To the GND pin only"], answer: 0, explanation: "An ammeter measures the current through it, so it must be in series with the circuit." },
          ],
        },
        {
          title: "Ohm's Law and Power",
          summary: "V = I × R, P = V × I, and how to use the triangle to choose resistors.",
          duration: 10,
          sections: [
            { heading: "Ohm's Law", body: "**V = I × R**\n\nThree forms: V = I × R, I = V / R, R = V / I.\n\nExample: 5 V across a 220 Ω resistor gives I = 5 / 220 ≈ 0.0227 A = 22.7 mA." },
            { heading: "Power", body: "Electrical power is energy per second: **P = V × I**. Units: watts (W).\n\nWith Ohm's law: P = I² × R = V² / R.\n\nExample: a 220 Ω resistor with 22.7 mA: P = 0.0227² × 220 ≈ 0.113 W. A 1/4 W (0.25 W) resistor is fine." },
            { heading: "Choosing an LED resistor", body: "Formula: **R = (Vsupply − Vled) / Iled**.\n\nExample: 5 V supply, red LED Vled ≈ 2 V, desired current 15 mA.\n\nR = (5 − 2) / 0.015 = 200 Ω. Pick the next common value up: 220 Ω. Actual current: (5 − 2) / 220 ≈ 13.6 mA. Safer and only slightly dimmer." },
            { heading: "Why power matters", body: "Every resistor has a power rating (usually 1/4 W for small through-hole parts). If the calculated power is higher, the part gets hot and fails. Use a higher-rated resistor or a different design." },
          ],
          activity: "Calculate the resistor for a blue LED (Vf ≈ 3.0 V) from a 5 V Arduino pin at 15 mA. Then compute the resistor power. (Answer: R = 133 Ω → use 150 Ω; P = (5 − 3) × 0.015 = 0.03 W.)",
          quiz: [
            { type: "mcq", prompt: "A 1 kΩ resistor has 5 V across it. What is the current?", options: ["5 mA", "5 A", "200 mA", "0.5 mA"], answer: 0, explanation: "I = V / R = 5 / 1000 = 0.005 A = 5 mA." },
            { type: "output", prompt: "What is the power in a 100 Ω resistor that carries 50 mA?", options: ["0.25 W", "5 W", "0.005 W", "2.5 W"], answer: 0, code: "R = 100 Ω\nI = 50 mA", explanation: "P = I² × R = 0.05² × 100 = 0.25 W. This is exactly the rating of a 1/4 W resistor, so use a higher-rated part in real life." },
            { type: "fill", prompt: "A red LED (Vf = 2 V) should carry 20 mA from a 5 V pin. What resistor value is needed in ohms? (number only)", answer: "150", explanation: "R = (5 − 2) / 0.02 = 150 Ω." },
          ],
        },
        {
          title: "AC, DC, and Power Sources",
          summary: "Where circuits get their energy and how to protect them.",
          duration: 8,
          sections: [
            { heading: "DC sources", body: "- **Batteries**: 1.5 V (AA), 9 V, 3.7 V Li-ion. Quiet, portable, capacity limited.\n- **USB**: 5 V, up to 500 mA (USB 2.0) or more with good chargers.\n- **Bench power supply**: adjustable, current-limited, the safest choice for experiments.\n- **Arduino on-board regulator**: converts 7–12 V at VIN to 5 V and 3.3 V, but cannot supply much current." },
            { heading: "AC and rectification", body: "Mains AC is converted to DC in a power supply using a transformer (to step the voltage down), a rectifier (diodes), a capacitor (to smooth), and a regulator (to stabilise).\n\nNever build or test mains circuits on a breadboard. Use a certified adapter or a relay module with proper enclosure." },
            { heading: "Voltage rails and ground", body: "A **rail** is a shared supply line (e.g. the 5 V rail). **GND** is the 0 V reference. Every signal is measured against GND.\n\nAll parts of a circuit that share signals must share GND. This is called a **common ground**." },
            { heading: "Polarity and protection", body: "- Check + and − before powering.\n- Add a series diode or use a polarized connector to prevent reverse polarity.\n- Put a fuse close to the battery.\n- Do not draw motor current through the Arduino board: use a separate supply with a common ground." },
          ],
          activity: "List every power source in your home lab. For each one, write the voltage and the maximum current you can safely use.",
          quiz: [
            { type: "mcq", prompt: "Two separate circuits must exchange a sensor signal. What must they share?", options: ["A common ground", "A common 12 V rail", "The same USB port", "Nothing"], answer: 0, explanation: "Signals are voltages measured against GND. Without a common ground the signal level is undefined." },
            { type: "tf", prompt: "An Arduino UNO can safely power a 9 V DC motor from its 5 V pin.", answer: false, explanation: "Motors draw far more current than the board's regulator or USB supply can provide. Use a separate motor supply with a common ground." },
          ],
        },
      ],
    },
    {
      title: "Circuits",
      lessons: [
        {
          title: "Series Circuits",
          summary: "One path for current: shared current, added resistances, divided voltage.",
          duration: 9,
          sections: [
            { heading: "One path", body: "In a **series** circuit, all parts sit on one path. The same current flows through every part.\n\nIf any part opens, the whole circuit stops. Old Christmas lights worked this way." },
            { heading: "Total resistance", body: "**Rtotal = R1 + R2 + R3 + …**\n\nExample: 100 Ω + 220 Ω = 320 Ω. Current from 5 V: I = 5 / 320 ≈ 15.6 mA through both resistors." },
            { heading: "Voltage division", body: "Each resistor drops a share of the voltage in proportion to its resistance: **Vx = Vtotal × Rx / Rtotal**.\n\nExample: 1 kΩ and 2 kΩ across 5 V. V(2 kΩ) = 5 × 2000 / 3000 ≈ 3.33 V. This is the **voltage divider**, one of the most useful circuits in electronics." },
            { heading: "Using a divider for sensors", body: "Many sensors are just a resistor that changes value (LDR, thermistor, flex sensor). Put it in a divider with a fixed resistor, send the middle point to an analog pin, and read the voltage with `analogRead()`." },
          ],
          code: { language: "text", source: "5V ── R1 = 1kΩ ──┬── R2 = 2kΩ ── GND\n                   │\n                  OUT ≈ 3.33 V", lines: [{ line: "OUT ≈ 3.33 V", text: "The divider output is Vcc × R2 / (R1 + R2)." }] },
          activity: "Build a divider with 1 kΩ and 2 kΩ on a breadboard. Measure OUT with a multimeter. Expected: about 3.33 V. Swap the resistors and observe 1.67 V.",
          quiz: [
            { type: "mcq", prompt: "Three 1 kΩ resistors in series. What is the total resistance?", options: ["3 kΩ", "333 Ω", "1 kΩ", "0.33 kΩ"], answer: 0, explanation: "Series resistances add: 1 kΩ + 1 kΩ + 1 kΩ = 3 kΩ." },
            { type: "output", prompt: "A divider has R1 = 10 kΩ (to 5 V) and R2 = 10 kΩ (to GND). What is the output voltage?", options: ["2.5 V", "5 V", "0 V", "1.25 V"], answer: 0, code: "Vout = Vcc × R2 / (R1 + R2)", explanation: "With equal resistors the output is half of 5 V = 2.5 V." },
          ],
        },
        {
          title: "Parallel Circuits",
          summary: "Multiple paths: shared voltage, added currents, lower total resistance.",
          duration: 9,
          sections: [
            { heading: "Multiple paths", body: "In **parallel**, each part is connected across the same two points. They all have the **same voltage**. The total current is the sum of the branch currents.\n\nIf one branch opens, the other branches keep working. This is how homes are wired." },
            { heading: "Total resistance", body: "**1 / Rtotal = 1 / R1 + 1 / R2 + …**\n\nTwo equal resistors R in parallel give R/2. Example: 1 kΩ ∥ 1 kΩ = 500 Ω.\n\nAdding parallel paths always **lowers** the total resistance and raises the total current drawn from the supply." },
            { heading: "Series vs parallel", body: "- **Series**: same current, voltages add, total resistance adds, one break stops everything.\n- **Parallel**: same voltage, currents add, total resistance is lower, branches work independently." },
            { heading: "Arduino pins in parallel", body: "Never connect two output pins directly together. If one is HIGH and the other is LOW, a large current flows and the pins can be damaged. Use resistors to combine outputs safely." },
          ],
          activity: "Connect two LEDs, each with its own 220 Ω resistor, in parallel from 5 V. Both should shine. Measure the total current: about twice one branch. Remove one LED: the other still shines.",
          quiz: [
            { type: "mcq", prompt: "Two 1 kΩ resistors in parallel. Total resistance?", options: ["500 Ω", "2 kΩ", "1 kΩ", "250 Ω"], answer: 0, explanation: "1/R = 1/1000 + 1/1000 = 2/1000, so R = 500 Ω." },
            { type: "tf", prompt: "In a parallel circuit, every branch has the same voltage across it.", answer: true, explanation: "Parallel branches are connected across the same two nodes, so the voltage is the same. The currents add." },
          ],
        },
        {
          title: "Open, Closed, and Short Circuits",
          summary: "The three states of a circuit and how to spot a short before it damages parts.",
          duration: 8,
          sections: [
            { heading: "Closed circuit", body: "A **closed** circuit has a complete path from the supply, through the load, and back. Current flows. This is normal operation." },
            { heading: "Open circuit", body: "An **open** circuit has a break: a loose wire, a switch that is off, a missing resistor connection, a broken breadboard contact. Current is zero. Voltage across the break equals the supply voltage." },
            { heading: "Short circuit", body: "A **short** is a low-resistance path that bypasses the load. Current becomes very large: I = V / Rshort. Wires overheat, batteries can vent, regulators shut down.\n\nCommon causes: two adjacent breadboard columns bridged by mistake, a component lead bent under the board, a wire touching where it should not. Never connect 5 V directly to GND." },
            { heading: "Protection in practice", body: "- Use a current-limited supply when testing new circuits.\n- Check connections visually before power on.\n- Use a fuse on battery packs.\n- If a part gets hot or the supply shuts down, power off and look for a short.\n- When measuring continuity, do it **with the power off**." },
          ],
          activity: "On a breadboard, build a 5 V → 220 Ω → LED → GND circuit. Then bridge the LED legs with a jumper and watch what happens to the brightness (and to the resistor). Remove the jumper.",
          quiz: [
            { type: "troubleshoot", prompt: "You power a new breadboard circuit and the Arduino resets or USB disconnects. The most likely cause is…", options: ["A short circuit between 5 V and GND", "The code is too long", "The serial monitor is open", "The LED is too dim"], answer: 0, explanation: "A short makes the supply current spike and the USB port or regulator cuts out. Power off and check every connection with a meter in continuity mode." },
            { type: "tf", prompt: "An open circuit has zero current and the full supply voltage across the break.", answer: true, explanation: "With no current there is no voltage drop across the other parts, so the whole supply voltage appears across the break." },
          ],
        },
      ],
    },
    {
      title: "Tools and Safety",
      lessons: [
        {
          title: "Breadboards",
          summary: "How the holes are connected internally and how to place parts correctly.",
          duration: 9,
          sections: [
            { heading: "What is inside", body: "A breadboard has hidden metal spring clips. Holes are connected **in groups of five** along each row, on each side of the centre channel: a–e on one side, f–j on the other.\n\nThe **power rails** run along the top and bottom. Each rail is one long connection (check for a break in the middle on some boards)." },
            { heading: "Using the centre channel", body: "DIP ICs and some modules straddle the centre channel. This keeps pins on opposite sides electrically separate." },
                            { heading: "Rules that prevent most mistakes", body: "- Never put both legs of a resistor or LED in the same row group: they are shorted together.\n- Two parts in series go in different row groups, joined by a jumper wire.\n- A part that connects to 5 V has one leg in a row group that is jumpered to the + rail. Its other leg goes to a different row group.\n- The two legs of an LED go in two different row groups: one to the resistor path, one to GND.\n- Keep power and GND jumpers short and colour-coded (red = 5 V, black = GND)." },
            { heading: "Limits", body: "Breadboards are for low-power prototypes. Do not run motors, high currents, or mains voltage through them. Spring contacts loosen over time and add resistance." },
          ],
          activity: "Place a resistor between row 5 and row 10 (legs in columns b and c of those rows). Use a multimeter in continuity mode to confirm: a–e of row 5 are connected; row 5 and row 10 are not.",
          quiz: [
            { type: "mcq", prompt: "On a standard breadboard, holes a–e in row 12 are…", options: ["Connected together", "All separate", "Connected to the power rail", "Connected to row 13"], answer: 0, explanation: "Each half-row is a group of five connected holes." },
            { type: "troubleshoot", prompt: "A resistor is placed with both legs in row 7, columns a and e. What happens?", options: ["The resistor is shorted by the breadboard strip", "It works normally", "The breadboard breaks", "It becomes a capacitor"], answer: 0, explanation: "Holes a–e of the same row are already connected, so both resistor legs touch the same node." },
          ],
        },
        {
          title: "Circuit Symbols and Schematics",
          summary: "Read and draw circuit diagrams like an engineer.",
          duration: 9,
          sections: [
            { heading: "Why schematics", body: "A schematic is a drawing of a circuit's logic, not its physical layout. Engineers share circuits as schematics because they are unambiguous." },
            { heading: "Common symbols", body: "- **Resistor**: zig-zag (US) or rectangle (IEC).\n- **Capacitor**: two parallel plates. Curved plate or + sign = polarised.\n- **Battery**: long line (+) and short line (−), repeated for cells.\n- **LED / diode**: triangle with a bar; LED adds arrows pointing out.\n- **Switch / push button**: a break with a lever or bar.\n- **Buzzer**: semicircle with + on the flat side.\n- **Ground**: three decreasing horizontal lines or a triangle.\n- **Arduino pin**: a labelled block or a small square point with the pin name." },
            { heading: "Reading a schematic", body: "1. Find the supply and ground.\n2. Follow the current path from + to −.\n3. Label every node.\n4. Check component values and polarity.\n5. Compare with the pin table of the board." },
            { heading: "Net names", body: "Lines that carry the same label (for example `5V` or `D9`) are connected, even if no line is drawn between them. This keeps schematics clean." },
          ],
          activity: "Draw the schematic of this circuit from its description: Arduino D9 → 220 Ω → LED → GND. Then draw a second schematic for a push button to D2 and GND with the internal pull-up enabled.",
          quiz: [
            { type: "identify", prompt: "Which symbol has a triangle touching a bar with two small arrows pointing away?", options: ["LED", "Resistor", "Capacitor", "Buzzer"], answer: 0, explanation: "The arrows pointing away from a diode symbol mean it emits light: an LED." },
            { type: "identify", prompt: "Which symbol is drawn as two parallel lines with one curved?", options: ["Polarised capacitor", "Battery", "Diode", "Push button"], answer: 0, explanation: "A curved plate (or a + sign) marks a polarised capacitor such as an electrolytic." },
          ],
        },
        {
          title: "Using a Multimeter",
          summary: "Measure voltage, current, resistance, and continuity without damaging the meter or the circuit.",
          duration: 10,
          sections: [
            { heading: "Modes you will use", body: "- **DC voltage (V⎓)**: parallel across a part. The most common measurement.\n- **AC voltage (V~)**: for wall sockets and transformer outputs. Use the correct range and CAT rating.\n- **Resistance (Ω)**: across a part **with the power off**.\n- **Continuity (🔊)**: beeps when resistance is very low. Power off.\n- **DC current (A/mA)**: in series. Move the red lead to the A or mA socket." },
            { heading: "A safe measurement routine", body: "1. Start with voltage mode, DC, in the highest range that fits.\n2. Touch the leads only to the points you want to measure.\n3. For current, never connect the meter across a supply.\n4. After using the A socket, move the red lead back to the V socket." },
            { heading: "Checking a resistor before use", body: "Set the range above the expected value. Touch the leads to the two legs. Keep your fingers off the metal legs: your body resistance in parallel lowers the reading for high values." },
            { heading: "Reading values", body: "If the reading is 4.97 V on a 5 V rail, that is normal (±1–3% typical). If it is 0 V or OL, check your leads, the mode, and the connections before blaming the circuit." },
          ],
          activity: "Measure: (1) a 5 V pin to GND ≈ 5.0 V; (2) a 1 kΩ resistor ≈ 1 kΩ; (3) the voltage across an LED in a working circuit ≈ 2 V. Write down all three readings.",
          quiz: [
            { type: "mcq", prompt: "To measure a resistor's value, you should…", options: ["Remove power and measure across the part in Ω mode", "Measure in circuit with power on", "Use the ammeter mode", "Touch both leads to the supply"], answer: 0, explanation: "Resistance must be measured with the circuit unpowered, otherwise other parts affect the reading and the meter may be damaged." },
            { type: "troubleshoot", prompt: "Your multimeter shows 0 V when you probe the 5 V pin and GND. The Arduino LED is on. What should you check first?", options: ["That the leads are in the VΩ and COM sockets and the meter is in DC V mode", "That the Arduino is on fire", "That the code compiles", "That the resistor is 1/4 W"], answer: 0, explanation: "Check leads, sockets, mode, and range first. A common mistake is leaving the red lead in the mA socket or using a blown fuse." },
          ],
        },
        {
          title: "Basic Electrical Safety",
          summary: "Work safely with low-voltage electronics and know the limits.",
          duration: 7,
          sections: [
            { heading: "Low voltage is not risk free", body: "5 V will not shock you, but a shorted Li-ion battery or a 5 V supply with a short can start a fire. A hot regulator or resistor can burn your fingers. Electrolytic capacitors can pop if reversed or over-volted." },
            { heading: "Rules for this course", body: "- Work with 5 V, 3.3 V, or 9–12 V DC adapters only.\n- Never open or modify mains equipment.\n- Never connect mains voltage to a breadboard.\n- Check polarity before power on.\n- Disconnect power before rewiring.\n- Keep drinks away from electronics.\n- Use a current-limited supply if you have one.\n- If something smells hot or smokes: switch off, unplug, and let it cool." },
            { heading: "Batteries", body: "- Do not short the terminals.\n- Do not charge a non-rechargeable battery.\n- Use a proper Li-ion charger and a protection circuit.\n- A swollen or damaged Li-ion cell must be disposed of safely — not used." },
            { heading: "ESD and component care", body: "Static electricity can damage CMOS ICs and MOSFETs. Touch a grounded metal object before handling bare ICs. Store them in anti-static foam." },
          ],
          activity: "Find the current limit and voltage rating printed on your power adapter and on one battery in your lab. Write a short safety note for your desk.",
          quiz: [
            { type: "tf", prompt: "It is safe to test a mains-powered circuit on a breadboard if you are careful.", answer: false, explanation: "Breadboards are not rated or insulated for mains voltage. Use certified modules and enclosures." },
            { type: "mcq", prompt: "A resistor in your circuit starts smoking. What do you do first?", options: ["Switch off the power immediately", "Touch it to check the temperature", "Add another resistor in parallel", "Increase the supply voltage"], answer: 0, explanation: "Power off first. Then find the cause: wrong value, wrong wiring, or a short." },
          ],
        },
      ],
    },
  ],
};
