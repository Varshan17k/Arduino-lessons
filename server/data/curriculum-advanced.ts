import type { CourseInput } from "./curriculum-types";

export const level5: CourseInput = {
  slug: "microcontrollers-embedded-systems",
  title: "Microcontrollers and Embedded Systems",
  subtitle: "Level 5 · How the chip really works",
  description:
    "Go inside the microcontroller: CPU, memory, GPIO, timers, interrupts, ADC, DAC, PWM, watchdog, serial communication, embedded C, and real-time thinking.",
  category: "Embedded",
  difficulty: "Intermediate",
  level: 5,
  pathKey: "embedded",
  accent: "indigo",
  icon: "CircuitBoard",
  modules: [
    {
      title: "Inside the Microcontroller",
      lessons: [
        {
          title: "CPU, Memory, and the Harvard Architecture",
          summary: "How instructions execute, and where code and data live.",
          duration: 11,
          sections: [
            { heading: "The core", body: "A microcontroller's CPU fetches an instruction, decodes it, executes it, and repeats, millions of times per second. AVR (ATmega328P) and most ARM Cortex-M chips use a **Harvard architecture**: program memory (flash) and data memory (SRAM) have separate buses, so an instruction fetch and a data access can happen in the same cycle." },
            { heading: "Memory types", body: "- **Flash**: non-volatile, stores the program. 32 KB on the UNO. Read-only during normal execution. `PROGMEM` keeps constant data (strings, lookup tables) in flash instead of SRAM.\n- **SRAM**: volatile working memory, 2 KB on the UNO. Global variables, the stack, and the heap live here.\n- **EEPROM**: non-volatile, 1 KB on the UNO, byte-addressable, written through `EEPROM.read()/write()`. Rated for about 100,000 write cycles per cell. Use it for calibration values, not in a loop.\n- **Registers**: special memory locations that control pins, timers, and peripherals. Arduino functions are convenient wrappers over register writes." },
            { heading: "The stack and heap", body: "Local variables and return addresses live on the **stack**, which grows down from the top of SRAM. Dynamic allocation (`malloc`, `String`) uses the **heap**, growing up. If they meet, the program crashes or behaves unpredictably. On a 2 KB chip, avoid recursion and heavy dynamic memory." },
            { heading: "Start-up sequence", body: "On reset: the bootloader runs (on UNO, for about 1–2 s waiting for an upload), then jumps to your sketch. The C runtime initialises globals and calls `main()`, which calls `setup()` once and `loop()` forever." },
          ],
          activity: "On an UNO, store a 100-value calibration table with `PROGMEM` (use `pgm_read_byte()` to read it) and compare the compiled SRAM usage with a normal array. Check the message in the IDE output window.",
          quiz: [
            { type: "mcq", prompt: "Which memory is non-volatile and stores the program?", options: ["Flash", "SRAM", "The stack", "CPU registers"], answer: 0, explanation: "Flash keeps its contents without power and holds the uploaded program." },
            { type: "mcq", prompt: "Why is the SRAM on an Arduino UNO so limited?", options: ["It is 2 KB on the ATmega328P, so large buffers and String objects can exhaust it", "SRAM is slower than flash", "It is only used by the bootloader", "It is read-only"], answer: 0, explanation: "The ATmega328P has 2 KB of SRAM shared by globals, the stack, and the heap. Large arrays or String operations can run out of memory." },
          ],
        },
        {
          title: "GPIO, Timers, PWM, and the Watchdog",
          summary: "Registers behind digitalWrite and analogWrite, and what keeps a system alive.",
          duration: 11,
          sections: [
            { heading: "GPIO registers", body: "Each port has three registers: **DDRx** (data direction: 0 = input, 1 = output), **PORTx** (output value and pull-up enable), and **PINx** (read input). `pinMode(13, OUTPUT)` sets bit 5 of DDRB; `digitalWrite(13, HIGH)` sets bit 5 of PORTB. Direct register writes are faster than `digitalWrite()` but less readable." },
            { heading: "Timers and PWM", body: "The ATmega328P has three hardware timers (Timer0, Timer1, Timer2). They count clock ticks and can generate PWM, trigger interrupts, and measure time. **Timer0** is used by `millis()` and `delay()`; **Timer1** and **Timer2** generate PWM on most pins. `analogWrite()` sets a compare value: duty = compare / 255. Changing timer settings directly can break `millis()` or the Servo library — check which timers they use." },
            { heading: "The watchdog timer", body: "The watchdog is a counter that resets the chip if the program does not 'pet' it in time. It recovers a system that hangs because of electrical noise or a code bug. On AVR: include `<avr/wdt.h>`, call `wdt_enable(WDTO_2S)` in setup, and `wdt_reset()` regularly in loop. Do not pet the watchdog inside an interrupt." },
            { heading: "Design rule", body: "Use Arduino functions first. Drop to registers only when you need speed, precise timing, or low power, and document what each register change does." },
          ],
          code: {
            language: "cpp",
            source: "// Fast pin toggle and watchdog example (ATmega328P)\n#include <avr/wdt.h>\n\nvoid setup() {\n  DDRB |= (1 << 5);       // pin 13 (PB5) as output\n  wdt_enable(WDTO_2S);    // reset if loop() stalls for 2 s\n}\n\nvoid loop() {\n  PORTB |= (1 << 5);      // pin 13 HIGH\n  delay(100);\n  PORTB &= ~(1 << 5);     // pin 13 LOW\n  delay(100);\n  wdt_reset();            // pet the watchdog: the program is alive\n}",
            lines: [
              { line: "DDRB |= (1 << 5);", text: "Set bit 5 of the port B direction register: pin 13 becomes an output. Same effect as pinMode(13, OUTPUT)." },
              { line: "wdt_enable(WDTO_2S);", text: "Start the watchdog with a 2 second timeout. If it is not reset in time, the chip restarts." },
              { line: "PORTB |= (1 << 5);", text: "Set pin 13 HIGH with a single register write, faster than digitalWrite()." },
              { line: "wdt_reset();", text: "Reset the watchdog counter. Every loop pass must reach this line within 2 s." },
            ],
          },
          expectedOutput: "The on-board LED blinks every 100 ms. If you add `while(1);` to loop(), the board resets after 2 s and the sketch restarts.",
          activity: "Upload the sketch. Then temporarily add an infinite loop before `wdt_reset()` and observe the LED pattern restart after 2 seconds. Remove the infinite loop afterwards.",
          quiz: [
            { type: "mcq", prompt: "Which register sets whether a pin is an input or an output on AVR?", options: ["DDRx", "PORTx", "PINx", "TCCR1A"], answer: 0, explanation: "DDR (data direction register) selects input (0) or output (1). PORT sets the output value/pull-up; PIN reads the input." },
            { type: "mcq", prompt: "What happens if the watchdog is not reset in time?", options: ["The microcontroller resets", "The LED turns off permanently", "The clock speed doubles", "Nothing"], answer: 0, explanation: "A watchdog timeout forces a chip reset, which lets an embedded system recover from a hang." },
          ],
        },
      ],
    },
    {
      title: "Interrupts and Peripherals",
      lessons: [
        {
          title: "Interrupts and External Interrupts",
          summary: "Respond to events immediately instead of polling.",
          duration: 11,
          sections: [
            { heading: "Polling vs interrupts", body: "**Polling**: `loop()` checks a pin over and over. Simple, but slow to react if other code uses `delay()`. **Interrupt**: a hardware event pauses the main program, runs a short handler (ISR), then returns. Events are handled immediately." },
            { heading: "External interrupts on the UNO", body: "`attachInterrupt(digitalPinToInterrupt(2), myISR, RISING)` attaches a function to pin **2** or **3** (the only external interrupt pins on the UNO). Modes: `RISING`, `FALLING`, `CHANGE`, `LOW`. On the ESP32, almost every GPIO can be an interrupt." },
            { heading: "Rules for ISRs", body: "- Keep it very short: set a flag, increment a counter.\n- Declare shared variables `volatile`.\n- Do not use `delay()`, `Serial.print()`, or `millis()` inside an ISR.\n- Do the slow work in `loop()` after checking the flag.\n- A `volatile byte flag` set by the ISR and cleared by `loop()` is the standard pattern." },
            { heading: "Other interrupt sources", body: "Timer compare interrupts (precise periodic tasks), pin-change interrupts (all pins on a port), ADC conversion complete, UART receive, watchdog. Libraries such as Servo and SoftwareSerial use timer interrupts internally, which can conflict with your own timer code." },
          ],
          code: {
            language: "arduino",
            source: "const int BUTTON_PIN = 2;\nvolatile bool pressed = false;\nvolatile unsigned long lastPress = 0;\n\nvoid onPress() {\n  unsigned long now = millis();\n  if (now - lastPress > 200) {   // simple debounce in the ISR\n    lastPress = now;\n    pressed = true;\n  }\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(BUTTON_PIN, INPUT_PULLUP);\n  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);\n}\n\nvoid loop() {\n  if (pressed) {\n    pressed = false;\n    Serial.println(\"Button pressed!\");\n  }\n  // slow work can happen here without missing the press\n}",
            lines: [
              { line: "volatile bool pressed = false;", text: "volatile tells the compiler the value can change outside normal code flow (in the ISR), so it must not be cached in a register." },
              { line: "void onPress() {", text: "The interrupt service routine. It runs on the falling edge of pin 2." },
              { line: "attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);", text: "Connect pin 2's interrupt to onPress. digitalPinToInterrupt converts the pin number to the interrupt number safely." },
              { line: "if (pressed) { pressed = false; ... }", text: "The main loop handles the event. Clear the flag immediately so one press is handled once." },
            ],
          },
          expectedOutput: "'Button pressed!' prints the moment the button is pressed, even while the main loop is busy.",
          activity: "Wire a button between D2 and GND. Upload. Press the button; the message should appear at once. Then compare with a polling version that has `delay(3000)` in loop(): the interrupt still responds.",
          quiz: [
            { type: "pin", prompt: "Which pins support attachInterrupt() on an Arduino UNO?", options: ["2 and 3", "0 and 1", "9 and 10", "All analog pins"], answer: 0, explanation: "On the ATmega328P, only pins 2 and 3 have dedicated external interrupt inputs (INT0 and INT1)." },
            { type: "error", prompt: "What is wrong with this interrupt handler?", options: ["It calls Serial.println() and delay() inside the ISR, which is unsafe and slow", "ISRs cannot change variables", "It must return an int", "It needs pinMode inside"], answer: 0, code: "void onPress() {\n  Serial.println(\"pressed\");\n  delay(100);\n}", explanation: "Serial and delay use interrupts themselves. Inside an ISR they can hang or lose data. Set a flag and do the printing in loop()." },
          ],
        },
        {
          title: "ADC, DAC, and PWM in Depth",
          summary: "Resolution, reference voltage, sampling, and true analog output.",
          duration: 10,
          sections: [
            { heading: "The ADC", body: "The ADC converts a voltage to a number. **Resolution** = bits: 10 bits on the UNO → 1024 steps over the reference voltage. Step size = Vref / 2^n. On the UNO with 5 V reference: 5 / 1024 ≈ 4.88 mV per step. The ESP32 has 12-bit ADCs (4096 steps, 0–3.3 V) with some non-linearity." },
            { heading: "Reference voltage", body: "The ADC measures against a reference: by default the supply (AVCC = 5 V on the UNO). If the USB supply is 4.8 V, every reading is scaled by 4.8/5.0. `analogReference(INTERNAL)` selects the ATmega328P's ≈ 1.1 V internal reference for better resolution on small signals (0–1.1 V). Never apply more than Vref to an analog pin." },
            { heading: "Sampling speed", body: "The UNO ADC takes about 100 µs per conversion (≈ 9,600 samples/s at best). `analogRead()` blocks for that time. For audio or vibration you would use a faster chip or an external ADC. Taking 10–50 readings and averaging reduces noise." },
            { heading: "DAC and PWM", body: "The UNO has **no DAC**: `analogWrite()` only produces PWM. A PWM signal can be smoothed to a real analog voltage with an RC low-pass filter (for example 10 kΩ + 1 µF → cutoff ≈ 16 Hz). The ESP32 has two 8-bit DACs (GPIO 25, 26) for true analog output. For better audio, use an I2S DAC module." },
          ],
          activity: "Connect a 1.1 V source (two AA cells) to A0, call `analogReference(INTERNAL)` in setup, and read the value. Expected: roughly 1023 × 1.1 / 1.1 ≈ near full scale, with about 1 mV resolution. Never exceed 1.1 V on A0 in this mode.",
          quiz: [
            { type: "output", prompt: "What is the approximate voltage step size of a 10-bit ADC with a 5 V reference?", options: ["About 4.9 mV", "About 5 mV", "About 19.5 mV", "About 0.5 mV"], answer: 0, code: "step = Vref / 2^bits = 5 / 1024", explanation: "5 V / 1024 ≈ 0.00488 V = 4.88 mV per step." },
            { type: "tf", prompt: "The Arduino UNO has a built-in digital-to-analog converter (DAC).", answer: false, explanation: "The UNO only has PWM. You can approximate an analog voltage with an RC filter. True DACs exist on the ESP32 (GPIO 25/26) and on external chips." },
          ],
        },
        {
          title: "Serial Protocols: UART, I2C, SPI",
          summary: "Compare the buses and implement a small I2C master with Wire.",
          duration: 10,
          sections: [
            { heading: "UART", body: "Two wires (TX, RX), asynchronous, point-to-point. Both ends must agree on baud rate, data bits, parity, and stop bits (8N1 is standard). The UNO's hardware UART shares pins 0/1 with USB; `Serial` is that UART. SoftwareSerial creates UARTs on other pins at lower speeds (up to 115200, best at 9600–38400)." },
            { heading: "I2C", body: "Two wires (SDA, SCL) with a clock, 7-bit addresses, open-drain lines with pull-up resistors (most modules have them, about 4.7 kΩ). Up to 100–400 kHz (Fast Mode). Multiple devices share the bus. The Arduino acts as master: `Wire.beginTransmission(addr)`, `Wire.write(byte)`, `Wire.endTransmission()`, `Wire.requestFrom(addr, n)`, `Wire.read()`. Each device has a register map in its datasheet." },
            { heading: "SPI", body: "Four wires: **SCK, MOSI, MISO, CS**. Full duplex, much faster (MHz). One CS (chip select) line per device; most devices use active-LOW CS. The UNO hardware SPI is on pins 11, 12, 13, with SS on 10. The `SPI` library gives `SPI.begin()`, `SPI.beginTransaction(SPISettings(...))`, `SPI.transfer(byte)`." },
            { heading: "Choosing a bus", body: "UART: 2 devices, longer cables (GPS, Bluetooth). I2C: many slow sensors on 2 wires (OLED, IMU, RTC). SPI: fast devices (SD cards, RFID, big displays)." },
          ],
          code: {
            language: "arduino",
            source: "#include <Wire.h>\n\n// Read two bytes from a device at address 0x40, register 0x01\nuint16_t readRegister16(byte addr, byte reg) {\n  Wire.beginTransmission(addr);\n  Wire.write(reg);\n  Wire.endTransmission(false);          // repeated start\n  Wire.requestFrom(addr, (byte)2);\n  uint16_t value = Wire.read() << 8;\n  value |= Wire.read();\n  return value;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();\n}\n\nvoid loop() {\n  uint16_t v = readRegister16(0x40, 0x01);\n  Serial.println(v);\n  delay(1000);\n}",
            lines: [
              { line: "Wire.write(reg);", text: "Send the register address the device should read from. This is how I2C sensors expose their data." },
              { line: "Wire.endTransmission(false);", text: "The false argument sends a repeated start instead of a stop, keeping the bus for the read that follows." },
              { line: "Wire.requestFrom(addr, (byte)2);", text: "Ask the device for 2 bytes. The device sends them, the master acknowledges each one." },
              { line: "uint16_t value = Wire.read() << 8;", text: "Combine two bytes into a 16-bit value, high byte first (big-endian, as the datasheet specifies for the device)." },
            ],
          },
          expectedOutput: "A number printed once per second, changing as the sensor changes (device and register dependent).",
          activity: "Use the I2C scanner to find the address of a module you own. Then find its register map in the datasheet and read one register with the code pattern above.",
          quiz: [
            { type: "mcq", prompt: "Which bus uses SCK, MOSI, MISO, and CS?", options: ["SPI", "I2C", "UART", "1-Wire"], answer: 0, explanation: "SPI uses a clock (SCK), two data lines (MOSI, MISO), and one chip-select line per device." },
            { type: "mcq", prompt: "Why do I2C lines need pull-up resistors?", options: ["The bus is open-drain: devices can only pull lines LOW", "To limit current to the LED", "To increase the address range", "To convert AC to DC"], answer: 0, explanation: "I2C drivers are open-drain. The pull-up resistors (internal to most modules) return the lines to HIGH when nobody is pulling them low." },
          ],
        },
      ],
    },
  ],
};

