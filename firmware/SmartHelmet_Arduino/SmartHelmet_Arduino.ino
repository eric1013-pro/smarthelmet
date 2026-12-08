/*
 * SmartHelmet_Arduino.ino
 * Smart Safety Helmet Sensor Node (Arduino Uno R3 · 16MHz · 5V)
 *
 * [Hardware Consolidation Notice]
 *   - REMOVED: Front Green LED (D12, 150 Ohm) -> D12 unused
 *   - REMOVED: Rear Ultrasonic #2 (HC-SR04, D4/D5) -> D4, D5 unused
 *   - KEPT:    Upper Falling-Object HC-SR04 #1 (D2 TRIG, D3 ECHO)
 *              5-Way Inter-Shell Tactile Switches (D6~D10, INPUT_PULLUP)
 *              Single Front Red Warning LED (D11, 220 Ohm)
 *              Active Buzzer (D13 -> 1k Ohm -> 2N2222 + 1N4148)
 *              Internal Helmet Temp/Humidity Sensor (A0, 10k Ohm Pull-up)
 *              Optional MQ-2 Gas (A1) & KY-037 Sound (A2)
 *              Wired UART TX -> ATmega128 TPK-128V2.4 PE0 RXD0 (D1 TX, 9600bps)
 *
 * [Sensor Macro Toggle]
 *   Set DHT_SENSOR_TYPE to 22 for DHT22 (default) or 11 for DHT11 kit module.
 *
 * [Required Libraries in Arduino IDE]
 *   - DHT sensor library (Adafruit)
 *   - Adafruit Unified Sensor
 */

#include <Arduino.h>
#include <avr/pgmspace.h>
#include <math.h>
#include <DHT.h>
#include <SoftwareSerial.h>

// =========================================
// 1. Sensor Type & Hardware Pin Map
// =========================================

// 11 = DHT11 (active kit blue sensor), 22 = DHT22
#define DHT_SENSOR_TYPE 11

#if DHT_SENSOR_TYPE == 11
  #define DHT_MODEL DHT11
#else
  #define DHT_MODEL DHT22
#endif

// Optional MQ-2 gas sensor enable (0 = unmounted, 1 = mounted on A1)
#define ENABLE_MQ2 0

// Upper Falling-Object Ultrasonic #1 (NOTE: Rear HC-SR04 #2 on D4/D5 removed)
static const uint8_t PIN_TRIG_TOP   = 2;
static const uint8_t PIN_ECHO_TOP   = 3;

// 5-Way Inter-Shell Tactile Switches (Active Low with internal pull-up)
// Index: 1=NORTH(D6), 2=SOUTH(D7), 3=EAST(D8), 4=WEST(D9), 5=CROWN(D10)
static const uint8_t TACT_PINS[5] = {6, 7, 8, 9, 10};

// Local Visual/Acoustic Alarms (NOTE: Front Green LED on D12 removed)
static const uint8_t PIN_RED_LED    = 11;
static const uint8_t PIN_BUZZER     = 13;

// Internal Helmet Microclimate Sensor & Optional Analogs
static const uint8_t PIN_DHT_IN     = A0;
static const uint8_t PIN_MQ2_GAS    = A1;
static const uint8_t PIN_KY037_SND  = A2;

// ATmega128 Status Return Bridge (PE1 TXD0 -> Uno D4 RX)
static const uint8_t PIN_ATMEGA_RX  = 4;
static const uint8_t PIN_ATMEGA_TX_UNUSED = 5;
SoftwareSerial atmegaRx(PIN_ATMEGA_RX, PIN_ATMEGA_TX_UNUSED);

DHT dhtIn(PIN_DHT_IN, DHT_MODEL);

// =========================================
// 2. State Variables & Timing Intervals
// =========================================

// Fixed-point x10 integer values to minimize ATmega128 float overhead
int tempIn10 = 250;         // e.g., 250 = 25.0 C
int humIn10  = 600;         // e.g., 600 = 60.0 %
int inHi10   = 250;         // Computed via 16x16 PROGMEM heatIndexTable
float currentTempC = 25.0f; // Used for ultrasonic speed-of-sound c(T)

