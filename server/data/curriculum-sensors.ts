import type { CourseInput } from "./curriculum-types";

export const level4: CourseInput = {
  slug: "sensors-and-actuators",
  title: "Sensors and Actuators",
  subtitle: "Level 4 · Let your Arduino sense and move the world",
  description:
    "Learn how sensors and actuators talk to a microcontroller: analog, digital, PWM, I2C, SPI, UART and 1-Wire. Wire and program temperature, distance, motion, gas, light, RFID, IMU, weight, GPS, servo, motor, relay, buzzer, OLED and LCD modules.",
  category: "Sensors",
  difficulty: "Intermediate",
  level: 4,
  pathKey: "sensors",
  accent: "violet",
  icon: "Radio",
  modules: [
    {
      title: "Sensor Interfaces",
      lessons: [
        {
          title: "Digital, Analog, PWM, I2C, SPI, UART, 1-Wire",
          summary: "The interface types you must recognise before wiring any module.",
          duration: 12,
          sections: [
            { heading: "Why interfaces matter", body: "A sensor's interface tells you which Arduino pins to use, how fast it is, and how many wires it needs. Check the module's pin labels and datasheet **before** wiring." },
            { heading: "The seven interfaces", body: "- **Digital input/output**: one pin, HIGH or LOW. Buttons, PIR OUT, relay IN, IR sensor OUT. Simple and slow.\n- **Analog input**: a voltage on A0–A5, read with `analogRead()` (10-bit on UNO, 12-bit on ESP32). LDR, thermistor, potentiometer, MQ sensors, soil sensor.\n- **PWM**: a fast square wave on pins 3, 5, 6, 9, 10, 11 used with `analogWrite()`. LEDs, motors, servos (Servo library uses its own timing).\n- **I2C**: two wires, **SDA** and **SCL**, with a clock and addresses. Many devices share the same two wires. UNO: A4 = SDA, A5 = SCL. 3.3 V signals on most modules. OLED, LCD backpack, MPU6050, BMP180.\n- **SPI**: four wires: **MOSI, MISO, SCK, SS/CS**. Fast, one device per CS pin. UNO: D11, D12, D13, D10. RFID RC522, SD cards, displays.\n- **UART**: two wires, **TX and RX**, asynchronous, baud-rate based. GPS, Bluetooth HC-05, ESP8266 AT modules, USB serial. UNO hardware serial is D0/D1; use SoftwareSerial on other pins.\n- **1-Wire**: one data wire plus ground, with a 4.7 kΩ pull-up. DS18B20 temperature sensors; many can share one wire." },
            { heading: "Voltage compatibility", body: "Arduino UNO logic is **5 V**. ESP32 logic is **3.3 V and NOT 5 V tolerant**. A 5 V sensor output connected to an ESP32 pin can damage it: use a resistor divider or a level shifter. A 3.3 V output into a 5 V UNO input usually works (above the 0.6 × VCC threshold ≈ 3 V), but is marginal. Check before you wire." },
            { heading: "Finding the pins", body: "The fastest way to find an I2C device is an **I2C scanner** sketch that prints every address that answers. Use it before you debug a display or sensor." },
          ],
          code: {
            language: "arduino",
            source: "#include <Wire.h>\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();\n  Serial.println(\"I2C scanner\");\n}\n\nvoid loop() {\n  for (byte address = 1; address < 127; address++) {\n    Wire.beginTransmission(address);\n    if (Wire.endTransmission() == 0) {\n      Serial.print(\"Found device at 0x\");\n      Serial.println(address, HEX);\n    }\n  }\n  delay(5000);\n}",
            lines: [
              { line: "Wire.begin();", text: "Start the I2C bus on the default pins: A4 (SDA) and A5 (SCL) on the UNO." },
              { line: "Wire.beginTransmission(address);", text: "Begin a transaction to one address on the bus." },
              { line: "if (Wire.endTransmission() == 0)", text: "endTransmission returns 0 when a device acknowledged its address. A typical OLED answers at 0x3C." },
            ],
          },
          expectedOutput: "The Serial Monitor prints every I2C address that answers, for example 'Found device at 0x3C' for an OLED.",
          activity: "Connect an I2C display (or any I2C module) and run the scanner. Write down the address. Then look at the module's labels: can you point to SDA, SCL, VCC, GND?",
          quiz: [
            { type: "pin", prompt: "On an Arduino UNO, which pins are the hardware I2C SDA and SCL?", options: ["A4 = SDA, A5 = SCL", "D0 = SDA, D1 = SCL", "D10 = SDA, D11 = SCL", "A0 = SDA, A1 = SCL"], answer: 0, explanation: "On the UNO, SDA is A4 and SCL is A5. Other boards have different pins (ESP32 default: 21 and 22)." },
            { type: "mcq", prompt: "Which interface uses MOSI, MISO, SCK and CS pins?", options: ["SPI", "I2C", "UART", "1-Wire"], answer: 0, explanation: "SPI uses MOSI, MISO, SCK, and one chip-select (CS/SS) per device. I2C uses only SDA and SCL." },
            { type: "mcq", prompt: "Which interface do the DS18B20 and DHT11 use?", options: ["DHT11: single-wire custom protocol; DS18B20: 1-Wire", "Both use I2C", "Both use SPI", "Both use UART"], answer: 0, explanation: "DHT11 uses its own single-wire protocol with the DHT library. DS18B20 uses the 1-Wire protocol with a 4.7 kΩ pull-up." },
          ],
        },
      ],
    },
    {
      title: "Environmental Sensors",
      lessons: [
        {
          title: "Temperature and Humidity: DHT11 and DHT22",
          summary: "Read climate data reliably and handle failed reads.",
          duration: 12,
          sections: [
            { heading: "The sensors", body: "**DHT11**: 0–50 °C (±2 °C), 20–80% RH (±5%), whole-number readings, one read per second.\n\n**DHT22 (AM2302)**: −40 to 80 °C (±0.5 °C), 0–100% RH (±2–5%), decimal readings, one read per 2 seconds.\n\nBoth use a **single data wire** with a custom timing protocol, not I2C. The 3-pin modules include the pull-up resistor; a bare 4-pin part needs 4.7 kΩ–10 kΩ from DATA to VCC." },
            { heading: "Wiring", body: "VCC → 5 V (DHT11 and DHT22 both work at 3.3 V or 5 V), GND → GND, DATA → D2. Install the **DHT sensor library** by Adafruit (it also needs Adafruit Unified Sensor)." },
            { heading: "Reading and error handling", body: "DHT reads fail sometimes (timing errors, long wires, reads that are too fast). Always check `isnan()` before using the value. Use the right `DHTTYPE`; a DHT22 read with the DHT11 type gives wrong numbers." },
          ],
          code: {
            language: "arduino",
            source: "#include <DHT.h>\n#define DHTPIN 2\n#define DHTTYPE DHT22\nDHT dht(DHTPIN, DHTTYPE);\n\nvoid setup() {\n  Serial.begin(9600);\n  dht.begin();\n}\n\nvoid loop() {\n  float t = dht.readTemperature();\n  float h = dht.readHumidity();\n  if (isnan(t) || isnan(h)) {\n    Serial.println(\"DHT read failed\");\n  } else {\n    Serial.print(\"Temp: \"); Serial.print(t); Serial.println(\" C\");\n    Serial.print(\"Humidity: \"); Serial.print(h); Serial.println(\" %\");\n  }\n  delay(2000);\n}",
            lines: [
              { line: "#define DHTTYPE DHT22", text: "Tells the library which protocol to use. Change it to DHT11 for a DHT11 sensor." },
              { line: "DHT dht(DHTPIN, DHTTYPE);", text: "Create the sensor object on pin 2." },
              { line: "if (isnan(t) || isnan(h)) {", text: "Not-a-number check. A failed read returns NaN; do not print or act on it." },
              { line: "delay(2000);", text: "DHT22 needs 2 s between reads; DHT11 needs 1 s. Reading faster returns stale or failed data." },
            ],
          },
          expectedOutput: "Temp: 25.40 C / Humidity: 48.30 % (DHT22), or whole numbers like Temp: 26.00 C / Humidity: 48.00 % (DHT11).",
          activity: "Upload the sketch, open the Serial Plotter, then breathe gently on the sensor and watch humidity rise. Try a reading every 500 ms and see how often 'DHT read failed' appears.",
          quiz: [
            { type: "mcq", prompt: "What is the minimum time between two DHT22 readings?", options: ["2 seconds", "100 ms", "10 ms", "1 minute"], answer: 0, explanation: "The DHT22 needs about 2 s between reads. Faster reads fail or return the same value." },
            { type: "troubleshoot", prompt: "A DHT11 prints NaN every time. Which fix should you try first?", options: ["Check VCC and GND, and add a 10 kΩ pull-up on DATA for a bare sensor", "Change the Arduino clock speed", "Use a 100 Ω pull-up", "Connect DATA to an analog pin"], answer: 0, explanation: "Check power, ground, and the DATA pull-up. Also confirm the data pin number in the sketch and that the module is not a bare part without a pull-up." },
          ],
        },
        {
          title: "Ultrasonic Distance: HC-SR04",
          summary: "Send a trigger pulse, time the echo, and convert time to distance.",
          duration: 11,
          sections: [
            { heading: "Working principle", body: "The HC-SR04 sends a 40 kHz ultrasonic burst when TRIG is pulsed HIGH for 10 µs. It then sets ECHO HIGH for the time the sound takes to travel to an object and back. Distance = echo time × speed of sound / 2. Speed of sound ≈ 0.034 cm/µs. So **distance (cm) = echo µs × 0.034 / 2**." },
            { heading: "Wiring", body: "VCC → 5 V, GND → GND, TRIG → D9, ECHO → D10. Range 2–400 cm, accuracy about ±3 mm. Supply current about 15 mA.\n\nESP32 warning: ECHO outputs 5 V. Use a divider (1 kΩ from ECHO to the pin, 2 kΩ from the pin to GND) to bring it down to about 3.3 V." },
            { heading: "pulseIn and timeouts", body: "`pulseIn(ECHO, HIGH, 30000)` waits for the echo pulse and gives up after 30 ms. It returns 0 on timeout: that means no echo (object too far or too soft). `pulseIn` blocks the sketch while waiting, which is fine for simple projects but not for multi-tasking." },
          ],
          code: {
            language: "arduino",
            source: "const int TRIG = 9, ECHO = 10;\n\nfloat measureDistanceCm() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  unsigned long duration = pulseIn(ECHO, HIGH, 30000);\n  if (duration == 0) return -1;      // no echo\n  return duration * 0.034 / 2.0;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  float d = measureDistanceCm();\n  if (d < 0) Serial.println(\"Out of range\");\n  else { Serial.print(d); Serial.println(\" cm\"); }\n  delay(100);\n}",
            lines: [
              { line: "digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);", text: "Send the 10 µs trigger pulse that starts one measurement." },
              { line: "unsigned long duration = pulseIn(ECHO, HIGH, 30000);", text: "Measure how long ECHO stays HIGH, in microseconds. Give up after 30 ms." },
              { line: "if (duration == 0) return -1;", text: "A timeout means no echo came back: report out of range instead of a fake distance." },
              { line: "return duration * 0.034 / 2.0;", text: "Convert time to distance. Divide by 2 because the sound travels there and back." },
            ],
          },
          expectedOutput: "About 30.0 cm for an object 30 cm in front of the sensor (small errors are normal). 'Out of range' when nothing reflects the sound.",
          activity: "Upload the sketch. Hold a book at 10 cm, 30 cm, and 60 cm and compare the printed values with a ruler. Move the sensor to point at a curtain: what happens to the reading and why?",
          quiz: [
            { type: "output", prompt: "pulseIn returns 1000 µs. What distance does the formula give?", options: ["17 cm", "34 cm", "3.4 cm", "340 cm"], answer: 0, code: "distance = duration * 0.034 / 2.0;", explanation: "1000 × 0.034 / 2 = 17 cm." },
            { type: "mcq", prompt: "Why must ECHO be divided down before an ESP32 pin?", options: ["ECHO outputs a 5 V pulse and ESP32 pins are 3.3 V only", "ESP32 cannot read pulses", "The divider makes the reading more accurate", "To increase the current"], answer: 0, explanation: "The HC-SR04 runs on 5 V, so ECHO is a 5 V signal. ESP32 GPIOs are not 5 V tolerant. A 1 kΩ / 2 kΩ divider gives about 3.3 V." },
          ],
        },
        {
          title: "Motion, Flame, Gas, and Air Quality",
          summary: "PIR, flame sensor, MQ-series sensors: digital triggers and analog levels.",
          duration: 12,
          sections: [
            { heading: "PIR motion sensor (HC-SR501)", body: "Detects moving warm bodies by changes in infrared. Supply 4.5–20 V; OUT is 3.3 V HIGH when motion is detected, for an adjustable 2.5–300 s. Sensitivity pot adjusts range (about 3–7 m). There is a ~60 s warm-up after power-on. OUT → D2, read with `digitalRead`." },
            { heading: "Flame sensor", body: "Detects IR light from flames (760–1100 nm). The analog output **drops** as more flame IR reaches it; DOUT goes LOW above a threshold set by the pot. Sunlight also contains IR, so shade it from direct sun. Not a certified fire alarm." },
            { heading: "MQ-series gas sensors (MQ-135, MQ-2, MQ-7…)", body: "A heated tin-dioxide element changes resistance when gases are present. The heater needs **5 V at about 150 mA** — USB power can sag. The analog output rises in clean air and falls as gas concentration rises (module dependent — measure). Readings need minutes of warm-up and are **not calibrated ppm** without the sensor curve and a calibration procedure. Use them for relative air-quality trends, never as life-safety devices." },
            { heading: "Reading strategy", body: "Take several analog samples, average them, and compare against a baseline. Also read the digital threshold output if you just need a trigger." },
          ],
          code: {
            language: "arduino",
            source: "const int PIR = 2;\nconst int MQ135 = A0;\nconst int FLAME = A1;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(PIR, INPUT);\n  pinMode(FLAME, INPUT);\n}\n\nint readAverage(int pin, int samples) {\n  long sum = 0;\n  for (int i = 0; i < samples; i++) { sum += analogRead(pin); delay(5); }\n  return sum / samples;\n}\n\nvoid loop() {\n  int motion = digitalRead(PIR);\n  int air = readAverage(MQ135, 10);\n  int flame = analogRead(FLAME);\n  Serial.print(\"PIR=\"); Serial.print(motion);\n  Serial.print(\" MQ135=\"); Serial.print(air);\n  Serial.print(\" flame=\"); Serial.println(flame);\n  delay(500);\n}",
            lines: [
              { line: "pinMode(PIR, INPUT);", text: "The PIR output is a digital signal; no pull-up is needed because the module drives the pin." },
              { line: "int readAverage(int pin, int samples) {", text: "A helper that averages several ADC readings to reduce noise." },
              { line: "long sum = 0;", text: "Use long for the sum: 10 samples × 1023 = 10230, which overflows an int (max 32767 is fine, but for more samples long is safer)." },
              { line: "air = readAverage(MQ135, 10);", text: "Average 10 readings of the gas sensor on A0." },
            ],
          },
          expectedOutput: "PIR=1 after motion and 0 otherwise; MQ135 values rise in clean air and fall near smoke or alcohol; flame value falls near a flame.",
          activity: "Wire a PIR to D2 and an LED to D13. Turn the LED on for 5 s after motion, using millis() so the sensor keeps being read. Then connect a flame sensor on A0 and watch the reading change with a lighter (with care).",
          quiz: [
            { type: "mcq", prompt: "The output of an HC-SR501 PIR module is…", options: ["Digital HIGH for a set time when motion is detected", "An analog voltage proportional to distance", "An I2C data stream", "A PWM signal"], answer: 0, explanation: "The PIR module has a digital output that goes HIGH for the time set by the on-board potentiometer." },
            { type: "troubleshoot", prompt: "An MQ-135 module gives unstable readings and gets hot. What should you check?", options: ["The 5 V supply can supply the ~150 mA heater current, and the sensor has warmed up", "The I2C address", "The crystal frequency", "The EEPROM"], answer: 0, explanation: "MQ sensors have a heater that needs a solid 5 V at about 150 mA. Weak USB power causes unstable readings. They also need minutes of warm-up." },
            { type: "tf", prompt: "An MQ-135 analog reading can be used directly as an accurate ppm value.", answer: false, explanation: "Raw readings are relative. Converting to ppm needs the sensor's Rs/R0 curve and a calibration in known gas concentrations." },
          ],
        },
        {
          title: "Light, Soil Moisture, and Rain Sensors",
          summary: "Resistive sensors in voltage dividers, and good calibration habits.",
          duration: 10,
          sections: [
            { heading: "LDR", body: "Resistance falls as light rises. With a 10 kΩ fixed resistor, a divider gives an ADC reading that rises or falls with light depending on which side the LDR is on. Typical values: about 10–20 kΩ at 10 lux, about 1 MΩ in the dark (after 10 s)." },
            { heading: "Soil moisture (FC-28 type)", body: "Two exposed probes measure soil conductivity. More water → lower resistance → analog reading changes. Calibrate two limits in your own soil: **dry in air** and **wet in water**. Read the direction of change; some modules output higher voltage when dry, some when wet. Continuous DC on the probe corrodes it quickly: power the module from a digital pin and switch it on only during a reading." },
            { heading: "Rain sensor (FC-37 type)", body: "A conductive grid on a plate. Water bridges the tracks and changes the analog output. Same limits as soil probes: dry it, calibrate, and avoid continuous power to reduce corrosion." },
            { heading: "Calibration method", body: "1. Record the reading in the dry state. 2. Record the reading in the wet state. 3. Use `map()` or a threshold halfway between. 4. Print both raw and mapped values in the Serial Monitor during testing." },
          ],
          code: {
            language: "arduino",
            source: "const int SOIL_POWER = 7;   // power the probe only while reading\nconst int SOIL_A0 = A0;\nconst int LDR_A0 = A1;\nconst int LED = 9;\n\nint readSoil() {\n  digitalWrite(SOIL_POWER, HIGH);\n  delay(10);\n  int value = analogRead(SOIL_A0);\n  digitalWrite(SOIL_POWER, LOW);\n  return value;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(SOIL_POWER, OUTPUT);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  int soil = readSoil();\n  int light = analogRead(LDR_A0);\n  Serial.print(\"soil=\"); Serial.print(soil);\n  Serial.print(\" light=\"); Serial.println(light);\n  analogWrite(LED, map(light, 0, 1023, 255, 0)); // bright LED when dark\n  delay(1000);\n}",
            lines: [
              { line: "digitalWrite(SOIL_POWER, HIGH);", text: "Power the soil sensor from a GPIO only for the measurement, which greatly slows probe corrosion." },
              { line: "int readSoil() {", text: "A function that returns one calibrated soil reading with the measurement pulse included." },
              { line: "analogWrite(LED, map(light, 0, 1023, 255, 0));", text: "Invert the light reading so the LED is bright when it is dark: the night-lamp behaviour." },
            ],
          },
          expectedOutput: "Soil values change strongly between dry air and wet soil; light values fall when the LDR is covered. The LED on D9 gets brighter in darkness.",
          activity: "Calibrate your soil sensor: write down the reading in a dry cup of soil and after adding water. Then change the sketch so an LED turns on when the soil is dry.",
          quiz: [
            { type: "troubleshoot", prompt: "A soil moisture sensor's probe becomes green and crusty after a week. What is the cause?", options: ["Continuous DC current on the exposed probes causes electrolysis and corrosion", "The Arduino is too fast", "The soil is too dry", "The LED is on pin 9"], answer: 0, explanation: "Resistive probes corrode when powered continuously. Power them only during readings (from a GPIO) or use a capacitive sensor." },
            { type: "mcq", prompt: "An LDR is in the top half of a divider (between 5 V and A0), with 10 kΩ from A0 to GND. When it gets darker, the LDR resistance rises, so the ADC reading…", options: ["Rises", "Falls", "Stays the same", "Becomes negative"], answer: 0, explanation: "V(A0) = 5 V × Rfixed / (Rldr + Rfixed). A larger Rldr gives a larger share to the 10 kΩ resistor, so the voltage rises. Darker → higher reading." },
          ],
        },
      ],
    },
    {
      title: "Digital Sensors and Modules",
      lessons: [
        {
          title: "RFID RC522 and IMU MPU6050",
          summary: "SPI for the card reader, I2C for the motion sensor.",
          duration: 13,
          sections: [
            { heading: "RFID RC522 (SPI)", body: "Reads 13.56 MHz MIFARE cards and tags. Wiring on UNO: **3.3V → 3.3 V**, GND → GND, SDA(SS) → D10, SCK → D13, MOSI → D11, MISO → D12, RST → D9. Power it from **3.3 V** — several modules fail or are damaged on 5 V.\n\nInstall the MFRC522 library (by GithubCommunity). Each card has a unique UID. Store allowed UIDs and compare them for access control." },
            { heading: "MPU6050 (I2C)", body: "6-axis IMU: 3-axis accelerometer (±2/4/8/16 g) and 3-axis gyroscope (±250…2000 °/s). I2C address **0x68** (AD0 low). On the GY-521 module, VCC accepts 3.3–5 V, SDA → A4, SCL → A5. The accelerometer measures gravity plus motion; the gyroscope measures rotation rate. A gyroscope reading drifts and must be calibrated at start-up." },
            { heading: "Combining sensors", body: "RC522 uses SPI (pins 10–13), MPU6050 uses I2C (A4/A5), so both can be used at the same time. Remember that pin 13 is also the on-board LED: it may flicker during SPI traffic." },
          ],
          code: {
            language: "arduino",
            source: "#include <SPI.h>\n#include <MFRC522.h>\n\nMFRC522 rfid(10, 9);            // SS, RST\nconst byte ALLOWED[4] = {0x4A, 0x2B, 0x9C, 0x1F};\n\nbool uidMatches(byte *uid, byte size) {\n  if (size != 4) return false;\n  for (byte i = 0; i < 4; i++) if (uid[i] != ALLOWED[i]) return false;\n  return true;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  SPI.begin();\n  rfid.PCD_Init();\n}\n\nvoid loop() {\n  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;\n  if (uidMatches(rfid.uid.uidByte, rfid.uid.size)) Serial.println(\"Access granted\");\n  else Serial.println(\"Access denied\");\n  rfid.PICC_HaltA();\n  delay(500);\n}",
            lines: [
              { line: "MFRC522 rfid(10, 9);", text: "Create the reader object with chip-select pin 10 and reset pin 9." },
              { line: "bool uidMatches(byte *uid, byte size) {", text: "Compare the card UID against the stored allowed UID byte by byte. `byte *uid` is a pointer to the first byte of the array." },
              { line: "if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;", text: "Return early if there is no new card or the serial number could not be read." },
              { line: "rfid.PICC_HaltA();", text: "Put the card into the halt state so the same card is not read again until it is removed and presented again." },
            ],
          },
          expectedOutput: "Tapping a card prints 'Access granted' for the stored UID and 'Access denied' for others.",
          activity: "First print UIDs of your cards. Put your card's UID into the ALLOWED array. Then add a servo that moves to 90° on 'Access granted'.",
          quiz: [
            { type: "pin", prompt: "Which UNO pin is the SPI chip-select (SS) for the RC522 in the example?", options: ["D10", "D9", "D13", "A4"], answer: 0, explanation: "D10 is the hardware SS pin on the UNO. D9 is used for RST, D13 for SCK, D11 for MOSI, D12 for MISO." },
            { type: "mcq", prompt: "What is the typical I2C address of the MPU6050 with AD0 connected to GND?", options: ["0x68", "0x3C", "0x77", "0x27"], answer: 0, explanation: "MPU6050 uses 0x68 when AD0 is LOW and 0x69 when AD0 is HIGH." },
          ],
        },
        {
          title: "Pressure, Temperature, and Weight: BMP180, DS18B20, HX711",
          summary: "I2C pressure, 1-Wire temperature, and a 24-bit load-cell amplifier.",
          duration: 13,
          sections: [
            { heading: "BMP180 (I2C, 0x77)", body: "Pressure sensor: 300–1100 hPa, ±1 hPa typical, plus temperature. On the GY-68 module VIN accepts 3.3–5 V. Use the Adafruit BMP085 library. Pressure drops about 1 hPa per 8–9 m of altitude near sea level. Weather changes pressure by several hPa through the day." },
            { heading: "DS18B20 (1-Wire)", body: "Digital thermometer, −55 to +125 °C, ±0.5 °C from −10 to +85 °C, 9–12 bit resolution. Needs a **4.7 kΩ pull-up** from DATA to VCC. TO-92 pinout with the flat side facing you: **GND, DQ, VDD** (left to right). Each sensor has a unique 64-bit address, so many can share one pin. A reading of −127 means the sensor was not found. Libraries: OneWire + DallasTemperature." },
            { heading: "Load cell + HX711", body: "A load cell is a strain gauge bridge that outputs about 1 mV per volt of excitation at full load. The HX711 amplifies and converts this to a 24-bit value with a two-wire interface (DT, SCK). Wiring colours vary by load cell — check the seller's datasheet. Steps: (1) wire E+, E−, A+, A−; (2) read raw values; (3) calibrate the scale factor with a known mass; (4) tare before weighing." },
          ],
          code: {
            language: "arduino",
            source: "#include <OneWire.h>\n#include <DallasTemperature.h>\n#include \"HX711.h\"\n\nOneWire oneWire(2);\nDallasTemperature tempSensor(&oneWire);\nHX711 scale;\n\nvoid setup() {\n  Serial.begin(9600);\n  tempSensor.begin();\n  scale.begin(3, 2);          // DT = D3, SCK = D2 conflicts, use other pins\n  scale.set_scale(-7050.0);   // calibration factor from a known mass\n  scale.tare();\n}\n\nvoid loop() {\n  tempSensor.requestTemperatures();\n  Serial.print(\"Temp: \"); Serial.println(tempSensor.getTempCByIndex(0));\n  Serial.print(\"Weight: \"); Serial.println(scale.get_units(10), 1);\n  delay(1000);\n}",
            lines: [
              { line: "OneWire oneWire(2);", text: "1-Wire bus on digital pin 2 with the 4.7 kΩ pull-up to VCC." },
              { line: "scale.begin(3, 2);          // DT = D3, SCK = D2 conflicts, use other pins", text: "HX711 data and clock pins. The comment is a warning: pin 2 is already used by 1-Wire. In a real build use e.g. D4 for HX711 SCK and D5 for DT." },
              { line: "scale.set_scale(-7050.0);", text: "Calibration factor: raw counts per unit. It is found by weighing a known mass. The sign depends on the cell orientation." },
              { line: "scale.tare();", text: "Zero the reading with the platform empty." },
            ],
          },
          expectedOutput: "Temperature (e.g. 24.62 °C from the DS18B20) and weight in grams from the HX711 after calibration.",
          activity: "Read the DS18B20 and print temperature. Put the sensor in warm and cold water (in a sealed bag). Then calibrate the load cell: record raw counts with no load and with a known mass.",
          quiz: [
            { type: "mcq", prompt: "A DS18B20 prints −127 °C. What does that mean?", options: ["The sensor was not found on the bus", "The room is −127 °C", "The sensor is on fire", "The resolution is too high"], answer: 0, explanation: "DallasTemperature returns −127 (DEVICE_DISCONNECTED_C) when no sensor answers. Check the pull-up, wiring, and pin number." },
            { type: "mcq", prompt: "What is the HX711 for?", options: ["Amplifying and digitising the tiny signal from a load cell", "Measuring humidity", "Driving motors", "Converting AC to DC"], answer: 0, explanation: "The HX711 is a 24-bit ADC with a preamplifier designed for bridge sensors such as load cells and strain gauges." },
          ],
        },
        {
          title: "GPS NEO-6M with UART",
          summary: "Read NMEA sentences, get a fix, and parse latitude and longitude.",
          duration: 11,
          sections: [
            { heading: "How it works", body: "The NEO-6M receives signals from GPS satellites and sends position, time, speed, and satellite information as **NMEA sentences** over UART at 9600 baud. Accuracy is about 2.5 m in open sky. Cold start (first fix) takes about 27–30 s or more. It cannot get a fix indoors." },
            { heading: "Wiring", body: "VCC → 5 V (the GY-NEO6MV2 board has a regulator), GND → GND, **TX → D4** (Arduino software RX), **RX → D3** (Arduino software TX). Use `SoftwareSerial gps(4, 3);` with the pin order RX, TX. TX and RX must cross: module TX to Arduino RX." },
            { heading: "Parsing with TinyGPSPlus", body: "The library parses NMEA into usable values: `gps.location.lat()`, `gps.location.lng()`, `gps.satellites.value()`, `gps.hdop.hdop()`, `gps.time`, and `gps.date`. Always check `isUpdated()` and `isValid()` before using a value." },
          ],
          code: {
            language: "arduino",
            source: "#include <SoftwareSerial.h>\n#include <TinyGPSPlus.h>\n\nSoftwareSerial gpsSerial(4, 3);   // RX = D4, TX = D3\nTinyGPSPlus gps;\n\nvoid setup() {\n  Serial.begin(9600);\n  gpsSerial.begin(9600);\n}\n\nvoid loop() {\n  while (gpsSerial.available() > 0) {\n    gps.encode(gpsSerial.read());\n  }\n  if (gps.location.isUpdated()) {\n    Serial.print(\"Lat: \"); Serial.print(gps.location.lat(), 6);\n    Serial.print(\" Lng: \"); Serial.println(gps.location.lng(), 6);\n    Serial.print(\"Sats: \"); Serial.println(gps.satellites.value());\n  }\n}",
            lines: [
              { line: "SoftwareSerial gpsSerial(4, 3);", text: "Create a UART on D4 (receive) and D3 (transmit). Pin 4 must connect to the module's TX." },
              { line: "while (gpsSerial.available() > 0) {", text: "Read every waiting byte and pass it to the parser. Do this often so no data is lost." },
              { line: "gps.encode(gpsSerial.read());", text: "TinyGPSPlus consumes one byte at a time and updates its fields when a complete sentence is valid." },
              { line: "if (gps.location.isUpdated()) {", text: "Only print when a fresh position arrived (once per second after a fix)." },
            ],
          },
          expectedOutput: "After a minute outdoors with a clear sky: Lat: 12.971599 Lng: 77.594566 and Sats: 7. Indoors it stays silent or shows 0 satellites.",
          activity: "Upload the sketch and take the setup outside (or near a large window). Watch the number of satellites rise in the Serial Monitor. Print `gps.hdop.hdop()` to see the signal quality.",
          quiz: [
            { type: "mcq", prompt: "How are the GPS module's TX and RX connected to the Arduino?", options: ["Module TX → Arduino RX pin, module RX → Arduino TX pin", "TX → TX and RX → RX", "Both to A0", "Both to 5 V"], answer: 0, explanation: "Serial lines cross: the transmitter of one device goes to the receiver of the other." },
            { type: "troubleshoot", prompt: "A GPS module prints nothing and shows 0 satellites. It is on a desk indoors. What is the most likely reason?", options: ["GPS needs a clear view of the sky to get a fix", "The baud rate must be 115200", "The Arduino SRAM is full", "The module needs 12 V"], answer: 0, explanation: "GPS signals are very weak. Take the antenna outdoors with a clear view of the sky and wait 30–60 s for the first fix." },
          ],
        },
      ],
    },
    {
      title: "Actuators and Displays",
      lessons: [
        {
          title: "Servo Motors",
          summary: "Control angle with the Servo library and power it safely.",
          duration: 10,
          sections: [
            { heading: "How a servo works", body: "A hobby servo has a DC motor, a gearbox, a position sensor (potentiometer), and a control circuit. A **50 Hz PWM signal** with a 1–2 ms pulse sets the angle: 1.0 ms ≈ 0°, 1.5 ms ≈ 90°, 2.0 ms ≈ 180°. The Servo library generates this signal for you." },
            { heading: "Wiring and power", body: "Wire colours: **signal** (orange/yellow) → D9, **VCC** (red) → external 5 V supply, **GND** (brown/black) → GND. The Arduino GND and the servo supply GND **must be connected**.\n\nAn SG90 draws about 100–250 mA moving and up to about 500 mA when stalled. Powering it from the Arduino 5 V pin often causes resets and jitter. Use a separate 5 V supply (for example a 4×AA pack or a 5 V 2 A adapter)." },
            { heading: "Limits and care", body: "`attach(pin)` connects, `write(angle)` for 0–180°, `writeMicroseconds(us)` for finer control, `read()` returns the last commanded angle, `detach()` stops the signal. Do not force the horn by hand: stall current can damage the gears and overheat the motor. Some servos are continuous-rotation types: they spin instead of holding an angle." },
          ],
          code: {
            language: "arduino",
            source: "#include <Servo.h>\n\nServo doorLock;\nconst int POT = A0;\n\nvoid setup() {\n  doorLock.attach(9);\n  pinMode(POT, INPUT);\n}\n\nvoid loop() {\n  int angle = map(analogRead(POT), 0, 1023, 0, 180);\n  doorLock.write(angle);\n  delay(15);\n}",
            lines: [
              { line: "doorLock.attach(9);", text: "Connect the servo control signal to pin 9. The library takes over that pin's timer." },
              { line: "int angle = map(analogRead(POT), 0, 1023, 0, 180);", text: "Scale the potentiometer reading to the servo's 0–180° range." },
              { line: "doorLock.write(angle);", text: "Move to the new angle. The servo keeps holding that position." },
            ],
          },
          expectedOutput: "The servo arm follows the potentiometer smoothly from 0° to 180°.",
          activity: "Power the servo from an external 5 V supply, connect a potentiometer to A0, and run the sketch. Then make the servo sweep 0°→180°→0° every 2 s. Watch for Arduino resets: if they happen, check the power supply.",
          quiz: [
            { type: "mcq", prompt: "What control signal does a hobby servo expect?", options: ["A 50 Hz pulse train with 1–2 ms pulses", "A steady 2.5 V analog voltage", "An I2C command", "A 5 V DC level"], answer: 0, explanation: "Servos use PWM at 50 Hz. The pulse width, about 1–2 ms, sets the angle." },
            { type: "troubleshoot", prompt: "The Arduino resets every time the servo starts moving. What should you do?", options: ["Power the servo from a separate 5 V supply with a common ground", "Increase the PWM frequency", "Connect the servo to an analog pin", "Use a smaller delay"], answer: 0, explanation: "The servo's stall and start-up current pulls the 5 V rail down. A separate supply with a shared ground fixes it." },
          ],
        },
        {
          title: "DC Motors, Stepper Motors, and Drivers",
          summary: "L298N H-bridge, transistor switches, flyback diodes, and the 28BYJ-48 stepper.",
          duration: 13,
          sections: [
            { heading: "Never drive a motor from a GPIO", body: "A motor needs hundreds of milliamps to amps and creates voltage spikes when switched. Use a **driver**: a transistor (one direction), a MOSFET (PWM speed), an H-bridge module (direction + speed), or a ULN2003 board for a unipolar stepper." },
            { heading: "DC motor with L298N", body: "The L298N has two H-bridges. For motor A: **IN1/IN2** set direction (one HIGH, one LOW = spin; both same = stop/brake), **ENA** with PWM sets speed. Motor connects to **OUT1/OUT2**. Supply the motor voltage on the 12V terminal (5–35 V) and connect **GND to the Arduino GND**. The module drops about 2 V and gets hot: it is old but common. TB6612FNG is a more efficient modern alternative.\n\nAn **H-bridge** lets current flow through the motor in either direction by switching four transistors in pairs." },
            { heading: "Stepper 28BYJ-48 with ULN2003", body: "A stepper moves in precise steps. The 28BYJ-48 has a 1:64 gearbox and about **2048 half-steps per output-shaft revolution**. The ULN2003 board has 4 inputs (IN1–IN4) that drive the coils. Use the Stepper library: `Stepper motor(2048, 8, 10, 9, 11);` — note the library's pin order for the 28BYJ-48 is often IN1, IN3, IN2, IN4. Power the driver from 5 V external, with common GND." },
            { heading: "Safety", body: "Add a flyback diode where needed (driver modules already have them). Common ground always. Do not use the Arduino 5 V pin for motors. Keep motor wires short and away from signal wires." },
          ],
          code: {
            language: "arduino",
            source: "const int IN1 = 8, IN2 = 7, ENA = 9;\n\nvoid motorForward(int speed) {   // speed 0..255\n  digitalWrite(IN1, HIGH);\n  digitalWrite(IN2, LOW);\n  analogWrite(ENA, speed);\n}\n\nvoid motorStop() {\n  analogWrite(ENA, 0);\n  digitalWrite(IN1, LOW);\n  digitalWrite(IN2, LOW);\n}\n\nvoid setup() {\n  pinMode(IN1, OUTPUT);\n  pinMode(IN2, OUTPUT);\n  pinMode(ENA, OUTPUT);\n}\n\nvoid loop() {\n  motorForward(180);\n  delay(2000);\n  motorStop();\n  delay(1000);\n}",
            lines: [
              { line: "digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);", text: "Set the H-bridge direction: current flows from OUT1 to OUT2 through the motor." },
              { line: "analogWrite(ENA, speed);", text: "PWM on the enable pin sets the average voltage and therefore the speed." },
              { line: "motorForward(180);", text: "Call the function with about 70% duty cycle." },
              { line: "motorStop();", text: "ENA 0 disconnects the motor from the supply so it coasts to a stop." },
            ],
          },
          expectedOutput: "The DC motor runs forward for 2 s at about 70% speed, then stops for 1 s, repeating.",
          activity: "Wire the L298N with a 6–9 V motor supply and a common ground. Upload the sketch and check direction and speed. Then add a second function `motorReverse()` that swaps IN1 and IN2. (Stepper: run the 28BYJ-48 one revolution forward and back with the Stepper library.)",
          quiz: [
            { type: "mcq", prompt: "Which pin sets the speed of a DC motor on an L298N?", options: ["ENA with a PWM signal", "IN1 with digitalWrite only", "The 5 V pin", "OUT1"], answer: 0, explanation: "ENA is the enable pin for channel A. A PWM signal on it controls the average voltage and thus the speed." },
            { type: "tf", prompt: "The L298N's ground must be connected to the Arduino's ground.", answer: true, explanation: "The control inputs are referenced to ground. Without a common ground the driver cannot read the logic levels reliably." },
            { type: "mcq", prompt: "Roughly how many half-steps does a 28BYJ-48 (1:64 gearbox) need for one full output-shaft turn?", options: ["About 2048", "About 64", "About 32", "About 200"], answer: 0, explanation: "The motor takes 32 full steps (64 half-steps) per internal revolution and the gearbox is 1:64, so 64 × 32 = 2048 half-steps per output turn." },
          ],
        },
        {
          title: "Relay Modules and Buzzers",
          summary: "Switch big loads safely and make sound with active or passive buzzers.",
          duration: 9,
          sections: [
            { heading: "Relay module", body: "A 5 V relay module has the driver transistor, flyback diode, and indicator LED built in, so it can be driven from a GPIO. Many modules are **active LOW** (LOW = relay on). Wiring: VCC → 5 V, GND → GND, IN → D7; load in series with **COM and NO**. The coil draws about 70–90 mA from the 5 V rail, not from the pin.\n\nMains warning: keep mains wiring in a proper enclosure, never on a breadboard. If you are not trained to work with mains, use a low-voltage DC load (lamp, fan) for practice." },
            { heading: "Active vs passive buzzer", body: "**Active buzzer**: has an internal oscillator. `digitalWrite(pin, HIGH)` makes a fixed-pitch beep. **Passive buzzer**: needs a square wave. Use `tone(pin, frequency)` to play a pitch, and `noTone(pin)` to stop. With `tone()` you can play melodies by changing the frequency." },
            { heading: "Drive limits", body: "Buzzers draw about 10–30 mA. If a buzzer is louder when connected to 5 V than from a pin, or the pin gets warm, use an NPN transistor driver. Piezo buzzers are high-impedance and usually safe on a pin directly." },
          ],
          code: {
            language: "arduino",
            source: "const int RELAY = 7;\nconst int BUZZER = 8;\nconst int NOTES[] = {262, 294, 330, 349, 392, 440, 494, 523};\n\nvoid setup() {\n  pinMode(RELAY, OUTPUT);\n  digitalWrite(RELAY, HIGH);   // most modules are active LOW: HIGH = off\n}\n\nvoid loop() {\n  digitalWrite(RELAY, LOW);    // relay ON\n  for (int i = 0; i < 8; i++) {\n    tone(BUZZER, NOTES[i], 150);\n    delay(180);\n  }\n  noTone(BUZZER);\n  delay(1000);\n  digitalWrite(RELAY, HIGH);   // relay OFF\n  delay(2000);\n}",
            lines: [
              { line: "const int NOTES[] = {262, 294, 330, 349, 392, 440, 494, 523};", text: "Frequencies in Hz for the notes C4 to C5, stored in an array." },
              { line: "digitalWrite(RELAY, HIGH);   // most modules are active LOW: HIGH = off", text: "Set the relay off at start-up. For an active-LOW module, HIGH means the coil is not energised." },
              { line: "tone(BUZZER, NOTES[i], 150);", text: "Play note i for 150 ms in the background, then move to the next note." },
              { line: "noTone(BUZZER);", text: "Stop the tone and leave the buzzer silent." },
            ],
          },
          expectedOutput: "The relay clicks on, a short rising scale plays, then the relay clicks off. It repeats every few seconds.",
          activity: "Connect a relay module on D7 and a passive buzzer on D8. Upload and listen. Then change the NOTES array to play a simple tune you know, and switch the relay with a push button instead of the timer.",
          quiz: [
            { type: "mcq", prompt: "A relay module labelled 'active LOW' turns ON when its IN pin is…", options: ["LOW (0 V)", "HIGH (5 V)", "Floating", "Connected to 12 V"], answer: 0, explanation: "Active LOW means the input is pulled low to energise the relay. Many 1-channel relay modules work this way." },
            { type: "mcq", prompt: "Which part needs the tone() function to make sound?", options: ["Passive buzzer", "Active buzzer", "Relay", "LED"], answer: 0, explanation: "A passive buzzer has no internal oscillator, so the Arduino must supply a square wave with tone(). An active buzzer beeps on plain DC." },
          ],
        },
        {
          title: "OLED and LCD Displays",
          summary: "Show readings on a 128×64 OLED (SSD1306) or a 16×2 LCD with I2C backpack.",
          duration: 12,
          sections: [
            { heading: "I2C display basics", body: "Both displays connect on the same I2C pins: **SDA → A4, SCL → A5** on the UNO. Run an I2C scanner to find the address: OLED **0x3C** (sometimes 0x3D), LCD backpack **0x27** or **0x3F**. Multiple I2C devices with different addresses can share the bus." },
            { heading: "OLED SSD1306 128×64", body: "Self-lit, high contrast, 4 wires, 3.3–5 V on the module. Libraries: **Adafruit SSD1306** + **Adafruit GFX** (or U8g2). You draw into a buffer, then call `display()` to send it to the screen. Draw text with `setCursor(x, y)`, `setTextSize(n)`, `setTextColor(color)`, `print()`, `drawLine()`, `drawRect()`, `fillCircle()`. Clear with `clearDisplay()` before drawing the next frame." },
            { heading: "LCD 1602 with I2C backpack", body: "16 characters × 2 lines, 5 V, with the PCF8574 I2C backpack. Library: **LiquidCrystal I2C**. Functions: `init()`, `backlight()`, `setCursor(col, row)`, `print()`, `clear()`. If the screen shows blocks or is blank, turn the **contrast potentiometer** on the backpack. Indices start at (0, 0); only 16 characters fit per line." },
            { heading: "Design tips", body: "Refresh the display at a fixed rate (for example twice per second) using millis(), not every loop pass: constant refreshing makes the screen flicker and slows the sketch. Avoid printing long floats: format them with `dtostrf()` or print an integer." },
          ],
          code: {
            language: "arduino",
            source: "#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\n\nvoid setup() {\n  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n  display.clearDisplay();\n  display.setTextColor(SSD1306_WHITE);\n}\n\nvoid loop() {\n  float voltage = analogRead(A0) * 5.0 / 1023.0;\n  display.clearDisplay();\n  display.setTextSize(1);\n  display.setCursor(0, 0);\n  display.println(\"Arduino Academy\");\n  display.setTextSize(2);\n  display.setCursor(0, 20);\n  display.print(voltage, 2);\n  display.print(\" V\");\n  display.drawRect(0, 48, 128, 12, SSD1306_WHITE);\n  display.fillRect(0, 48, (int)(voltage / 5.0 * 128), 12, SSD1306_WHITE);\n  display.display();\n  delay(250);\n}",
            lines: [
              { line: "Adafruit_SSD1306 display(128, 64, &Wire, -1);", text: "Create the display object: width, height, I2C bus, and reset pin (-1 = none)." },
              { line: "display.begin(SSD1306_SWITCHCAPVCC, 0x3C);", text: "Initialise the controller at I2C address 0x3C. Fails silently if the wiring or address is wrong." },
              { line: "display.clearDisplay();", text: "Clear the buffer in RAM. Nothing changes on screen until display() is called." },
              { line: "display.fillRect(0, 48, (int)(voltage / 5.0 * 128), 12, SSD1306_WHITE);", text: "Draw a filled bar whose width is proportional to the voltage: a simple progress bar." },
              { line: "display.display();", text: "Send the buffer to the screen. This is the slow step, so do it once per refresh." },
            ],
          },
          expectedOutput: "The OLED shows 'Arduino Academy', the voltage in large text, and a bar that grows as the voltage rises.",
          activity: "Connect the OLED, run an I2C scanner, then upload the sketch with a potentiometer on A0. Change the layout to show the voltage and the raw ADC value. Then try the LCD: display 'Temp: 25.4 C' on line 0 and 'Humidity: 48%' on line 1.",
          quiz: [
            { type: "mcq", prompt: "Which function sends the OLED buffer to the screen?", options: ["display.display()", "display.clearDisplay()", "display.begin()", "Serial.println()"], answer: 0, explanation: "You draw into a RAM buffer and then call `display()` to transfer it to the SSD1306." },
            { type: "troubleshoot", prompt: "An I2C LCD shows a blank screen with the backlight on. What should you adjust first?", options: ["The contrast potentiometer on the backlight backpack", "The baud rate", "The PWM frequency", "The crystal"], answer: 0, explanation: "The contrast pot sets the LCD bias voltage. Turn it until the characters appear. Also confirm the I2C address (0x27 or 0x3F)." },
          ],
        },
      ],
    },
  ],
};