export const level6: CourseInput = {
  slug: "esp32-and-iot",
  title: "ESP32 and IoT",
  subtitle: "Level 6 · Connect your projects to the internet",
  description:
    "Program the ESP32: pinout and safe GPIO use, Wi-Fi station and access point modes, a web server on the board, Bluetooth LE, MQTT, HTTP APIs, cloud dashboards, data logging and home automation.",
  category: "IoT",
  difficulty: "Intermediate",
  level: 6,
  pathKey: "iot",
  accent: "emerald",
  icon: "Wifi",
  modules: [
    {
      title: "ESP32 Basics",
      lessons: [
        {
          title: "ESP32 Architecture and Pinout",
          summary: "Dual core, Wi-Fi, BLE, and the pins you should and should not use.",
          duration: 11,
          sections: [
            { heading: "What makes it different", body: "The ESP32-WROOM-32 has a **dual-core Xtensa LX6 at 240 MHz**, 520 KB SRAM, 4 MB flash (typical), **Wi-Fi 802.11 b/g/n 2.4 GHz**, **Bluetooth 4.2 Classic + BLE**, 34 GPIOs, 18-channel 12-bit ADC, two 8-bit DACs, capacitive touch, and many peripherals. Logic is **3.3 V and not 5 V tolerant**." },
            { heading: "Safe pins on a DevKit V1 (30-pin)", body: "- **Use freely**: GPIO 4, 5, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33.\n- **Input only** (no pull-up/pull-down): GPIO 34, 35, 36 (VP), 39 (VN).\n- **Avoid**: GPIO 6–11 (connected to flash — do not use), GPIO 1 and 3 (UART0 USB serial), GPIO 0/2/12/15 have boot-strapping roles and can affect start-up.\n- **Default buses**: I2C SDA = 21, SCL = 22; SPI VSPI: SCK = 18, MISO = 19, MOSI = 23, SS = 5. On-board LED is often GPIO 2." },
            { heading: "Arduino IDE setup", body: "Install the **esp32 by Espressif Systems** board package via Boards Manager (add the Espressif boards URL if your IDE version needs it). Select **ESP32 Dev Module**, choose the port, and upload. If upload fails, hold **BOOT** while pressing **EN**, or install the CP210x / CH340 USB driver. Serial Monitor default is **115200** baud." },
            { heading: "Power", body: "The board takes 5 V from USB or the 5V/VIN pin and regulates it to 3.3 V. Wi-Fi transmission draws peaks of about 250–500 mA: weak USB ports cause brown-out resets. The 3.3 V pin can supply a small external load, but not motors." },
          ],
          activity: "Upload a sketch that blinks GPIO 2 and prints 'ESP32 ready' at 115200 baud. Then run a small sketch to print the chip model with `ESP.getChipModel()`, the CPU frequency with `ESP.getCpuFreqMHz()`, and the flash size with `ESP.getFlashChipSize()`.",
          quiz: [
            { type: "mcq", prompt: "What logic voltage does the ESP32 use?", options: ["3.3 V and its pins are not 5 V tolerant", "5 V and it is 5 V tolerant", "12 V", "1.8 V"], answer: 0, explanation: "ESP32 GPIOs work at 3.3 V. A 5 V signal can damage a pin; use a divider or level shifter." },
            { type: "pin", prompt: "Which GPIOs are INPUT ONLY on the ESP32?", options: ["34–39", "21–22", "18–19", "4–5"], answer: 0, explanation: "GPIO 34, 35, 36, and 39 have no output driver and no internal pull-up or pull-down." },
          ],
        },
        {
          title: "Wi-Fi Station Mode and a Web Server",
          summary: "Connect to your router and serve a page from the board.",
          duration: 13,
          sections: [
            { heading: "Station mode", body: "In **station (STA)** mode the ESP32 joins an existing Wi-Fi network like a phone. Upload the Wi-Fi credentials as constants (for real products, use a captive portal or saved preferences — never commit real passwords to a public repository). After `WiFi.begin(ssid, password)`, wait for `WiFi.status() == WL_CONNECTED`, then `WiFi.localIP()` gives the address to open in a browser." },
            { heading: "A simple web server", body: "`WebServer server(80);` creates a server on port 80. `server.on(\"/\", handler)` registers a handler for a path. `server.on(\"/led/on\", ...)` can switch an output. `server.send(200, \"text/html\", html)` returns a page. Call `server.handleClient()` in every loop pass." },
            { heading: "Security and limits", body: "The example server has no login: anyone on the same network can switch the LED. For real use add HTTP authentication, a token, or put the device on a separate IoT network. Do not expose the board directly to the internet without protection. Use `WiFi.setSleep(false)` for a more responsive (but more power-hungry) connection." },
            { heading: "Debugging tips", body: "Print `WiFi.status()` values: 3 = connected, 1 = no SSID, 4 = connection failed. The ESP32 only supports **2.4 GHz** Wi-Fi, not 5 GHz. A weak signal causes reconnects: check `WiFi.RSSI()`." },
          ],
          code: {
            language: "cpp",
            source: "#include <WiFi.h>\n#include <WebServer.h>\n\nconst char* SSID = \"YOUR_WIFI_NAME\";\nconst char* PASS = \"YOUR_WIFI_PASSWORD\";\nconst int LED = 2;\nWebServer server(80);\n\nvoid handleRoot() {\n  String html = \"<h1>ESP32 Control</h1><p><a href='/led/on'>LED ON</a> | <a href='/led/off'>LED OFF</a></p>\";\n  server.send(200, \"text/html\", html);\n}\n\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(LED, OUTPUT);\n  WiFi.mode(WIFI_STA);\n  WiFi.begin(SSID, PASS);\n  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print(\".\"); }\n  Serial.print(\"Open http://\"); Serial.println(WiFi.localIP());\n  server.on(\"/\", handleRoot);\n  server.on(\"/led/on\", [](){ digitalWrite(LED, HIGH); server.send(200, \"text/plain\", \"ON\"); });\n  server.on(\"/led/off\", [](){ digitalWrite(LED, LOW); server.send(200, \"text/plain\", \"OFF\"); });\n  server.begin();\n}\n\nvoid loop() { server.handleClient(); }",
            lines: [
              { line: "WiFi.begin(SSID, PASS);", text: "Start connecting to the 2.4 GHz network. This returns immediately; the connection happens in the background." },
              { line: "while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print(\".\"); }", text: "Wait until connected, printing dots. In production add a timeout and a retry." },
              { line: "server.on(\"/\", handleRoot);", text: "Register the handler for the root path. Other paths can have their own handlers." },
              { line: "server.on(\"/led/on\", [](){ ... });", text: "An anonymous function (lambda) as a handler: it switches GPIO 2 on and replies with text." },
              { line: "server.handleClient();", text: "Check for incoming requests. Call it on every loop pass so the page stays responsive." },
            ],
          },
          expectedOutput: "The Serial Monitor prints 'Open http://192.168.x.x'. The browser shows the control page; the LED on GPIO 2 toggles when you click the links.",
          activity: "Change the SSID and password and upload. Open the printed IP in a browser on the same Wi-Fi network. Add a `/status` page that shows `analogRead(34)` (a potentiometer on GPIO 34 via a divider).",
          quiz: [
            { type: "troubleshoot", prompt: "The ESP32 never connects to Wi-Fi. The router is a dual-band 2.4/5 GHz model. What is a likely cause?", options: ["The ESP32 only works on 2.4 GHz, and the network may be 5 GHz only or use a name it cannot join", "The board has no Wi-Fi", "The LED is on the wrong pin", "The baud rate is wrong"], answer: 0, explanation: "ESP32 Wi-Fi is 2.4 GHz only. Make sure the SSID is a 2.4 GHz network and the password is correct." },
            { type: "mcq", prompt: "Which function must be called regularly so the web server answers requests?", options: ["server.handleClient()", "server.begin()", "WiFi.begin()", "Serial.println()"], answer: 0, explanation: "handleClient() processes incoming connections. Without it in loop(), the server never responds." },
          ],
        },
        {
          title: "Access Point Mode, Bluetooth and BLE",
          summary: "Make the ESP32 its own Wi-Fi network and talk to it over Bluetooth.",
          duration: 11,
          sections: [
            { heading: "Access point mode", body: "In **AP** mode the ESP32 creates its own Wi-Fi network, so a phone can connect to it directly with no router. `WiFi.softAP(\"ESP32-Setup\", \"password123\")` creates the network; `WiFi.softAPIP()` returns the address (usually 192.168.4.1). AP + STA together (`WiFi.mode(WIFI_AP_STA)`) lets the board bridge a local setup page while connected to a router." },
            { heading: "Classic Bluetooth", body: "`BluetoothSerial SerialBT;` with `SerialBT.begin(\"ESP32-BT\")` opens a serial link over Bluetooth Classic (SPP), usable from Android apps. iOS does not support SPP." },
            { heading: "Bluetooth Low Energy (BLE)", body: "BLE is for low-power sensors and phone apps. The ESP32 acts as a **server (peripheral)** that exposes **services** with **characteristics**. A characteristic holds a value (for example temperature) and can notify the client when it changes. Libraries: `BLEDevice`, `BLEServer`, `BLECharacteristic` (built into the ESP32 board package)." },
            { heading: "Which to choose", body: "AP mode: first-time Wi-Fi setup or local control without a router. BLE: battery-powered sensors and phone apps. Wi-Fi station: internet dashboards and MQTT." },
          ],
          code: {
            language: "cpp",
            source: "#include <WiFi.h>\n#include <WebServer.h>\n\nWebServer server(80);\n\nvoid setup() {\n  Serial.begin(115200);\n  WiFi.mode(WIFI_AP);\n  WiFi.softAP(\"ESP32-Setup\", \"password123\");\n  Serial.print(\"AP IP: \"); Serial.println(WiFi.softAPIP());\n  server.on(\"/\", [](){ server.send(200, \"text/html\", \"<h2>ESP32 AP mode</h2><p>Connected directly!</p>\"); });\n  server.begin();\n}\n\nvoid loop() { server.handleClient(); }",
            lines: [
              { line: "WiFi.mode(WIFI_AP);", text: "Set the radio to access point mode only." },
              { line: "WiFi.softAP(\"ESP32-Setup\", \"password123\");", text: "Create a Wi-Fi network with this name and password (WPA2). Use at least 8 characters for the password." },
              { line: "Serial.println(WiFi.softAPIP());", text: "Print the address the ESP32 gives itself: usually 192.168.4.1." },
            ],
          },
          expectedOutput: "The phone finds the network 'ESP32-Setup'. After connecting with the password, http://192.168.4.1 shows the page.",
          activity: "Upload the AP sketch, connect your phone to 'ESP32-Setup', and open 192.168.4.1. Then read the BLE examples in the IDE (File → Examples → ESP32 BLE Arduino → BLE_server) and use a BLE scanner app to find the device and read its characteristic.",
          quiz: [
            { type: "mcq", prompt: "What is the default IP address of an ESP32 in access point mode?", options: ["192.168.4.1", "127.0.0.1", "10.0.0.1", "8.8.8.8"], answer: 0, explanation: "The ESP32 SoftAP uses the 192.168.4.x subnet and gives itself 192.168.4.1. Print `WiFi.softAPIP()` to confirm." },
            { type: "tf", prompt: "BLE is designed for low-power short-range communication with phones and wearables.", answer: true, explanation: "Bluetooth Low Energy is optimised for small amounts of data at low power, which is ideal for battery sensors and phone apps." },
          ],
        },
      ],
    },
    {
      title: "IoT in Practice",
      lessons: [
        {
          title: "MQTT and Cloud Communication",
          summary: "Publish and subscribe through a broker; send data to the cloud.",
          duration: 12,
          sections: [
            { heading: "The MQTT model", body: "**MQTT** is a lightweight publish/subscribe protocol for IoT. Devices connect to a **broker** (Mosquitto, HiveMQ, EMQX, or a cloud IoT service). A device **publishes** a message to a **topic** (for example `academy/lab1/temperature`). Other devices **subscribe** to topics and receive messages. The broker decouples sender and receiver: neither needs the other's IP address." },
            { heading: "Topics, QoS, and retained messages", body: "Topics are hierarchical text separated by `/`. Wildcards: `+` matches one level, `#` matches everything below. **QoS 0** = at most once (fire and forget), **QoS 1** = at least once, **QoS 2** = exactly once. A **retained** message is stored by the broker and sent to new subscribers (useful for the last known state)." },
            { heading: "HTTP and REST APIs", body: "An alternative to MQTT: the ESP32 sends an HTTP request to a REST API. `HTTPClient http; http.begin(url); int code = http.GET();` or `http.POST(payload)`. Simple and firewall-friendly, but request/response only: the server cannot push to the device without polling or a WebSocket. REST suits infrequent uploads; MQTT suits live streams and commands." },
            { heading: "Security", body: "Use TLS (port 8883 for MQTT, https for REST) and per-device credentials when the service supports it. Never commit credentials to a public repository. For learning, a public broker such as `broker.hivemq.com` (port 1883, no auth) is fine, but anything you publish is public: use a unique topic prefix." },
          ],
          code: {
            language: "cpp",
            source: "#include <WiFi.h>\n#include <PubSubClient.h>\n\nconst char* SSID = \"YOUR_WIFI\";\nconst char* PASS = \"YOUR_PASS\";\nconst char* BROKER = \"broker.hivemq.com\";\nconst int MQTT_PORT = 1883;\nconst char* TOPIC = \"academy/demo-123/temp\";\n\nWiFiClient net;\nPubSubClient mqtt(net);\n\nvoid onMessage(char* topic, byte* payload, unsigned int len) {\n  String msg;\n  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];\n  Serial.print(topic); Serial.print(\" -> \"); Serial.println(msg);\n}\n\nvoid setup() {\n  Serial.begin(115200);\n  WiFi.begin(SSID, PASS);\n  while (WiFi.status() != WL_CONNECTED) delay(500);\n  mqtt.setServer(BROKER, MQTT_PORT);\n  mqtt.setCallback(onMessage);\n}\n\nvoid loop() {\n  if (!mqtt.connected()) {\n    if (mqtt.connect(\"esp32-demo-123\")) mqtt.subscribe(\"academy/demo-123/cmd\");\n    else { delay(2000); return; }\n  }\n  mqtt.loop();\n  static unsigned long last = 0;\n  if (millis() - last > 5000) {\n    last = millis();\n    float temp = 24.5 + random(-10, 10) / 10.0;\n    char buf[16];\n    dtostrf(temp, 4, 1, buf);\n    mqtt.publish(TOPIC, buf);\n  }\n}",
            lines: [
              { line: "PubSubClient mqtt(net);", text: "Create the MQTT client on top of a WiFiClient (plain TCP, port 1883). For TLS use WiFiClientSecure and port 8883." },
              { line: "mqtt.setCallback(onMessage);", text: "Register the function that runs when a subscribed message arrives." },
              { line: "if (mqtt.connect(\"esp32-demo-123\"))", text: "Connect with a unique client ID. Two devices with the same ID disconnect each other." },
              { line: "mqtt.loop();", text: "Keep the connection alive and receive messages. Call it often." },
              { line: "mqtt.publish(TOPIC, buf);", text: "Send the temperature string to the topic. Any subscriber sees it." },
            ],
          },
          expectedOutput: "Every 5 s a value such as 24.8 is published to the topic. The Serial Monitor prints any message received on the command topic.",
          activity: "Install the PubSubClient library. Change the topic prefix to something unique (include your name). Use a free MQTT web client (for example the HiveMQ web client) to subscribe to your topic and watch the values arrive; publish to your cmd topic and see the ESP32 print it.",
          quiz: [
            { type: "mcq", prompt: "In MQTT, a device that sends data to a topic is called…", options: ["A publisher", "A subscriber", "A broker", "A router"], answer: 0, explanation: "Publishers send messages to topics. Subscribers receive them, and the broker routes the messages." },
            { type: "mcq", prompt: "Which MQTT QoS level means 'at least once'?", options: ["QoS 1", "QoS 0", "QoS 2", "QoS 3"], answer: 0, explanation: "QoS 0 is at most once, QoS 1 is at least once, and QoS 2 is exactly once." },
          ],
        },
        {
          title: "IoT Dashboards, Data Logging, and Remote Monitoring",
          summary: "Turn streams of readings into history, graphs, and alerts.",
          duration: 11,
          sections: [
            { heading: "The data pipeline", body: "Sensor → ESP32 → Wi-Fi → broker/API → database → dashboard → user. Each stage has a job: the device should sample and publish; the server should store and display. Do not put large web pages or a database on the microcontroller." },
            { heading: "Sending structured data", body: "JSON is the common format: `{\"device\":\"lab1\",\"temp\":24.8,\"hum\":48.2,\"ts\":0}`. On the ESP32 build JSON with `snprintf()` or the ArduinoJson library. Fixed-size char buffers avoid heap fragmentation on long runs." },
            { heading: "HTTP POST example", body: "The ESP32 sends a POST with a JSON body to an API endpoint. Check the response code: 200/201 = success, 4xx = your request is wrong, 5xx = server problem. This platform's own `/api/...` endpoints follow this REST pattern." },
            { heading: "Logging and alerts", body: "Log locally to LittleFS or an SD card when the network is down, then upload later. Set thresholds in the firmware (buzzer/LED) or on the server (dashboard notification). Always stamp readings with time: use NTP (`configTime(0, 0, \"pool.ntp.org\")`) or a server timestamp." },
            { heading: "Remote monitoring checklist", body: "1. Unique device ID. 2. Reconnect logic for Wi-Fi and the broker. 3. A watchdog or periodic reset for unattended devices. 4. OTA updates (ArduinoOTA) for field devices. 5. A last-seen status so the dashboard can show 'offline'." },
          ],
          activity: "Design (on paper) an IoT dashboard for a greenhouse: list the sensors, the publish interval, the topic names, the three graphs you want, and one alert rule. Then build the smallest version with the previous lesson's MQTT sketch.",
          quiz: [
            { type: "mcq", prompt: "Where should sensor history be stored for an IoT dashboard?", options: ["In a database on the server behind the API", "In the ESP32's SRAM", "In the Serial Monitor", "In a browser cookie"], answer: 0, explanation: "Microcontrollers have very little memory and may lose power or connectivity. The server stores long-term history; the device samples and sends." },
            { type: "mcq", prompt: "What should the firmware do if Wi-Fi drops for an hour?", options: ["Keep retrying to reconnect, and buffer or drop readings without crashing", "Halt forever", "Reset continuously in a tight loop", "Turn off the sensors permanently"], answer: 0, explanation: "Robust IoT firmware reconnects automatically and either buffers missed readings or skips them. It never stops responding permanently." },
          ],
        },
        {
          title: "ESP32 Home Automation Project",
          summary: "Put it together: relays, sensors, MQTT, and a dashboard.",
          duration: 14,
          sections: [
            { heading: "The project", body: "Build a two-channel smart switch: two relay modules (lamp and fan), a DHT22, a PIR sensor, and an MQTT link. State topics: `home/room1/lamp` (ON/OFF), `home/room1/fan`, `home/room1/temp`, `home/room1/hum`, `home/room1/motion`. Commands arrive on `home/room1/cmd`. Retain state messages so a dashboard can read the current state at any time." },
            { heading: "Wiring and safety", body: "Relays on GPIO 26 and 27 (active LOW modules), DHT22 on GPIO 4, PIR on GPIO 5. Keep the relays' 5 V supply separate if possible, share GND. Mains loads only in a certified enclosure. For this course, test with 5 V or 12 V LED lamps and a small 5 V fan." },
            { heading: "Firmware structure", body: "`setup()` starts Serial, Wi-Fi, MQTT, the DHT, and the pins. `loop()` keeps MQTT alive, reads the sensors every 5 s, publishes readings, handles commands, and runs a local automation rule (for example: motion + dark → lamp on for 2 minutes). Use `millis()` for all timings; never block the loop." },
            { heading: "Dashboard", body: "Use any MQTT dashboard app (for example Node-RED, Home Assistant, or a simple web page that uses MQTT over WebSockets). This course's platform shows how the same data looks in a web dashboard via REST." },
          ],
          code: {
            language: "cpp",
            source: "// Smart switch core logic (see the project library for the complete sketch)\nconst int LAMP = 26, FAN = 27;\nbool lampState = false, fanState = false;\n\nvoid applyLamp(bool on) {\n  lampState = on;\n  digitalWrite(LAMP, on ? LOW : HIGH);   // active-LOW relay module\n  mqtt.publish(\"home/room1/lamp\", on ? \"ON\" : \"OFF\", true);  // retained\n}\n\nvoid onCommand(char* topic, byte* payload, unsigned int len) {\n  String msg;\n  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];\n  if (String(topic) == \"home/room1/cmd\") {\n    if (msg == \"lamp:on\") applyLamp(true);\n    else if (msg == \"lamp:off\") applyLamp(false);\n    else if (msg == \"fan:on\") { fanState = true; digitalWrite(FAN, LOW); }\n    else if (msg == \"fan:off\") { fanState = false; digitalWrite(FAN, HIGH); }\n  }\n}",
            lines: [
              { line: "digitalWrite(LAMP, on ? LOW : HIGH);   // active-LOW relay module", text: "Active-LOW relay: LOW energises the coil. The ternary operator picks LOW for on and HIGH for off." },
              { line: "mqtt.publish(\"home/room1/lamp\", on ? \"ON\" : \"OFF\", true);  // retained", text: "Publish the new state and keep it on the broker so a new dashboard client sees the current state at once." },
              { line: "void onCommand(char* topic, byte* payload, unsigned int len) {", text: "MQTT callback: topic is the message topic, payload is the raw bytes, len is their count." },
              { line: "if (msg == \"lamp:on\") applyLamp(true);", text: "Very simple text command protocol: 'lamp:on', 'lamp:off', 'fan:on', 'fan:off'." },
            ],
          },
          expectedOutput: "Commands from the dashboard switch the relays and the new state is published back to the state topics. Temperature, humidity, and motion readings appear on the dashboard every 5 s.",
          activity: "Build the full smart switch with the Project Library guide 'IoT Home Automation'. Test each part separately before joining them: relay click test, DHT reading, Wi-Fi + MQTT echo, then the combined firmware.",
          quiz: [
            { type: "mcq", prompt: "Why publish the relay state with the 'retain' flag set to true?", options: ["So a dashboard that connects later immediately receives the current state", "To make the message travel faster", "To keep the ESP32 awake", "To turn the relay on automatically"], answer: 0, explanation: "A retained message is stored on the broker and delivered to every new subscriber of that topic. It is the standard way to show device state." },
            { type: "troubleshoot", prompt: "The MQTT commands work, but after a few hours the device stops responding and the relay state is stale. What is the most likely missing feature?", options: ["Reconnect and keep-alive logic, plus a watchdog for unattended operation", "A bigger LED", "A higher PWM frequency", "An extra relay"], answer: 0, explanation: "Long-running IoT devices need Wi-Fi/MQTT reconnect logic, `mqtt.loop()` on every pass, and ideally a watchdog. Networks drop and brokers restart." },
          ],
        },
      ],
    },
  ],
};