// Exact 16x16 Heat Index Lookup Table from main.c (PROGMEM, x10 scale)
// Rows: RH 25%..100% (5% steps), Cols: Temp 25C..40C (1C steps)
const uint16_t heatIndexTable[16][16] PROGMEM = {
    {222,231,240,249,258,267,276,285, 295,304,313,322,331,340,350,359},
    {228,237,246,255,265,274,283,292, 302,311,320,330,339,348,358,367},
    {233,242,252,261,270,280,289,299, 308,318,327,337,346,356,365,375},
    {238,247,257,266,276,285,295,304, 314,324,333,343,353,362,372,382},
    {242,252,261,271,281,290,300,310, 320,329,339,349,359,369,378,388},
    {246,256,266,276,286,295,305,315, 325,335,345,354,364,374,384,394},
    {251,260,270,280,290,300,310,320, 330,340,350,360,370,380,390,400},
    {255,265,275,284,294,304,314,324, 335,345,355,365,375,385,395,405},
    {259,269,279,289,299,309,319,329, 339,349,359,369,380,390,400,410},
    {262,272,282,293,303,313,323,333, 343,354,364,374,384,395,405,415},
    {266,276,286,297,307,317,327,337, 348,358,368,378,389,399,409,420},
    {270,280,290,300,311,321,331,341, 352,362,372,383,393,404,414,424},
    {273,284,294,304,314,325,335,345, 356,366,377,387,397,408,418,429},
    {277,287,297,308,318,329,339,349, 360,370,381,391,402,412,423,433},
    {280,291,301,311,322,332,343,353, 364,374,385,395,406,416,427,437},
    {284,294,305,315,326,336,346,357, 367,378,389,399,410,420,431,441}
};

uint16_t getHeatIndex(int temp10, int hum10)
{
    if (temp10 < 250)
    {
        return (uint16_t)(temp10 < 0 ? 0 : temp10);
    }
    int r = (hum10 - 250 + 25) / 50;
    if (r < 0) r = 0;
    if (r > 15) r = 15;
    int c = (temp10 - 250 + 5) / 10;
    if (c > 15)
    {
        return (uint16_t)(pgm_read_word(&heatIndexTable[r][15]) + (uint16_t)(temp10 - 400));
    }
    if (c < 0) c = 0;
    return pgm_read_word(&heatIndexTable[r][c]);
}

uint8_t impactDir = 0;      // 0 = none, 1..5 = N/S/E/W/Crown
uint8_t tactBitmask = 0;    // bit0=D6(N), bit1=D7(S), bit2=D8(E), bit3=D9(W), bit4=D10(Crown)
bool sensorValid = false;

bool fallingDetected = false;
int topDistCm = 300;
unsigned long lastEchoUs = 0;
float prevTopDistCm = 300.0f;
unsigned long prevTopMs = 0;
unsigned long fallingHoldUntil = 0;
uint8_t fallingConfirmCount = 0;

int gasPpm = 45;
int rawMq2Adc = 0;
int rawKy037Adc = 0;
bool lastLedOut = false;
bool lastBuzOut = false;

// PC interactive output test timers ('L','I','F','H','E','B','S','0'..'7' over USB Serial)
unsigned long testLedUntil     = 0;
unsigned long testSirenUntil   = 0;
unsigned long testFallUntil    = 0;
unsigned long testIntHeatUntil = 0;
unsigned long testExtHeatUntil = 0;
unsigned long testBuzToneUntil = 0;
uint16_t currentBuzFreq = 0;
uint8_t demoMode = 0; // 0=Live, 1=N, 2=S, 3=E, 4=W, 5=Top, 6=Falling, 7=Safe

// External ATmega128 DHT11 telemetry ($M packet received on D4)
int extTemp10 = 250;
int extHum10  = 600;
int extHi10   = 250;
bool extSensorValid = false;
uint8_t atmegaReason = 0;
unsigned long lastAtmegaRxMs = 0;
unsigned long lastExtMetaMs  = 0;
char atmegaBuf[56];
uint8_t atmegaIdx = 0;
bool atmegaReceiving = false;

