export interface TsQuestion {
  id: string;
  question: string;
  type: "boolean" | "choice";
  options?: string[];
  help?: string;
}

export interface TsCause {
  id: string;
  title: string;
  why: string;
  steps: string[];
  /** All conditions must match the student's answers ("yes"/"no" for boolean questions, the option text for choice questions). */
  when?: Record<string, string | string[]>;
}

export interface TsCategory {
  id: string;
  label: string;
  icon: string;
  description: string;
  questions: TsQuestion[];
  causes: TsCause[];
  generalSteps: string[];
}

const yes = ["yes"];
const no = ["no"];

export const troubleshootingCategories: TsCategory[] = [
  {
    id: "arduino-not-detected",
    label: "Arduino not detected",
    icon: "Usb",
    description: "The computer does not show the Arduino at all (no port appears, no sound when you plug it in).",
    questions: [
      { id: "led_on", question: "Does the ON LED on the board light up when you plug in USB?", type: "boolean" },
      { id: "port_new", question: "Does a new COM / tty port appear in Tools → Port when you plug the board in?", type: "boolean" },
      { id: "cable", question: "Is the USB cable one you have used to transfer data before (not a charge-only cable)?", type: "boolean" },
      { id: "chip", question: "Which USB chip is on your board (look near the USB socket)?", type: "choice", options: ["ATmega16U2 (genuine UNO)", "CH340", "CP2102", "I do not know / cannot see one"] },
    ],
    causes: [
      { id: "power-only-cable", title: "Charge-only USB cable", why: "A charge-only cable has no data wires, so the board powers on but the computer never sees it.", steps: ["Try a different USB cable that you know transfers data (for example the cable that came with a phone or a printer).", "Try another USB port on the computer (prefer ports directly on the PC, not a hub)."], when: { led_on: yes, port_new: no } },
      { id: "no-power", title: "No power over USB", why: "If the ON LED is off, the board is not receiving 5 V from USB.", steps: ["Try another USB port and a different cable.", "Check the board with a multimeter at the 5V pin while on USB (should be ≈ 5 V).", "Never connect USB and an external supply to VIN at the same time unless you know the board's power circuit."], when: { led_on: no } },
      { id: "driver-ch340", title: "Missing CH340 USB driver (clone boards)", why: "Clone boards use a CH340 USB-to-serial chip. Windows needs the CH340 driver (or the WCH driver package), otherwise no COM port appears.", steps: ["Install the CH340 driver from the WCH website.", "Unplug and replug the board.", "Open Device Manager and look under 'Ports (COM & LPT)'."], when: { chip: ["CH340"], port_new: no } },
      { id: "driver-cp2102", title: "Missing CP2102 driver (ESP32 / some boards)", why: "Boards with a CP2102 need the Silicon Labs CP210x VCP driver.", steps: ["Install the CP210x driver from Silicon Labs.", "Replug the board and check the port again."], when: { chip: ["CP2102"], port_new: no } },
      { id: "driver-16u2", title: "Driver / cable issue with the ATmega16U2", why: "Genuine UNO boards use the ATmega16U2 as the USB bridge. Windows 10/11 usually installs the driver automatically.", steps: ["Try another cable and another port first.", "In Device Manager, check for a device with a yellow warning symbol.", "On Windows, reinstall the Arduino IDE drivers (bundled with the installer)."], when: { chip: ["ATmega16U2 (genuine UNO)"], port_new: no } },
    ],
    generalSteps: ["Unplug and replug the board, then reopen Tools → Port.", "Test with a known-good data cable and a different USB port.", "Check Device Manager (Windows) / ls /dev/tty* (Linux) / System Information (macOS) for new serial devices."],
  },
  {
    id: "board-not-connecting",
    label: "Board not connecting / upload fails",
    icon: "PlugZap",
    description: "The port appears, but the upload fails or times out.",
    questions: [
      { id: "board", question: "Which board do you use?", type: "choice", options: ["Arduino UNO", "Arduino Nano", "Arduino Mega", "ESP32"] },
      { id: "error", question: "What does the error message say?", type: "choice", options: ["not in sync / stk500_getsync", "Permission denied / access is denied", "Failed to connect to ESP32", "avrdude: ser_open(): can't open device"] },
      { id: "serial_open", question: "Is the Serial Monitor (or Serial Plotter) open while you upload?", type: "boolean" },
    ],
    causes: [
      { id: "serial-busy", title: "Serial Monitor is holding the port", why: "Only one program can use a serial port at a time. An open Serial Monitor blocks the uploader.", steps: ["Close the Serial Monitor and Serial Plotter, then upload again."], when: { serial_open: yes, error: ["Permission denied / access is denied", "avrdude: ser_open(): can't open device"] } },
      { id: "wrong-board", title: "Wrong board selected", why: "Uploading UNO code with the Nano or Mega board setting uses the wrong protocol and baud rate for the bootloader.", steps: ["Select Tools → Board → Arduino AVR Boards → Arduino Uno (or the exact board you have).", "For a Nano, try Processor → ATmega328P (Old Bootloader) if the upload still fails."], when: { error: ["not in sync / stk500_getsync"] } },
      { id: "bootloader-sync", title: "Bootloader handshake failed (not in sync)", why: "The uploader did not get an answer from the bootloader. Causes: wrong board/port, a program disabling the bootloader, or another program using the port.", steps: ["Close other serial programs and the Serial Monitor.", "Press the reset button on the board just before (or right when) the upload starts.", "For a Nano: choose the Old Bootloader option.", "Check that the RX/TX pins (D0/D1) are not connected to external parts."], when: { error: ["not in sync / stk500_getsync"] } },
      { id: "esp32-connect", title: "ESP32 did not enter the bootloader", why: "Some ESP32 boards need the BOOT button held to start the bootloader, and the USB-serial driver must be installed.", steps: ["Hold BOOT, press and release EN, then release BOOT and start the upload.", "Install the CP210x or CH340 driver.", "Select board 'ESP32 Dev Module' and the correct port.", "Try a data-capable USB cable."], when: { board: ["ESP32"], error: ["Failed to connect to ESP32"] } },
    ],
    generalSteps: ["Close the Serial Monitor, then retry the upload.", "Verify Tools → Board and Tools → Port.", "Press reset just before uploading."],
  },
  {
    id: "port-unavailable",
    label: "Port unavailable",
    icon: "Cable",
    description: "The port is greyed out, missing, or 'in use'.",
    questions: [
      { id: "listed", question: "Is the port listed in Tools → Port at all?", type: "boolean" },
      { id: "other_program", question: "Is another program open (another IDE window, PuTTY, Python script, Serial Monitor) that might use the port?", type: "boolean" },
    ],
    causes: [
      { id: "used-by-other", title: "Port is in use by another program", why: "A serial port can be opened by one program at a time.", steps: ["Close the Serial Monitor, other IDE windows, PuTTY, and any script using the port.", "Replug the board and try again."], when: { listed: yes, other_program: yes } },
      { id: "driver", title: "Port is not listed: driver or cable problem", why: "Without the correct USB driver the operating system creates no serial port.", steps: ["Try another data cable and USB port.", "Install the CH340 or CP210x driver depending on the chip on your board.", "Restart the IDE after installing the driver."], when: { listed: no } },
      { id: "linux-perm", title: "Linux permission problem", why: "On Linux your user needs access to the serial device (dialout group).", steps: ["Run: sudo usermod -a -G dialout $USER", "Log out and back in, then reconnect the board.", "Check the device appears with: ls /dev/ttyUSB* /dev/ttyACM*"], when: { listed: yes } },
    ],
    generalSteps: ["Reconnect the USB cable, wait 2 s, and refresh the port list.", "Only plug in one board while you learn (it avoids port confusion)."],
  },
  {
    id: "compile-errors",
    label: "Code compilation errors",
    icon: "FileWarning",
    description: "The sketch does not compile (red message in the console).",
    questions: [
      { id: "error_line", question: "Does the error message show a file and line number? (e.g. sketch.ino:12:5: error: ...)", type: "boolean" },
      { id: "first_use", question: "Is this the first time you use the libraries or code from this lesson?", type: "boolean" },
    ],
    causes: [
      { id: "read-first-error", title: "Fix the FIRST error only", why: "One syntax error (missing semicolon or brace) often causes many follow-up errors. Fixing the first one usually removes the rest.", steps: ["Read the first error line and go to that line number.", "Check the line above it too: a missing ';' or '}' often points to the next line.", "Compile again after each fix."], when: { error_line: yes } },
      { id: "semicolon-brace", title: "Missing ; or } or a misplaced bracket", why: "Every statement needs a semicolon, and every '{' needs a '}'.", steps: ["Look at the line before the reported line for a missing ';'.", "Count braces: click on a brace in the IDE to highlight its partner.", "Check that loop() and setup() each have a closing '}'."] },
      { id: "case-sensitive", title: "Wrong letter case or spelling", why: "C++ is case-sensitive: DigitalWrite is not digitalWrite; HIGH is not high.", steps: ["Check function names: digitalWrite, analogRead, pinMode, Serial.println.", "Check constants: HIGH, LOW, INPUT, OUTPUT, INPUT_PULLUP, LED_BUILTIN must be uppercase."] },
      { id: "missing-library", title: "Library not installed or wrong #include", why: "Including a library that is not installed gives 'file not found'.", steps: ["Open Tools → Manage Libraries, search for the library from the lesson, and install it.", "Include the matching dependencies (for example Adafruit Unified Sensor with the DHT library).", "Restart the IDE after installing."], when: { first_use: yes } },
    ],
    generalSteps: ["Select the SIGMA sketch (the one with the error), not a file from another folder.", "Paste the full error text into the Troubleshooting Centre or the AI assistant for a specific explanation."],
  },
  {
    id: "library-problems",
    label: "Library installation problems",
    icon: "PackageX",
    description: "The IDE does not find the library or the example does not compile.",
    questions: [
      { id: "found", question: "Did the Library Manager show the library before you clicked Install?", type: "boolean" },
      { id: "zip", question: "Are you installing from a .zip file?", type: "boolean" },
    ],
    causes: [
      { id: "wrong-zip-structure", title: "ZIP has a nested folder", why: "Arduino expects the .h and .cpp files directly inside one folder. A ZIP with an extra folder level fails to install.", steps: ["Extract the ZIP and check that the folder contains the .h file directly.", "Re-zip the inner folder, or copy the folder into Documents/Arduino/libraries.", "Restart the IDE."], when: { zip: yes } },
      { id: "not-found", title: "Library name is different", why: "Some libraries are listed under a different author or name.", steps: ["Search by the function or sensor name (for example 'MFRC522', 'DHT sensor', 'Adafruit SSD1306').", "Read the library description and install the one that matches your lesson.", "Install dependencies too: Adafruit GFX, Adafruit Unified Sensor, Adafruit BusIO."], when: { found: no } },
      { id: "multiple-libs", title: "Several libraries with the same name installed", why: "If two libraries define the same name, the compiler may pick the wrong one.", steps: ["Open the libraries folder (Sketch → Include Library → Manage Libraries; then the folder icon) and remove the duplicates.", "Keep only the library version from the lesson.", "Restart the IDE."] },
    ],
    generalSteps: ["Restart the Arduino IDE after installing or removing libraries.", "Use File → Examples → (library name) to open the library's own example and test it first."],
  },
  {
    id: "sensor-not-detecting",
    label: "Sensor not detecting / no readings",
    icon: "Activity",
    description: "The sensor gives no data, NaN, or always the same value.",
    questions: [
      { id: "power", question: "Did you measure 5 V (or 3.3 V, as the module requires) between the module's VCC and GND with a multimeter?", type: "boolean" },
      { id: "i2c", question: "Is it an I2C sensor (OLED, MPU6050, BMP180, LCD backpack)?", type: "boolean" },
      { id: "read_zero", question: "Does the reading stay at 0, 1023, NaN, or never change?", type: "boolean" },
    ],
    causes: [
      { id: "wiring-power", title: "Power or ground not connected", why: "Most sensors are completely silent without power and a common ground with the Arduino.", steps: ["Check VCC and GND wires at both ends.", "Measure the module supply with a multimeter.", "Make sure the Arduino GND and any external supply GND are connected together."], when: { power: no } },
      { id: "i2c-address", title: "Wrong I2C address or swapped SDA/SCL", why: "I2C devices only answer at their own address (for example OLED 0x3C, MPU6050 0x68, BMP180 0x77).", steps: ["Run an I2C scanner sketch (see the Sensor Interfaces lesson).", "Use the address it finds in your sketch.", "On UNO: SDA = A4, SCL = A5. Do not swap them."], when: { i2c: yes } },
      { id: "pin-mismatch", title: "Sketch pin number does not match the wiring", why: "If the code reads pin 2 but the sensor is on pin 7, the input floats and the reading is random or constant.", steps: ["Compare the pin numbers in the sketch with the actual wires.", "For analog sensors, the pin must be A0–A5 (or the ESP32 analog pin) and read with analogRead().", "For DHT11, check #define DHTPIN and DHTTYPE."], when: { read_zero: yes } },
      { id: "power-only-3v3", title: "Module needs 5 V but is powered from 3.3 V", why: "The UNO's 3.3 V pin supplies only about 50 mA. 5 V modules (HC-SR04, relay, LCD, MQ sensors) may not work or restart.", steps: ["Connect the module VCC to 5 V (unless the datasheet says 3.3 V only, like the RC522 and ESP32 pins).", "For ESP32 projects using 5 V sensors, use a 5 V supply for the module and level-shift its outputs to 3.3 V."] },
    ],
    generalSteps: ["Test the sensor with the library's own example sketch first.", "Print raw values to the Serial Monitor to see whether they change at all.", "Check each jumper wire for continuity with a multimeter."],
  },
  {
    id: "incorrect-readings",
    label: "Incorrect sensor readings",
    icon: "Gauge",
    description: "The sensor works, but the values are wrong, jumpy, or drift.",
    questions: [
      { id: "sensor", question: "Which kind of sensor?", type: "choice", options: ["Analog (LDR, thermistor, soil, MQ)", "DHT11/DHT22", "Ultrasonic HC-SR04", "I2C (BMP180, MPU6050, OLED)"] },
      { id: "jumpy", question: "Are the values jumping around a lot?", type: "boolean" },
    ],
    causes: [
      { id: "analog-noise", title: "Noisy analog reading", why: "Analog sensors and long wires pick up noise, and the ADC has ±1–2 counts of jitter.", steps: ["Average 10–20 readings in software.", "Keep sensor wires short and away from motors and relays.", "Add a 100 nF capacitor from the analog pin to GND for very noisy signals."], when: { jumpy: yes, sensor: ["Analog (LDR, thermistor, soil, MQ)"] } },
      { id: "analog-ref", title: "ADC reference or divider value is different from the assumption", why: "analogRead() measures against the 5 V supply. If USB is at 4.7 V, or the sensor is on the wrong side of the divider, values are reversed or scaled wrongly.", steps: ["Measure the 5 V pin with a multimeter and use that value in your voltage formula.", "Check which side of the divider the sensor is on: LDR on the high side means a darker room gives a HIGHER reading.", "Calibrate two known points (dry/wet, bright/dark) and map between them."], when: { sensor: ["Analog (LDR, thermistor, soil, MQ)"] } },
      { id: "dht-too-fast", title: "DHT read too often or wrong DHT type", why: "DHT11 needs at least 1 s between reads and DHT22 needs 2 s. Using DHT11 in the code with a DHT22 gives wrong values.", steps: ["Use delay(2000) for DHT22 and delay(1000)+ for DHT11.", "Set DHTTYPE to DHT22 for a DHT22 (AM2302) and DHT11 for a DHT11.", "Check the pull-up resistor (10 kΩ) on bare sensors."], when: { sensor: ["DHT11/DHT22"] } },
      { id: "ultrasonic-target", title: "Ultrasonic reflections", why: "Soft, angled, or small targets absorb or deflect the sound. The sensor also needs about 60 ms between readings.", steps: ["Point the sensor straight at a flat hard object.", "Keep at least 60 ms between measurements.", "Use the 0.034 cm/µs formula and check the timeout value.", "Make sure nothing blocks the two round transducers."], when: { sensor: ["Ultrasonic HC-SR04"] } },
      { id: "i2c-calibration", title: "Sensor needs calibration or is not seated", why: "MPU6050 has gyro drift and needs a zero offset; BMP180 altitude depends on sea-level pressure; a loose I2C connection drops bytes.", steps: ["Press the module firmly onto the breadboard and check SDA/SCL.", "For MPU6050: take 200–500 readings at rest and average them as the offset.", "For BMP180: compare with a local weather station pressure.", "Read at a sensible rate (every 100–500 ms)."], when: { sensor: ["I2C (BMP180, MPU6050, OLED)"] } },
    ],
    generalSteps: ["Print raw readings and compare with the printed calculated value.", "Test with a slow, one-reading-per-second loop first."],
  },
  {
    id: "led-not-glowing",
    label: "LED not glowing",
    icon: "Lightbulb",
    description: "An LED connected to a pin or supply does not light.",
    questions: [
      { id: "direction", question: "Is the longer leg (anode) toward the Arduino pin / resistor, and the short leg (flat side) toward GND?", type: "boolean" },
      { id: "resistor", question: "Is there a resistor in series between 100 Ω and 1 kΩ?", type: "boolean" },
      { id: "pinmode", question: "Does the sketch call pinMode(pin, OUTPUT) and digitalWrite(pin, HIGH) (or analogWrite with a value > 0)?", type: "boolean" },
      { id: "code_pin", question: "Does the pin number in the code match the pin the LED is connected to?", type: "boolean" },
    ],
    causes: [
      { id: "reverse", title: "LED is reversed", why: "An LED only conducts from anode to cathode. Reversed, it blocks all current.", steps: ["Turn the LED around: the longer leg goes toward the resistor / pin.", "The flat side of the package marks the cathode."], when: { direction: no } },
      { id: "missing-led-resistor", title: "No series resistor or wrong resistor", why: "Without a resistor the pin may be overloaded or the LED receives no useful current path; a very large resistor (100 kΩ) gives a tiny, invisible current.", steps: ["Use 220 Ω–330 Ω for 5 V LEDs.", "Place the resistor between the pin and the LED anode (in series, not in parallel)."], when: { resistor: no } },
      { id: "code-state", title: "Sketch is not driving the pin HIGH", why: "If the pin is an input or stays LOW, no current flows.", steps: ["Add pinMode(pin, OUTPUT) in setup().", "Add digitalWrite(pin, HIGH) in loop() and test with a simple blink sketch.", "Check the pin number in the sketch matches the wiring."], when: { pinmode: no } },
      { id: "wrong-pin", title: "Pin mismatch", why: "The LED is on D9 but the code drives D13.", steps: ["Read the pin number in the code and follow the wire to the breadboard.", "Remember: analog pins A0–A5 are D14–D19 when used as digital pins."], when: { pinmode: yes, code_pin: no } },
      { id: "breadboard-row", title: "Breadboard connection error", why: "Both legs in the same row group are shorted, or the resistor's second leg is not in the LED row.", steps: ["Put the LED legs in two different row groups.", "Put one resistor leg in the LED anode row and the other leg in a new row.", "Connect the Arduino pin to that new row and the LED cathode row to GND.", "Check with a multimeter in continuity mode (power off)."] },
    ],
    generalSteps: ["Test the LED directly: 5 V → 220 Ω → LED → GND (briefly). If it lights, the LED is fine and the problem is wiring or code.", "Swap in a different LED to rule out a damaged part."],
  },
  {
    id: "buzzer-not-working",
    label: "Buzzer not working",
    icon: "Volume2",
    description: "No sound, a weak click, or the wrong tone.",
    questions: [
      { id: "kind", question: "Which buzzer do you have?", type: "choice", options: ["Active buzzer (beeps with DC)", "Passive buzzer (needs tone())", "Unknown"] },
      { id: "method", question: "How does the sketch drive it?", type: "choice", options: ["tone(pin, frequency)", "digitalWrite(pin, HIGH)", "analogWrite(pin, value)", "No signal at all"] },
      { id: "direct", question: "Is the buzzer connected directly to the pin (+) and GND (−)?", type: "boolean" },
    ],
    causes: [
      { id: "active-with-tone", title: "Active buzzer driven with tone()", why: "An active buzzer has its own oscillator and only needs DC. tone() gives weak clicks on some active types.", steps: ["Use digitalWrite(pin, HIGH) for an active buzzer and LOW for off.", "Not sure? Try both: a short beep with digitalWrite and a tone(8, 1000)."], when: { kind: ["Active buzzer (beeps with DC)"], method: ["tone(pin, frequency)"] } },
      { id: "passive-with-dc", title: "Passive buzzer driven with plain DC", why: "A passive buzzer has no oscillator, so a constant voltage makes no sound (maybe one click).", steps: ["Use tone(pin, 2000) to play a tone.", "Call noTone(pin) to stop it.", "Try frequencies 1000–4000 Hz for a clear beep."], when: { kind: ["Passive buzzer (needs tone())"], method: ["digitalWrite(pin, HIGH)", "analogWrite(pin, value)"] } },
      { id: "polarity", title: "Reversed polarity or missing ground", why: "Buzzers are polarised: + goes to the pin and − to GND.", steps: ["Check the + marking and swap the wires if unsure.", "Connect − to GND and + to the pin."], when: { direct: yes } },
      { id: "current-limit", title: "Pin cannot supply enough current", why: "Some buzzers draw 30 mA or more; an Arduino pin is limited to about 20 mA recommended.", steps: ["Use an NPN transistor (2N2222A) with a 1 kΩ base resistor and a flyback diode to drive the buzzer from 5 V.", "Or use a buzzer module with a transistor built in."] },
    ],
    generalSteps: ["Test the buzzer with an active/passive test sketch: digitalWrite HIGH for 1 s, then tone(8, 1000) for 1 s.", "Measure the voltage at the buzzer pins while the sketch runs."],
  },
  {
    id: "wifi-problems",
    label: "Wi-Fi connection problems",
    icon: "WifiOff",
    description: "The ESP32 does not join the Wi-Fi network or drops the connection.",
    questions: [
      { id: "band", question: "Is your Wi-Fi network 2.4 GHz (not 5 GHz only)?", type: "boolean" },
      { id: "status", question: "What does WiFi.status() report (print it in the Serial Monitor)?", type: "choice", options: ["3 = WL_CONNECTED", "1 = WL_NO_SSID_AVAIL", "4 = WL_CONNECT_FAILED", "6 = WL_DISCONNECTED", "I have not printed it"] },
      { id: "router", question: "Does the router use WPA2/WPA3-Personal with a normal password (no captive portal login)?", type: "boolean" },
    ],
    causes: [
      { id: "band-5g", title: "Network is 5 GHz only", why: "The classic ESP32 supports 2.4 GHz Wi-Fi only.", steps: ["Enable the 2.4 GHz band on your router or connect to a 2.4 GHz SSID.", "On a phone hotspot, enable the 2.4 GHz / 'Maximise compatibility' option."], when: { band: no } },
      { id: "ssid-not-found", title: "SSID not found", why: "The name is case-sensitive and invisible characters count; the signal may also be too weak.", steps: ["Print WiFi.scanNetworks() to list nearby networks and copy the SSID exactly.", "Check that the board is within range (print WiFi.RSSI() after connecting).", "Move closer to the router."], when: { status: ["1 = WL_NO_SSID_AVAIL"] } },
      { id: "auth-fail", title: "Password or security mode problem", why: "A wrong password, a captive-portal network, or WPA3-only mode makes the join fail.", steps: ["Re-enter the password (no trailing spaces).", "Use a WPA2-PSK network or enable WPA2/WPA3 mixed mode.", "A hotspot with a phone works well for testing."], when: { status: ["4 = WL_CONNECT_FAILED"] } },
      { id: "not-waiting", title: "Sketch does not wait for the connection", why: "WiFi.begin() returns immediately. Without waiting for WL_CONNECTED the next code (for example server.begin()) runs too early.", steps: ["Wait in a loop: while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print('.'); }", "Add a timeout and retry so the device recovers from a temporary router outage."], when: { status: ["6 = WL_DISCONNECTED", "I have not printed it"] } },
      { id: "power-brownout", title: "Power supply drops during Wi-Fi transmission", why: "Wi-Fi transmit peaks of 250–500 mA can brown out a weak USB port, causing resets.", steps: ["Use a good USB port or a 5 V supply that can deliver at least 1 A.", "Add a 100–470 µF capacitor across 3V3 and GND near the module if needed.", "Check the Serial Monitor for boot messages repeating (reset loop)."] },
    ],
    generalSteps: ["Start with the File → Examples → WiFi → WiFiScan sketch to confirm the radio works.", "Print WiFi.status() every second during connection attempts."],
  },
  {
    id: "esp32-upload",
    label: "ESP32 upload failures",
    icon: "UploadCloud",
    description: "The ESP32 does not accept the upload.",
    questions: [
      { id: "error", question: "What is the error?", type: "choice", options: ["Failed to connect to ESP32: Timed out waiting for packet header", "A fatal error occurred: Could not open port", "Sketch too big", "Board keeps rebooting after upload"] },
      { id: "boot", question: "Did you try holding the BOOT button while starting the upload?", type: "boolean" },
      { id: "driver", question: "Did you install the CP210x or CH340 USB driver for your board?", type: "boolean" },
    ],
    causes: [
      { id: "boot-mode", title: "Board not in bootloader mode", why: "Some ESP32 DevKit boards do not auto-reset into the bootloader for uploads.", steps: ["Hold BOOT, press and release EN, then release BOOT. Start the upload. Press EN once after it finishes.", "Try a different USB cable (data capable) and a port directly on the computer."], when: { error: ["Failed to connect to ESP32: Timed out waiting for packet header"], boot: no } },
      { id: "driver-missing", title: "USB-serial driver missing/wrong", why: "Many ESP32 boards use CP2102 or CH340 chips. Without the driver, the port does not open or uploads fail.", steps: ["Look at the small square chip near the USB socket (CP2102 or CH340) and install the matching driver.", "Replug and select the new port in Tools → Port."], when: { driver: no } },
      { id: "port-in-use", title: "Port busy or wrong port", why: "A serial monitor or another program is holding the port, or the selected port belongs to a different device.", steps: ["Close the Serial Monitor and other programs.", "Unplug all other boards and replug the ESP32 so only one new port appears.", "Select that port and the 'ESP32 Dev Module' board."], when: { error: ["A fatal error occurred: Could not open port"] } },
      { id: "partition", title: "Sketch larger than the default partition", why: "Large sketches (Wi-Fi + BLE + libraries) can exceed the default app partition.", steps: ["Tools → Partition Scheme → Huge APP (3 MB No OTA/1 MB SPIFFS) or a larger app partition.", "Remove unused libraries and large string constants."], when: { error: ["Sketch too big"] } },
      { id: "boot-loop", title: "Boot loop after upload", why: "Often the sketch calls exit, the watchdog fires, or the flash mode is wrong. Repeated boot messages in the Serial Monitor (115200) confirm it.", steps: ["Open the Serial Monitor at 115200 baud and read the reset reason printed at boot.", "Check that your loop() returns (no tight while(true) without a delay or yield).", "Try uploading a minimal blink sketch to confirm the board is healthy."], when: { error: ["Board keeps rebooting after upload"] } },
    ],
    generalSteps: ["Hold BOOT while pressing EN to force bootloader mode.", "Install the CP210x or CH340 driver.", "Use a short data-capable USB cable."],
  },
  {
    id: "oled-display",
    label: "OLED / LCD display problems",
    icon: "Monitor",
    description: "The display stays blank, shows garbage, or does not refresh.",
    questions: [
      { id: "kind", question: "Which display?", type: "choice", options: ["OLED SSD1306 (I2C)", "LCD 1602 with I2C backpack"] },
      { id: "backlight", question: "Is the LCD backlight on or the OLED powered (check 5 V / 3.3 V and GND)?", type: "boolean" },
      { id: "scanner", question: "Did an I2C scanner sketch find the display address?", type: "choice", options: ["Yes, at 0x3C", "Yes, at 0x3D", "Yes, at 0x27", "Yes, at 0x3F", "No address found", "I have not run a scanner"] },
    ],
    causes: [
      { id: "no-power", title: "Display has no power", why: "Without VCC and GND the display controller never starts.", steps: ["Check VCC and GND with a multimeter at the display pins.", "OLED modules accept 3.3–5 V; the LCD backpack needs 5 V."], when: { backlight: no } },
      { id: "address", title: "Wrong I2C address in the sketch", why: "The constructor must use the address the scanner found. OLEDs are usually 0x3C (sometimes 0x3D); LCD backpacks 0x27 or 0x3F.", steps: ["Run the I2C scanner and put the found address in the sketch.", "For the OLED: display.begin(SSD1306_SWITCHCAPVCC, 0x3C);", "For the LCD: LiquidCrystal_I2C lcd(0x27, 16, 2);"], when: { scanner: ["Yes, at 0x3D", "Yes, at 0x27", "Yes, at 0x3F", "Yes, at 0x3C"] } },
      { id: "no-address", title: "No I2C device found", why: "SDA/SCL are swapped, loose, or the display is not powered.", steps: ["On UNO: SDA → A4, SCL → A5. On ESP32 default: SDA → GPIO21, SCL → GPIO22.", "Check the wires are fully pushed into the breadboard.", "Check that VCC and GND are not swapped."], when: { scanner: ["No address found"] } },
      { id: "contrast", title: "LCD contrast too low", why: "The HD44780 needs the correct bias voltage on its contrast pin; the backpack has a small potentiometer for this.", steps: ["Turn the contrast potentiometer on the back of the I2C backpack slowly until characters appear.", "If the screen shows blocks, the contrast is too high: turn it the other way."], when: { kind: ["LCD 1602 with I2C backpack"], backlight: yes } },
      { id: "no-display-call", title: "Buffer drawn but never sent (OLED)", why: "Adafruit SSD1306 draws into RAM; nothing appears until display.display() is called.", steps: ["Call display.clearDisplay() at the start of each frame.", "Draw text or shapes.", "Call display.display() at the end."], when: { kind: ["OLED SSD1306 (I2C)"] } },
    ],
    generalSteps: ["Run the I2C scanner first — it tells you immediately if the bus and address are right.", "Use the library's example sketch to test the display before your own code."],
  },
  {
    id: "power-supply",
    label: "Power supply problems",
    icon: "BatteryWarning",
    description: "Resets, heat, dim LEDs, or the board shuts down when a load switches on.",
    questions: [
      { id: "symptom", question: "What happens?", type: "choice", options: ["Arduino resets when a motor/servo/relay starts", "Regulator or component gets very hot", "ESP32 resets when Wi-Fi transmits", "LED is dim or flickers"] },
      { id: "supply", question: "What powers the project right now?", type: "choice", options: ["USB from a computer", "USB charger", "9 V battery", "External adapter / bench supply"] },
    ],
    causes: [
      { id: "motor-on-5v", title: "Motor/servo/relay powered from the Arduino 5 V pin", why: "Motors and relays draw far more current than the board's regulator or USB supply can give. The 5 V rail dips and the chip resets.", steps: ["Power motors, servos and relays from a separate supply (for example 4×AA or a 5 V 2 A adapter).", "Connect the external supply GND to the Arduino GND.", "Add a 100–470 µF capacitor near the motor driver if needed."], when: { symptom: ["Arduino resets when a motor/servo/relay starts"] } },
      { id: "linear-heat", title: "Linear regulator overheating", why: "Power lost in a linear regulator is (Vin − Vout) × I. A 12 V input at 300 mA gives over 2 W of heat in a 7805.", steps: ["Lower the input voltage to 7–9 V if possible.", "Add a heatsink, or use a buck converter module (much more efficient).", "Do not power motors through the Arduino's barrel jack."], when: { symptom: ["Regulator or component gets very hot"] } },
      { id: "esp32-brownout", title: "ESP32 brown-out during Wi-Fi", why: "Wi-Fi transmission peaks around 250–500 mA. Weak USB ports or long thin cables drop the voltage.", steps: ["Use a 5 V supply rated for at least 1 A or a good USB port.", "Use a short, thick USB cable.", "Add a 470 µF capacitor across 3V3 and GND."], when: { symptom: ["ESP32 resets when Wi-Fi transmits"] } },
      { id: "battery-sag", title: "Battery voltage sags under load", why: "A 9 V battery has high internal resistance and cannot supply motor or pump current for long.", steps: ["Use AA cells in parallel/series packs, a Li-ion pack with protection, or an adapter for loads above ~100 mA.", "Measure the battery voltage while the load is on: if it drops far below nominal, the battery is too weak."], when: { supply: ["9 V battery"] } },
      { id: "dim-led", title: "Load gets too little voltage or current", why: "Resistor too large, PWM duty too low, or a weak supply.", steps: ["Check the resistor value and LED forward voltage.", "Measure the voltage across the LED while it should be on.", "For PWM, check the analogWrite value (0–255)."], when: { symptom: ["LED is dim or flickers"] } },
    ],
    generalSteps: ["Measure the 5 V and 3.3 V rails with a multimeter while the circuit is running.", "Calculate the current budget: sum every load and compare with the supply rating."],
  },
  {
    id: "circuit-connection",
    label: "Circuit connection errors",
    icon: "Cable",
    description: "The wiring does not work as expected: short, open, or wrong breadboard row.",
    questions: [
      { id: "heat", question: "Does anything get hot or does the supply shut down when powered?", type: "boolean" },
      { id: "continuity", question: "Did you check the connections with a multimeter in continuity mode (power off)?", type: "boolean" },
      { id: "diagram", question: "Are you following a circuit diagram or the Circuit Lab validation?", type: "boolean" },
    ],
    causes: [
      { id: "short", title: "Short circuit (possible!)", why: "Power off. A direct 5 V–GND connection can damage the board or USB port.", steps: ["Disconnect power immediately.", "Check for wires bridging 5 V to GND, or component legs touching.", "Use the multimeter in continuity mode between 5 V and GND: a beep means a short.", "Fix the short, then power on with a current-limited supply if available."], when: { heat: yes } },
      { id: "breadboard-short", title: "Breadboard row groups", why: "Holes a–e in one row are connected, and f–j in one row are connected. Putting both legs of a part in the same group shorts it.", steps: ["Move each leg to a different row group.", "Use the centre channel for DIP ICs.", "Trace every connection with a jumper colour code: red = 5 V, black = GND."] },
      { id: "open", title: "Open circuit (missing connection)", why: "One missing jumper, a resistor leg in the wrong row, or a wire not pushed in fully breaks the path.", steps: ["With power off, use continuity mode to verify each wire from end to end.", "Wiggle each jumper: weak spring contacts are common on old breadboards.", "Compare your build with the Circuit Lab: open the lab, rebuild it there, and read the validation messages."], when: { continuity: no } },
      { id: "polarity", title: "Component polarity or pinout", why: "LEDs, diodes, electrolytic capacitors, transistors, and many modules are polarised, and pinouts differ between parts.", steps: ["LED/diode: cathode (band, short leg) goes to GND.", "Electrolytic capacitor: '+' leg to the higher voltage.", "Transistor: check the exact part's datasheet (BC547 is C–B–E, 2N2222A is E–B–C in TO-92).", "Modules: read the pin labels on the board."], when: { diagram: no } },
    ],
    generalSteps: ["Use the Circuit Lab in this platform to rebuild the circuit and read the validation messages.", "Check power and ground first, then signals, then code."],
  },
];