export const level7: CourseInput = {
  slug: "advanced-electronics",
  title: "Advanced Electronics",
  subtitle: "Level 7 · Semiconductors, analog, digital, and boards",
  description:
    "Semiconductor physics, PN junctions, BJT and MOSFET operation, CMOS and logic families, amplifiers, filters, oscillators, power supplies, PCB and schematic design, communication protocols, and an introduction to FPGA and VLSI.",
  category: "Advanced Electronics",
  difficulty: "Advanced",
  level: 7,
  pathKey: "advanced",
  accent: "rose",
  icon: "Atom",
  modules: [
    {
      title: "Semiconductor Foundations",
      lessons: [
        {
          title: "Semiconductors and the PN Junction",
          summary: "Doping, charge carriers, depletion region, and diode behaviour.",
          duration: 12,
          sections: [
            { heading: "Materials", body: "**Conductors** (copper) have many free electrons. **Insulators** (glass) have almost none. **Semiconductors** (silicon, germanium) sit in between: pure silicon is a poor conductor, but adding small amounts of impurities (**doping**) makes it useful." },
            { heading: "N-type and P-type", body: "- **N-type**: doped with phosphorus or arsenic — extra electrons are the majority carriers.\n- **P-type**: doped with boron — missing electrons (holes) are the majority carriers." },
            { heading: "The PN junction", body: "Join P and N silicon: electrons and holes diffuse across the boundary and recombine, leaving a **depletion region** with no free carriers and a built-in potential barrier (about 0.7 V for silicon, 0.3 V for germanium).\n\n- **Forward bias** (P to +): the barrier shrinks; current flows exponentially with voltage: I ≈ Is × (e^(V/nVt) − 1).\n- **Reverse bias** (P to −): the barrier widens; only a tiny leakage current flows until breakdown." },
            { heading: "Why it matters", body: "Every diode, LED, BJT, MOSFET, solar cell, and photodiode is built on PN junctions. The 0.7 V drop you measured in Level 1 is this built-in barrier." },
          ],
          activity: "Measure the forward voltage of a 1N4007 at about 1 mA, 10 mA, and 50 mA using a resistor and a multimeter. Write down how the drop changes: I ≈ Is·e^(V/Vt), so doubling the current adds only a few tens of millivolts.",
          quiz: [
            { type: "mcq", prompt: "In N-type silicon, what are the majority charge carriers?", options: ["Electrons", "Holes", "Protons", "Neutrons"], answer: 0, explanation: "N-type doping adds pentavalent atoms such as phosphorus, which donate extra electrons." },
            { type: "mcq", prompt: "What happens to the depletion region of a PN junction under forward bias?", options: ["It becomes narrower and current flows", "It becomes wider and blocks current", "It disappears completely in one step", "It turns into a conductor of light"], answer: 0, explanation: "Forward bias pushes majority carriers toward the junction, narrowing the depletion region and allowing current to flow." },
          ],
        },
        {
          title: "BJT and MOSFET Operation",
          summary: "Active, saturation, and cut-off regions; enhancement and depletion modes.",
          duration: 13,
          sections: [
            { heading: "BJT regions", body: "A BJT (NPN shown) has three operating regions:\n- **Cut-off**: Vbe < 0.6 V → no collector current. The switch is OFF.\n- **Active**: Ib controls Ic: Ic = β × Ib. Used for amplifiers. Vce is above Vce(sat).\n- **Saturation**: Ib is large enough that the collector cannot supply more current: Vce ≈ 0.1–0.3 V. The switch is ON. For switching, design for **overdrive**: Ib ≈ 5–10 × Ic/β to guarantee saturation." },
            { heading: "Base resistor for a switch", body: "Example: switch 100 mA with a BC547 (β ≈ 100). Choose Ic/Ib = 10 → Ib = 10 mA. Rb = (Vpin − Vbe) / Ib = (5 − 0.7) / 0.01 = 430 Ω. Choose 470 Ω. The transistor then saturates and dissipates only P = 0.1 A × 0.2 V = 20 mW." },
            { heading: "MOSFET regions", body: "- **Cut-off**: Vgs < Vth → no channel.\n- **Linear/ohmic**: Vgs well above Vth and Vds small → acts as a resistor Rds(on). The switching region.\n- **Saturation**: Vds > Vgs − Vth → acts as a current source. Used in amplifiers.\n\nEnhancement-mode MOSFETs are normally off and need Vgs > Vth to conduct. Logic-level parts (IRLZ44N, AO3400) have Vth around 1–2 V and low Rds(on) at 2.5–5 V." },
            { heading: "Switching losses", body: "Power loss = conduction loss (I² × Rds(on) × duty) + switching loss (from charging and discharging the gate). At high frequency the gate charge dominates. A gate resistor limits ringing and EMI; a gate pull-down keeps the device off while the MCU pin is floating." },
          ],
          activity: "Using the BC547 datasheet, find hFE at Ic = 10 mA and Vce(sat). Design a base resistor to switch a 50 mA LED string from a 5 V Arduino pin with a forced gain of 10. (Answer: Ib = 5 mA, Rb = (5 − 0.7)/0.005 = 860 Ω → 820 Ω or 1 kΩ.)",
          quiz: [
            { type: "mcq", prompt: "For a BJT used as a switch, which region should it be driven into?", options: ["Saturation", "Active", "Cut-off", "Breakdown"], answer: 0, explanation: "In saturation Vce is at its lowest (≈ 0.1–0.3 V), so the transistor dissipates the least power as a closed switch." },
            { type: "mcq", prompt: "To guarantee saturation, the base current is usually designed to be…", options: ["5–10 times the minimum current needed (Ic/β)", "Exactly Ic/β", "Zero", "As small as possible"], answer: 0, explanation: "Gain varies with current, temperature, and part. Overdriving the base (forced gain of 5–10) makes sure the transistor is firmly saturated." },
            { type: "fill", prompt: "What is the gate control voltage called? (Vgs or Vds or Vth)", answer: "Vgs", explanation: "The gate-source voltage Vgs controls the channel. It must exceed the threshold Vth to turn the MOSFET on." },
          ],
        },
      ],
    },
    {
      title: "Analog and Digital Design",
      lessons: [
        {
          title: "Amplifiers and Operational Amplifiers",
          summary: "Configurations, gain, bandwidth, and practical op-amp limits.",
          duration: 12,
          sections: [
            { heading: "Amplifier basics", body: "An amplifier increases signal amplitude. **Voltage gain** Av = Vout / Vin. Common classes: A (linear, inefficient), B (push-pull, crossover distortion), AB (the usual audio class), D (switching, very efficient). **Input impedance** should be high (do not load the source); **output impedance** should be low (drive the load)." },
            { heading: "Op-amp circuits", body: "- **Non-inverting**: Av = 1 + Rf/Rg, input on +. High input impedance.\n- **Inverting**: Av = −Rf/Rin, input through Rin to −, + at a reference (virtual ground).\n- **Follower (buffer)**: output tied to −, Av = 1. Isolates a high-impedance source from a load.\n- **Comparator**: no feedback; output saturates high or low depending on which input is larger. Add hysteresis (positive feedback) to avoid chatter around the threshold.\n- **Instrumentation amplifier**: three op-amps; for tiny differential signals from strain gauges and thermocouples (the HX711 and AD620 are examples)." },
            { heading: "Real op-amp limits", body: "Finite **gain-bandwidth** (LM358 ≈ 1.2 MHz): gain and bandwidth trade off. **Slew rate** limits how fast the output can move (important for large signals). **Input offset voltage** creates a DC error at the output. **Supply range and output swing**: LM358 output cannot reach the positive rail (typically 1.5 V below). Single-supply circuits cannot handle signals below ground." },
            { heading: "Signal conditioning chain", body: "Sensor → protection (clamp) → buffer → gain → filter → ADC. Keep each stage's impedance in mind, and protect ADC inputs with a series resistor and clamp diodes." },
          ],
          activity: "Build an LM358 non-inverting amplifier with Rf = 100 kΩ and Rg = 10 kΩ (Av = 11) on a 1.25 V reference (two AA cells) from a 5 V supply — output ≈ 3.3 V. Feed a 100 mV signal from a divider and measure the gain. Then switch to a follower and confirm Av ≈ 1.",
          quiz: [
            { type: "output", prompt: "An inverting op-amp amplifier has Rin = 10 kΩ and Rf = 100 kΩ. What is the voltage gain?", options: ["−10", "10", "11", "−11"], answer: 0, code: "Av = -Rf / Rin", explanation: "Inverting gain = −Rf/Rin = −100k/10k = −10. The minus sign means the output is inverted." },
            { type: "mcq", prompt: "Why is an op-amp buffer (voltage follower) used?", options: ["It has very high input impedance and low output impedance, so it does not load the source", "It increases the voltage ten times", "It converts AC to DC", "It stores charge"], answer: 0, explanation: "A follower has gain 1 but isolates the source from the load: the source sees a high impedance and the load is driven by the op-amp's low-impedance output." },
          ],
        },
        {
          title: "Filters and Oscillators",
          summary: "RC, RL, and LC filters; cutoff frequency; feedback oscillators.",
          duration: 11,
          sections: [
            { heading: "Filter types", body: "A **filter** passes some frequencies and attenuates others. **Low-pass** passes low frequencies (removes noise, smooths PWM into a DAC). **High-pass** passes high frequencies (blocks DC offset). **Band-pass** passes a range (radio tuning). **Band-stop (notch)** removes one frequency (mains hum)." },
            { heading: "RC filter maths", body: "A first-order RC low-pass has a cutoff at **fc = 1 / (2πRC)**. At fc the output is −3 dB (about 70.7% of the input). Each octave above fc attenuates first-order filters by 6 dB. Example: R = 10 kΩ, C = 100 nF → fc = 1 / (2π × 10⁴ × 10⁻⁷) ≈ 159 Hz. Order: cascading two RC sections gives 12 dB/octave (with a buffer between them — they interact otherwise)." },
            { heading: "Oscillators", body: "An oscillator creates a periodic signal from DC using **positive feedback** and a frequency-selective network:\n- **RC oscillators** (Wien bridge, phase shift): audio frequencies.\n- **LC oscillators** (Colpitts, Hartley): radio frequencies.\n- **Crystal oscillators** (Pierce): very stable clocks (Level 2 crystal).\n- **555 astable**: a simple RC oscillator with a Schmitt trigger inside; f ≈ 1.44 / ((R1 + 2R2) × C).\n\nBarkhausen criterion: loop gain ≥ 1 and total phase shift = 360° at the oscillation frequency." },
            { heading: "Practical tips", body: "Choose capacitor types that suit the frequency (ceramic for high frequency, film for audio). Keep oscillator traces short and away from noisy lines. Decouple the supply near the active device." },
          ],
          activity: "Build a 555 astable (R1 = 10 kΩ, R2 = 47 kΩ, C = 10 µF): f ≈ 1.44 / ((10k + 94k) × 10 µF) ≈ 1.38 Hz. Blink an LED on pin 3. Then replace C with 1 µF: f ≈ 13.8 Hz (you may need an oscilloscope or logic analyser to confirm).",
          quiz: [
            { type: "output", prompt: "What is the cutoff frequency of an RC low-pass with R = 1 kΩ and C = 1 µF?", options: ["About 159 Hz", "About 1 kHz", "About 6.28 Hz", "About 1.59 kHz"], answer: 0, code: "fc = 1 / (2 * pi * R * C)", explanation: "fc = 1 / (2π × 1000 × 1×10⁻⁶) ≈ 159 Hz." },
            { type: "mcq", prompt: "What is needed for a circuit to oscillate?", options: ["Positive feedback with loop gain ≥ 1 and a 360° total phase shift at the oscillation frequency", "Any amplifier without feedback", "A capacitor only", "A negative supply only"], answer: 0, explanation: "This is the Barkhausen criterion: the feedback must return in phase with enough gain to sustain the oscillation." },
          ],
        },
        {
          title: "Power Supplies and PCB Design",
          summary: "Linear vs switching regulators, protection, and turning a schematic into a board.",
          duration: 13,
          sections: [
            { heading: "Linear vs switching supplies", body: "**Linear** (7805, LM317, AMS1117): simple, low noise, but efficiency ≈ Vout/Vin. A 5 V supply from 12 V is only 42% efficient; the rest is heat. **Switching** (buck, boost, buck-boost): 80–95% efficient, smaller heatsinks, but generates switching noise and needs careful layout. For a microcontroller with sensors, a **buck converter to 5 V** then an LDO to 3.3 V for analog parts is a common clean design." },
            { heading: "Protection and decoupling", body: "- **Reverse-polarity protection**: series diode (0.3–0.7 V loss) or P-MOSFET (nearly no loss).\n- **Over-current**: fuse or PTC.\n- **Transient/ESD**: TVS diode on external connectors.\n- **Decoupling**: 100 nF ceramic close to every IC power pin, plus 10–100 µF bulk on each rail.\n- **Flyback diodes** on every coil load." },
            { heading: "Schematic and PCB flow", body: "1. Draw the schematic in KiCad (or EasyEDA/Altium) with net labels, no unconnected pins.\n2. Assign footprints to every symbol.\n3. Run **ERC** (electrical rules check) and fix warnings.\n4. Create the PCB, place connectors and ICs first, then passives close to their pins.\n5. Route: power traces wide and short, crystal traces short, keep analog and switching sections apart, use a ground plane.\n6. Run **DRC** (design rules check), generate Gerber files, and order from a PCB house." },
            { heading: "Good PCB habits", body: "Label every connector pin on the silkscreen. Include test points and mounting holes. Mark polarity. Add a version number. Design for assembly: keep components on one side where possible." },
          ],
          activity: "Open KiCad, create a simple schematic for an ATmega328P with a 16 MHz crystal, two 22 pF caps, a 100 nF decoupling cap, a reset button with a 10 kΩ pull-up, and a 6-pin programming header. Run ERC, assign footprints, and place the parts on a board.",
          quiz: [
            { type: "mcq", prompt: "A linear regulator converts 12 V to 5 V at 500 mA. How much power is turned into heat?", options: ["(12 − 5) × 0.5 = 3.5 W", "5 × 0.5 = 2.5 W", "12 × 0.5 = 6 W", "0.5 W"], answer: 0, explanation: "P = (Vin − Vout) × I = 7 V × 0.5 A = 3.5 W. That needs a real heatsink. A buck converter would dissipate far less." },
            { type: "mcq", prompt: "Where should a 100 nF decoupling capacitor be placed?", options: ["As close as possible to the IC's power and ground pins", "At the far edge of the board", "Only on the schematic, not on the PCB", "On the USB connector only"], answer: 0, explanation: "Decoupling capacitors supply fast current spikes locally. Long traces add inductance and defeat the purpose." },
          ],
        },
      ],
    },
    {
      title: "Digital Systems and Communication",
      lessons: [
        {
          title: "Logic Families, CMOS, and Digital Design",
          summary: "TTL vs CMOS, noise margins, combinational and sequential logic.",
          duration: 11,
          sections: [
            { heading: "Logic families", body: "- **TTL (74LS, 74ALS)**: bipolar, 5 V supply, fast but power-hungry, asymmetric thresholds.\n- **CMOS (4000, 74HC)**: MOSFET-based, very low static power, wide supply range (2–6 V for 74HC, 3–18 V for 4000), high input impedance.\n- **74HCT**: CMOS with TTL-compatible input thresholds, 5 V supply — good for mixing with TTL.\n- **BiCMOS / LVCMOS (3.3 V families: 74LVC)**: modern logic for 3.3 V systems." },
            { heading: "Levels and noise margins", body: "For 74HC at 5 V: input HIGH ≥ 3.5 V (0.7 × VCC), input LOW ≤ 1.5 V (0.3 × VCC). A signal between those levels is undefined. Noise margin = VOH(min) − VIH(min) for the high state. Mixing 3.3 V outputs into 5 V 74HC inputs violates VIH(min): use 74HCT or a level shifter." },
            { heading: "Combinational and sequential logic", body: "**Combinational** circuits (gates, adders, multiplexers, decoders) have outputs that depend only on current inputs. **Sequential** circuits (flip-flops, registers, counters, state machines) store state and depend on past inputs and a clock. Design method: truth table → Boolean simplification (Karnaugh map) → gates, or describe it in Verilog/VHDL." },
            { heading: "Metastability and timing", body: "Asynchronous signals entering a clocked system can violate setup/hold times and cause metastability. Synchronise them with two flip-flops in series. Respect setup and hold times and the maximum clock frequency (sum of path delays)." },
          ],
          activity: "Implement a 2-input XOR from NAND gates using a 74HC00: XOR = NAND(NAND(A, NAND(A,B)), NAND(B, NAND(A,B))). Wire it and verify the truth table with two buttons and an LED.",
          quiz: [
            { type: "mcq", prompt: "Which logic family is CMOS with TTL-compatible input thresholds at 5 V?", options: ["74HCT", "74HC", "74LS", "CD4000"], answer: 0, explanation: "74HCT has TTL-compatible thresholds (VIH ≈ 2 V) with CMOS circuitry and a 5 V supply." },
            { type: "mcq", prompt: "A circuit whose output depends only on its current inputs is called…", options: ["Combinational", "Sequential", "Analog", "Asynchronous"], answer: 0, explanation: "Combinational logic has no memory: output = f(current inputs). Sequential logic also depends on stored state and the clock." },
          ],
        },
        {
          title: "Signal Processing, FPGA, and VLSI Basics",
          summary: "Sampling, FFT, digital filters, and how chips are designed.",
          duration: 11,
          sections: [
            { heading: "Sampling and the Nyquist rule", body: "An ADC samples a signal at rate fs. To reconstruct a signal without aliasing, **fs must be > 2 × the highest frequency** in the signal (**Nyquist**). A 1 kHz audio signal needs more than 2,000 samples/s (audio uses 44,100 or 48,000). An anti-aliasing low-pass filter goes before the ADC. Quantisation error: resolution in bits. SNR ≈ 6.02 × N + 1.76 dB for an ideal N-bit converter." },
            { heading: "Digital filters and FFT", body: "A simple **moving average** is a low-pass FIR filter: average the last N samples. A **FIR** filter computes y[n] = Σ b[k]·x[n−k]. An **IIR** filter uses feedback and needs fewer operations but can be unstable. The **FFT** (Fast Fourier Transform) converts N time samples into N frequency bins: it shows which frequencies are present. On an Arduino, small FFTs (64–256 points) are possible; heavier DSP needs a faster chip." },
            { heading: "FPGA fundamentals", body: "An **FPGA** (field-programmable gate array) contains configurable logic blocks (lookup tables and flip-flops), routing, and I/O. You describe hardware in **Verilog** or **VHDL** and the tools synthesise it into a configuration. Unlike a microcontroller, all logic runs in parallel, so timing is deterministic. Used for high-speed interfaces, DSP pipelines, and prototypes of ASICs." },
            { heading: "VLSI basics", body: "A digital chip is designed in levels: specification → RTL (Verilog/VHDL) → logic synthesis (gate netlist) → place and route (physical standard cells) → verification and sign-off → fabrication on a wafer (CMOS process). **Moore's law** scaling is slowing; modern emphasis is on specialised architectures and chiplets. Learn the flow with open tools (Yosys, OpenROAD) or an FPGA first." },
          ],
          activity: "Write a 4-sample moving average on an Arduino: read A0 ten times, average 4-sample windows, and print the smoothed value next to the raw value while you wiggle the potentiometer. Measure the noise reduction in the Serial Plotter.",
          quiz: [
            { type: "mcq", prompt: "What is the minimum sampling rate for a 5 kHz signal to avoid aliasing?", options: ["More than 10,000 samples/s", "5,000 samples/s", "2,500 samples/s", "1,000 samples/s"], answer: 0, explanation: "Nyquist: fs > 2 × fmax = 10 kHz. Practical systems sample higher to leave room for the anti-aliasing filter." },
            { type: "mcq", prompt: "What does an FPGA contain?", options: ["Configurable logic blocks, flip-flops, routing, and I/O that you program with a hardware description language", "A fixed CPU that runs C only", "Analog amplifiers", "Only memory"], answer: 0, explanation: "An FPGA is programmed at the logic level (LUTs, flip-flops, routing) so you can build your own parallel digital circuits." },
            { type: "fill", prompt: "What does the A in ADC stand for? (one word)", answer: "analog", explanation: "ADC = Analog-to-Digital Converter. It turns a continuous voltage into a number." },
          ],
        },
      ],
    },
  ],
};