unsigned long lastDhtMeasureMs = 0;
unsigned long lastSonicMs      = 0;
unsigned long lastImpactMs     = 0;
unsigned long lastTransmitMs   = 0;
unsigned long lastDiagMs       = 0;

static const unsigned long DHT_INTERVAL_MS      = 2200UL;
static const unsigned long SONIC_INTERVAL_MS    = 65UL;
static const unsigned long IMPACT_HOLD_MS       = 5000UL;
static const unsigned long FALLING_HOLD_MS      = 3000UL;
static const unsigned long TRANSMIT_INTERVAL_MS = 100UL;
static const unsigned long DIAG_INTERVAL_MS     = 250UL;

// =========================================
// 3. Setup
// =========================================

void setup()
{
    Serial.begin(9600);
    atmegaRx.begin(9600);

    pinMode(PIN_TRIG_TOP, OUTPUT);
    digitalWrite(PIN_TRIG_TOP, LOW);
    pinMode(PIN_ECHO_TOP, INPUT);

    for (uint8_t i = 0; i < 5; i++)
    {
        pinMode(TACT_PINS[i], INPUT_PULLUP);
    }

    pinMode(PIN_RED_LED, OUTPUT);
    pinMode(PIN_BUZZER, OUTPUT);
    digitalWrite(PIN_RED_LED, LOW);
    digitalWrite(PIN_BUZZER, LOW);

    dhtIn.begin();
}

// =========================================
// 4. 5-Way Inter-Shell Impact Detection
// =========================================

void checkImpactSwitches(unsigned long now)
{
    uint8_t mask = 0;
    uint8_t firstHit = 0;
    for (uint8_t i = 0; i < 5; i++)
    {
        if (digitalRead(TACT_PINS[i]) == LOW)
        {
            mask |= (uint8_t)(1U << i);
            if (firstHit == 0)
            {
                firstHit = i + 1; // 1=N, 2=S, 3=E, 4=W, 5=Crown
            }
        }
    }
    tactBitmask = mask;

    if (firstHit != 0)
    {
        impactDir = firstHit;
        lastImpactMs = now;
    }
    else if (impactDir != 0 && (now - lastImpactMs) >= IMPACT_HOLD_MS)
    {
        impactDir = 0;
    }
}

// =========================================
// 5. Internal DHT22 / DHT11 Measurement
// =========================================

void readInternalDht(unsigned long now)
{
    if ((now - lastDhtMeasureMs) >= DHT_INTERVAL_MS)
    {
        lastDhtMeasureMs = now;

        float temperature = dhtIn.readTemperature();
        float humidity    = dhtIn.readHumidity();

        if (isnan(temperature) || isnan(humidity))
        {
            sensorValid = false;
        }
        else
        {
            currentTempC = temperature;
            tempIn10 = (int)lroundf(temperature * 10.0f);
            humIn10  = (int)lroundf(humidity * 10.0f);
            inHi10   = (int)getHeatIndex(tempIn10, humIn10);
            sensorValid = true;
        }
    }
}

// =========================================
// 6. Upper Ultrasonic #1 (Temperature-Compensated)
// =========================================

static void resetUltrasonicDisconnected(unsigned long now)
{
    lastEchoUs = 0UL;
    topDistCm = 300;
    prevTopMs = 0UL;
    fallingConfirmCount = 0;
    if (fallingDetected && (long)(now - fallingHoldUntil) >= 0L)
    {
        fallingDetected = false;
    }
}