export function findCategory(id: string) {
  return troubleshootingCategories.find((c) => c.id === id);
}

/** Evaluates a category's causes against the student's answers. Returns matched causes (always-possible ones first when no condition). */
export function analyzeTroubleshooting(categoryId: string, answers: Record<string, string | boolean>, description: string) {
  const cat = findCategory(categoryId);
  if (!cat) return null;
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers || {})) {
    if (typeof v === "boolean") normalized[k] = v ? "yes" : "no";
    else if (v !== undefined && v !== null && String(v).trim() !== "") normalized[k] = String(v);
  }
  const matched = cat.causes.filter((cause) => {
    if (!cause.when) return true;
    return Object.entries(cause.when).every(([k, expected]) => {
      const got = normalized[k];
      if (got === undefined) return false;
      const opts = Array.isArray(expected) ? expected : [expected];
      return opts.includes(got);
    });
  });
  const specific = matched.filter((c) => c.when);
  const general = matched.filter((c) => !c.when);
  // If some questions were left unanswered, include the conditional causes that could still apply so the student gets full guidance.
  const unanswered = cat.questions.filter((q) => normalized[q.id] === undefined);
  const fallback = cat.causes.filter((c) => c.when && !specific.includes(c) && !general.includes(c));
  const text = (description || "").toLowerCase();
  const extra: string[] = [];
  if (/\b(smoke|smell|burn|hot)\b/.test(text)) extra.push("Stop and disconnect power. Do not touch hot parts. Find the cause before powering on again.");
  if (/\b(mains|230|110|wall socket)\b/.test(text)) extra.push("Mains voltage can kill. Work on mains circuits only with a qualified supervisor and certified equipment.");
  if (/\b(li-?ion|lipoly|lipo)\b/.test(text)) extra.push("Li-ion/LiPo cells can catch fire if shorted, overcharged, or damaged. Use a protection board and the correct charger.");

  return {
    category: { id: cat.id, label: cat.label, icon: cat.icon },
    answeredCount: cat.questions.length - unanswered.length,
    questionCount: cat.questions.length,
    likelyCauses: [...specific, ...general].map((c) => ({ id: c.id, title: c.title, why: c.why, steps: c.steps })),
    otherPossibleCauses: fallback.map((c) => ({ id: c.id, title: c.title, why: c.why, steps: c.steps })),
    generalSteps: cat.generalSteps,
    safetyNotes: extra,
    unansweredQuestions: unanswered.map((q) => q.question),
    note: "This analysis is rule-based guidance from common faults. It cannot see your hardware. Always check your own measurements.",
  };
}