void measureUpperUltrasonic(unsigned long now)
{
    if ((now - lastSonicMs) < SONIC_INTERVAL_MS)
    {
        return;
    }
    lastSonicMs = now;

    // 1. Pre-trigger floating-pin check:
    //    Real HC-SR04 drives ECHO actively LOW (~0V) when idle; an unconnected pin floats HIGH under pull-up.
    pinMode(PIN_ECHO_TOP, INPUT_PULLUP);
    delayMicroseconds(15);
    bool echoFloating = (digitalRead(PIN_ECHO_TOP) == HIGH);
    pinMode(PIN_ECHO_TOP, INPUT);
    delayMicroseconds(10);

    if (echoFloating)
    {
        resetUltrasonicDisconnected(now);
        return;
    }

    // 2. 10us ultrasonic trigger pulse
    digitalWrite(PIN_TRIG_TOP, LOW);
    delayMicroseconds(2);
    digitalWrite(PIN_TRIG_TOP, HIGH);
    delayMicroseconds(10);
    digitalWrite(PIN_TRIG_TOP, LOW);

    // 3. Post-trigger crosstalk guard:
    //    Real HC-SR04 emits an 8-cycle (~200us) burst before ECHO rises; immediate HIGH is D2->D3 crosstalk.
    delayMicroseconds(5);
    if (digitalRead(PIN_ECHO_TOP) == HIGH)
    {
        resetUltrasonicDisconnected(now);
        return;
    }

    // 4. Measure echo pulse (timeout 25ms ~ 4.2m max)
    unsigned long echoUs = pulseIn(PIN_ECHO_TOP, HIGH, 25000UL);
    lastEchoUs = echoUs;
    if (echoUs == 0UL)
    {
        resetUltrasonicDisconnected(now);
        return;
    }

    // Rudyk et al. linear speed-of-sound model: c(T) = 331.3 + 0.606*T (m/s)
    float tempForSound = sensorValid ? currentTempC : 20.0f;
    float speedMPerS = 331.3f + 0.606f * tempForSound;
    float distCmF = ((float)echoUs * (speedMPerS / 10000.0f)) * 0.5f;

    if (distCmF > 2.0f && distCmF <= 400.0f)
    {
        bool rapidClosing = false;
        if (prevTopMs > 0UL && now > prevTopMs)
        {
            float dtSec = (float)(now - prevTopMs) / 1000.0f;
            float closingCmPerSec = (prevTopDistCm - distCmF) / dtSec;
            rapidClosing = (closingCmPerSec >= 80.0f && distCmF <= 240.0f);
        }
        if (rapidClosing || distCmF <= 30.0f)
        {
            if (fallingConfirmCount < 255U)
            {
                fallingConfirmCount++;
            }
            if (fallingConfirmCount >= 2U)
            {
                fallingDetected = true;
                fallingHoldUntil = now + FALLING_HOLD_MS;
            }
        }
        else
        {
            fallingConfirmCount = 0;
        }
        topDistCm = (int)lroundf(distCmF);
        prevTopDistCm = distCmF;
        prevTopMs = now;
    }

    if (fallingDetected && (long)(now - fallingHoldUntil) >= 0L)
    {
        fallingDetected = false;
    }
}

// =========================================
// 7. PC Test Commands, Optional Sensors & Alarms
// =========================================

void handlePcTestCommands(unsigned long now)
{
    while (Serial.available() > 0)
    {
        char cmd = (char)Serial.read();
        if (cmd == 'L' || cmd == 'l')
        {
            testLedUntil = now + 1500UL;
        }
        else if (cmd == 'I' || cmd == 'i' || cmd == 'P' || cmd == 'p')
        {
            testSirenUntil   = now + 2500UL;
            testFallUntil    = 0;
            testIntHeatUntil = 0;
            testExtHeatUntil = 0;
            testBuzToneUntil = 0;
        }
        else if (cmd == 'F' || cmd == 'f')
        {
            testFallUntil    = now + 2500UL;
            testSirenUntil   = 0;
            testIntHeatUntil = 0;
            testExtHeatUntil = 0;
            testBuzToneUntil = 0;
        }
        else if (cmd == 'H' || cmd == 'h')
        {
            testIntHeatUntil = now + 4500UL;
            testExtHeatUntil = 0;
            testSirenUntil   = 0;
            testFallUntil    = 0;
            testBuzToneUntil = 0;
        }
        else if (cmd == 'E' || cmd == 'e')
        {
            testExtHeatUntil = now + 4500UL;
            testIntHeatUntil = 0;
            testSirenUntil   = 0;
            testFallUntil    = 0;
            testBuzToneUntil = 0;
        }
        else if (cmd == 'B' || cmd == 'b')
        {
            testBuzToneUntil = now + 1500UL;
            testSirenUntil   = 0;
            testFallUntil    = 0;
            testIntHeatUntil = 0;
            testExtHeatUntil = 0;
        }
        else if (cmd == 'S' || cmd == 's')
        {
            testLedUntil     = 0;
            testSirenUntil   = 0;
            testFallUntil    = 0;
            testIntHeatUntil = 0;
            testExtHeatUntil = 0;
            testBuzToneUntil = 0;
            demoMode         = 0;
            if (currentBuzFreq != 0U)
            {
                noTone(PIN_BUZZER);
                currentBuzFreq = 0U;
            }
            digitalWrite(PIN_RED_LED, LOW);
            digitalWrite(PIN_BUZZER, LOW);
        }
        else if (cmd >= '0' && cmd <= '7')
        {
            demoMode = (uint8_t)(cmd - '0');
        }
    }
}

void updateOptionalAndAlarms(unsigned long now)
{
    rawMq2Adc   = analogRead(PIN_MQ2_GAS);
    rawKy037Adc = analogRead(PIN_KY037_SND);

#if ENABLE_MQ2
    gasPpm = (int)map(rawMq2Adc, 0, 1023, 20, 800);
#else
    gasPpm = 45;
#endif

    bool impactActive = (impactDir != 0) || (demoMode >= 1 && demoMode <= 5);
    bool fallingActive = fallingDetected || (demoMode == 6);
    bool gasActive = (ENABLE_MQ2 && gasPpm >= 300);
    bool intHeatTest = ((long)(testIntHeatUntil - now) > 0L);
    bool extHeatTest = ((long)(testExtHeatUntil - now) > 0L);
    bool extLinkAlive = (lastAtmegaRxMs > 0UL) && ((now - lastAtmegaRxMs) < 2500UL);
    bool diffHeatWarn = extLinkAlive && extSensorValid && sensorValid &&
                        ((inHi10 >= (extHi10 + 30)) || (atmegaReason == 1 || atmegaReason == 2));
    bool absHeatWarn  = sensorValid && (inHi10 >= 360); // >= 36.0 C Heat Index (heatIndexTable)
    bool critical = impactActive || fallingActive || gasActive;
    bool heatWarn = diffHeatWarn || absHeatWarn || intHeatTest || extHeatTest;

    bool ledOut = false;
    if ((long)(testLedUntil - now) > 0L)
    {
        ledOut = true;
    }
    else if (critical || intHeatTest || extHeatTest)
    {
        // IEC 60073 Fast Red Blink (2.5Hz)
        ledOut = ((now / 200UL) % 2UL) == 0UL;
    }
    else if (heatWarn)
    {
        // IEC 60073 Slow Red Warning (1.0Hz)
        ledOut = ((now / 500UL) % 2UL) == 0UL;
    }
    digitalWrite(PIN_RED_LED, ledOut ? HIGH : LOW);
    lastLedOut = ledOut;

    // Distinct melodic buzzer frequencies via tone() (eliminates clicking on passive buzzers!)
    uint16_t targetFreq = 0U;
    if ((long)(testSirenUntil - now) > 0L || impactActive)
    {
        // 119 Emergency Siren: Hi-Lo 1950Hz <-> 1350Hz every 320ms
        targetFreq = (((now / 320UL) % 2UL) == 0UL) ? 1950U : 1350U;
    }
    else if ((long)(testFallUntil - now) > 0L || fallingActive)
    {
        // Upper Ultrasonic Falling Warning: 2900Hz 3-pulse rapid staccato
        unsigned long ph = now % 620UL;
        if (ph < 90UL || (ph >= 160UL && ph < 250UL) || (ph >= 320UL && ph < 410UL))
        {
            targetFreq = 2900U;
        }
    }
    else if ((long)(testBuzToneUntil - now) > 0L)
    {
        targetFreq = 2500U;
    }
    else if (gasActive)
    {
        targetFreq = (((now / 200UL) % 2UL) == 0UL) ? 2600U : 0U;
    }
    else if (heatWarn)
    {
        // Piercing Heatstroke (온습도) Warning: 3650Hz <-> 4150Hz rapid 45ms shrill warble
        if ((now % 500UL) < 420UL)
        {
            targetFreq = (((now / 45UL) % 2UL) == 0UL) ? 4150U : 3650U;
        }
    }

    if (targetFreq == 0U)
    {
        if (currentBuzFreq != 0U)
        {
            noTone(PIN_BUZZER);
            digitalWrite(PIN_BUZZER, LOW);
            currentBuzFreq = 0U;
        }
        lastBuzOut = false;
    }
    else
    {
        if (targetFreq != currentBuzFreq)
        {
            tone(PIN_BUZZER, targetFreq);
            currentBuzFreq = targetFreq;
        }
        lastBuzOut = true;
    }
}

// =========================================
// 8. UART Packet & Diagnostic Transmission
// =========================================
// ATmega128 Packet: @<tempIn10>,<humIn10>,<impactDir>,<valid>,<falling>,<topDistCm>,<gasPpm>\n
// Example:          @330,600,0,1,0,280,45
// PC Diagnostics:   #D,<tactMask>,<echoUs>,<valid>,<tempIn10>,<humIn10>,<mq2Adc>,<ky037Adc>,<ledOut>,<buzOut>,<testActive>\n

void transmitPacket(unsigned long now)
{
    if ((now - lastTransmitMs) >= TRANSMIT_INTERVAL_MS)
    {
        lastTransmitMs = now;

        int txTemp = tempIn10;
        int txHum  = humIn10;
        uint8_t txImp = impactDir;
        uint8_t txVal = sensorValid ? 1 : 0;
        uint8_t txFall = fallingDetected ? 1 : 0;
        int txDist = topDistCm;
        int txGas  = gasPpm;
        uint8_t txHeatTest = 0;

        if ((long)(testIntHeatUntil - now) > 0L)
        {
            txTemp = 375; txHum = 800; txVal = 1; txHeatTest = 1;
        }
        else if ((long)(testExtHeatUntil - now) > 0L)
        {
            txHeatTest = 2;
        }

        if (demoMode >= 1 && demoMode <= 5)
        {
            txTemp = 270; txHum = 550; txImp = demoMode; txVal = 1; txFall = 0; txDist = 185; txGas = 45;
        }
        else if (demoMode == 6)
        {
            txTemp = 270; txHum = 550; txImp = 0; txVal = 1; txFall = 1; txDist = 38; txGas = 45;
        }
        else if (demoMode == 7)
        {
            txTemp = 270; txHum = 550; txImp = 0; txVal = 1; txFall = 0; txDist = 185; txGas = 45;
        }

        Serial.print('@');
        Serial.print(txTemp);
        Serial.print(',');
        Serial.print(txHum);
        Serial.print(',');
        Serial.print(txImp);
        Serial.print(',');
        Serial.print(txVal);
        Serial.print(',');
        Serial.print(txFall);
        Serial.print(',');
        Serial.print(txDist);
        Serial.print(',');
        Serial.print(txGas);
        Serial.print(',');
        Serial.println(txHeatTest);
    }
}

void parseAtmegaLine(const char *s)
{
    if (s[0] != 'M' || s[1] != ',' || s[2] != 'W')
    {
        return;
    }
    long vals[8] = {0};
    uint8_t count = 0;
    const char *p = s + 3;
    while (*p != '\0' && count < 8)
    {
        char *endPtr = NULL;
        long v = strtol(p, &endPtr, 10);
        if (endPtr == p)
        {
            return;
        }
        vals[count++] = v;
        if (*endPtr == ',')
        {
            p = endPtr + 1;
        }
        else if (*endPtr == '\0')
        {
            break;
        }
        else
        {
            return;
        }
    }
    if (count >= 6)
    {
        atmegaReason   = (uint8_t)vals[1];
        extHi10        = (int)vals[3];
        extSensorValid = (vals[4] != 0);
        if (count >= 8)
        {
            extTemp10 = (int)vals[6];
            extHum10  = (int)vals[7];
        }
        lastAtmegaRxMs = millis();
    }
}

void pollAtmegaTelemetry()
{
    while (atmegaRx.available() > 0)
    {
        char ch = (char)atmegaRx.read();
        if (ch == '$')
        {
            atmegaIdx = 0;
            atmegaReceiving = true;
            continue;
        }
        if (!atmegaReceiving || ch == '\r')
        {
            continue;
        }
        if (ch == '\n')
        {
            atmegaBuf[atmegaIdx] = '\0';
            parseAtmegaLine(atmegaBuf);
            atmegaIdx = 0;
            atmegaReceiving = false;
        }
        else if (atmegaIdx < (uint8_t)(sizeof(atmegaBuf) - 1U))
        {
            atmegaBuf[atmegaIdx++] = ch;
        }
        else
        {
            atmegaIdx = 0;
            atmegaReceiving = false;
        }
    }
}

void transmitExtMeta(unsigned long now)
{
    if ((now - lastExtMetaMs) >= 500UL)
    {
        lastExtMetaMs = now;
        bool linkAlive = (lastAtmegaRxMs > 0UL) && ((now - lastAtmegaRxMs) < 2500UL);
        bool extHeatTest = ((long)(testExtHeatUntil - now) > 0L);
        bool intHeatTest = ((long)(testIntHeatUntil - now) > 0L);

        Serial.print(F("#M,"));
        if (extHeatTest)
        {
            Serial.print(1);
            Serial.print(',');
            Serial.print(1);
            Serial.print(',');
            Serial.print(385);
            Serial.print(',');
            Serial.print(750);
            Serial.print(',');
            Serial.print((int)getHeatIndex(385, 750));
            Serial.print(',');
            Serial.print(2);
            Serial.print(',');
            Serial.println(inHi10);
        }
        else if (intHeatTest)
        {
            Serial.print(linkAlive ? 1 : 0);
            Serial.print(',');
            Serial.print((linkAlive && extSensorValid) ? 1 : 0);
            Serial.print(',');
            Serial.print(extTemp10);
            Serial.print(',');
            Serial.print(extHum10);
            Serial.print(',');
            Serial.print(extHi10);
            Serial.print(',');
            Serial.print(atmegaReason);
            Serial.print(',');
            Serial.println((int)getHeatIndex(375, 800));
        }
        else
        {
            Serial.print(linkAlive ? 1 : 0);
            Serial.print(',');
            Serial.print((linkAlive && extSensorValid) ? 1 : 0);
            Serial.print(',');
            Serial.print(extTemp10);
            Serial.print(',');
            Serial.print(extHum10);
            Serial.print(',');
            Serial.print(extHi10);
            Serial.print(',');
            Serial.print(atmegaReason);
            Serial.print(',');
            Serial.println(inHi10);
        }
    }
}

void transmitDiagnostic(unsigned long now)
{
    if ((now - lastDiagMs) >= DIAG_INTERVAL_MS && (now - lastTransmitMs) >= 35UL)
    {
        lastDiagMs = now;
        bool testActive = ((long)(testLedUntil - now) > 0L) ||
                          ((long)(testSirenUntil - now) > 0L) ||
                          ((long)(testFallUntil - now) > 0L) ||
                          ((long)(testIntHeatUntil - now) > 0L) ||
                          ((long)(testExtHeatUntil - now) > 0L) ||
                          ((long)(testBuzToneUntil - now) > 0L);

        Serial.print(F("#D,"));
        Serial.print(tactBitmask);
        Serial.print(',');
        Serial.print(lastEchoUs);
        Serial.print(',');
        Serial.print(sensorValid ? 1 : 0);
        Serial.print(',');
        Serial.print(tempIn10);
        Serial.print(',');
        Serial.print(humIn10);
        Serial.print(',');
        Serial.print(rawMq2Adc);
        Serial.print(',');
        Serial.print(rawKy037Adc);
        Serial.print(',');
        Serial.print(lastLedOut ? 1 : 0);
        Serial.print(',');
        Serial.print(lastBuzOut ? 1 : 0);
        Serial.print(',');
        Serial.println(testActive ? 1 : 0);
    }
}

// =========================================
// 9. Main Loop
// =========================================

void loop()
{
    unsigned long now = millis();

    handlePcTestCommands(now);
    pollAtmegaTelemetry();
    checkImpactSwitches(now);
    readInternalDht(now);
    measureUpperUltrasonic(now);
    updateOptionalAndAlarms(now);
    transmitPacket(now);
    transmitDiagnostic(now);
    transmitExtMeta(now);
}
