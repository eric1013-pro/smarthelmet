import { evaluateDualHeatIndexAlarm } from './heatIndex';

export type ImpactDirection = 'NONE' | 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'CROWN';

export type HazardSeverity = 'SAFE' | 'WARNING' | 'CRITICAL';

export type CameraPresetId = 'overview' | 'front' | 'crown' | 'rear' | 'side' | 'left';

export type CadDisplayMode = 'shaded-edges' | 'realistic' | 'xray' | 'wireframe';

export type ShellCoverMode = 'closed' | 'translucent' | 'open';

export type OptionalSensorKey = 'dht11' | 'mq2' | 'ky037';

export interface ModularConfig {
  includeDht11: boolean; // Helmet internal DHT22/DHT11 (A0)
  includeMq2: boolean;
  includeKy037: boolean;
  ambientTempC: number; // External reference temperature (°C)
  ambientHumidityPct?: number; // External reference RH (%)
  innerTempC?: number; // Helmet interior temperature (°C)
  innerHumidityPct?: number; // Helmet interior RH (%)
  heatThresholdDiffC?: number; // Heat Index threshold (HI_in >= HI_out + diff, default 3.0°C)
  rearObstacleCm?: number; // Legacy optional field (rear HC-SR04 #2 removed)
  gasPpm: number;
}

export interface UltrasonicSample {
  timeMs: number;
  distanceCm: number;
}

export interface FallingObjectAnalysis {
  detected: boolean;
  closingSpeedCmPerSec: number;
  latestDistanceCm: number;
  etaSeconds: number | null;
}

export interface WeightAndCoGMetrics {
  baseHelmetG: number;
  addonModuleG: number;
  totalG: number;
  kcsWeightCompliant: boolean; // <= 150g addon target from engineering report
  cogOffsetMm: number; // + front, - rear
  neckTorqueNm: number;
  balanceLabel: string;
}

export interface PowerBudgetMetrics {
  totalCurrentMa: number;
  totalPowerMw: number;
  batteryHours: number; // 3.7V 2500mAh @ 85% boost efficiency -> 7.8625 Wh usable
  exceedsShift8h: boolean;
}

export interface HazardInputs {
  fallingDetected: boolean;
  fallingDistanceCm: number;
  fallingSpeedCmPerSec: number;
  impactDirection: ImpactDirection;
  gasPpm: number;
  includeMq2: boolean;
  activeWorkerCount: number; // 1..8
  includeDht11?: boolean;
  headTempC?: number;
  headHumidityPct?: number;
  ambientTempC?: number;
  ambientHumidityPct?: number;
  heatThresholdDiffC?: number;
  rearObstacleCm?: number;
}

export interface HazardOutput {
  severity: HazardSeverity;
  lcdLine1: string; // Exactly <= 16 ASCII chars for 16x2 LCD
  lcdLine2: string; // Exactly <= 16 ASCII chars for 16x2 LCD
  sevenSegText: string; // 4 chars for TPK-128V2.4 7-segment display
  workerGreenLeds: boolean[]; // 8 green LEDs (Y0..Y7) on TPK-128V2.4
  workerFaultIndex: number | null; // 0..7 when worker #1 has alert
  helmetRedHz: number; // IEC 60073: 0 (off), 1.0 (slow), 2.5 (fast emergency)
  helmetGreenOn: boolean;
  buzzerMode: 'OFF' | 'INTERMITTENT' | 'RAPID';
  alertTitleKo: string;
  alertDetailKo: string;
}

export interface BomPartItem {
  id: string;
  calloutNo: number;
  nameKo: string;
  model: string;
  qty: number;
  zone: string;
  weightG: number;
  powerMw: number;
  mcuPins: string;
  photoPath?: string;
  optionalKey?: OptionalSensorKey;
  engineeringNote: string;
}

export const HELMET_DIMENSIONS_MM = {
  length: 285,
  width: 222,
  height: 162,
  crownPodHeight: 34,
  kcsClearanceMin: 25,
  kcsClearanceDesign: 36,
  kcsClearanceMax: 50,
  rearPodLength: 74,
  rearPodWidth: 60,
  rearPodHeight: 34,
  tpkWidth: 170,
  tpkHeight: 120,
} as const;

export const BOM_PARTS: BomPartItem[] = [
  {
    id: 'helmet-shell',
    calloutNo: 1,
    nameKo: 'KCs 인증 산업용 안전모 모체 (ABE종)',
    model: '표준 ABS 안전모 (무천공 유지)',
    qty: 1,
    zone: '기본 모체 (개조 금지)',
    weightG: 410,
    powerMw: 0,
    mcuPins: '비전기 절연 모체 (AC 20kV 내전압 보존)',
    photoPath: '/assets/aistudio/image_8737d6c1.png',
    engineeringNote:
      'KCs 안전인증 유지를 위해 모체 천공·절삭 금지. 모든 센서 모듈은 절연 폴리머 클립 밴드로 비파괴 탈부착.',
  },
  {
    id: 'hc-sr04-top',
    calloutNo: 2,
    nameKo: '상단 낙하물 감지 초음파 센서 #1 (후방 #2 제거됨)',
    model: 'HC-SR04 (40kHz ToF)',
    qty: 1,
    zone: '정수리 상단 모듈 (+Y 지향)',
    weightG: 9,
    powerMw: 75,
    mcuPins: 'Arduino D2 (TRIG), D3 (ECHO) · D4/D5 미사용',
    photoPath: '/assets/aistudio/IMG_7181_d6d2b996.jpeg',
    engineeringNote:
      '후방 초음파 #2를 제거해 배선과 간섭을 줄이고, 상단 #1 센서의 Δd/Δt 낙하물 판별 및 DHT 온습도 기반 음속 c(T) 보정에 집중했습니다.',
  },
  {
    id: 'active-buzzer',
    calloutNo: 3,
    nameKo: '능동 피에조 부저 (경보 출력)',
    model: '5V Active Buzzer + 2N2222 구동',
    qty: 1,
    zone: '정수리 상단 모듈 (초음파 인접)',
    weightG: 6,
    powerMw: 120,
    mcuPins: 'Arduino D13 → 1kΩ → 2N2222 + 1N4148',
    photoPath: '/assets/aistudio/IMG_6101_9dd7dd89.png',
    engineeringNote:
      'MCU GPIO 보호를 위해 NPN 트랜지스터 로우사이드 구동 + 플라이백 다이오드 적용. 단일 적색 경고 LED(D11)와 연동.',
  },
  {
    id: 'tact-switches-5',
    calloutNo: 4,
    nameKo: '5방향 틈새 연동 택트 스위치 (동서남북+정수리)',
    model: '12×12mm 대형 택트 스위치 + 원형 캡 (외피-모체 틈새 배치)',
    qty: 5,
    zone: '안전모 모체 ↔ 폴리곤 마감 케이스 틈새 5개소',
    weightG: 15,
    powerMw: 2,
    mcuPins: 'Arduino D6(N), D7(S), D8(E), D9(W), D10(Top)',
    photoPath: '/assets/aistudio/IMG_7181_d6d2b996.jpeg',
    engineeringNote:
      '폴리곤 외피와 안전모 모체 사이의 15mm 틈새에 배치. 온습도 조건과 무관하게 충격 감지 시 즉시 5초 경보를 유지합니다.',
  },
  {
    id: 'led-red-front',
    calloutNo: 5,
    nameKo: '전면 단일 적색 경고 LED 모듈 (녹색 LED 제거됨)',
    model: '5mm 고휘도 Red LED ×1 + 220Ω 직렬 저항',
    qty: 1,
    zone: '전면 이마 최적 가시 베젤 (단일 개구부)',
    weightG: 2,
    powerMw: 30,
    mcuPins: 'Arduino D11 (적색, 220Ω) · D12 녹색 제거됨',
    photoPath: '/assets/aistudio/IMG_6101_9dd7dd89.png',
    engineeringNote:
      '기존 녹색 상태 LED(D12)를 제거해 경보 직관성과 소비전력을 최적화하고, 위험·열사병·충격 시에만 적색 LED(D11)를 점멸합니다.',
  },
  {
    id: 'arduino-uno',
    calloutNo: 6,
    nameKo: '헬멧 센서 제어기 (Arduino Uno R3)',
    model: 'Uno R3 CH340 + 절연 탈부착 하우징',
    qty: 1,
    zone: '후면 하단 절연 클립 포드 (CoG 균형)',
    weightG: 52,
    powerMw: 225,
    mcuPins: 'UART TX(D1) → ATmega128 PE0(RXD0) + 공통 GND',
    photoPath: '/assets/aistudio/IMG_6101_9dd7dd89.png',
    engineeringNote:
      '무게중심(CoG) 전후 균형을 위해 후면 하단 탈부착 배치. 내부 온습도×10배 정수 패킷(@temp,hum,imp,valid)을 100ms 주기로 전송합니다.',
  },
  {
    id: 'atmega128-station',
    calloutNo: 7,
    nameKo: '중앙 관제센터 보드 (ATmega128)',
    model: 'TPK-128V2.4 (16×2 LCD + 녹색 LED 8개 + 7-Seg + 부저)',
    qty: 1,
    zone: '중앙 관제 스테이션 (유선 UART 연결)',
    weightG: 0,
    powerMw: 0,
    mcuPins: 'PE0(RXD0), PF1(외부DHT), PF2(적색LED), PA/PC(LCD), PD0~7(LED), PB/PG(FND), PE3(부저)',
    photoPath: '/assets/aistudio/IMG_7178_adceb581.jpeg',
    engineeringNote:
      '포트 충돌을 분리한 TPK-128V2.4 결선. 14.7456MHz(UBRR0=95, 0.0% 오차) UART0 수신 + 512B PROGMEM 16×16 체감온도 비교 경보를 수행합니다.',
  },
  {
    id: 'dht11',
    calloutNo: 8,
    nameKo: '헬멧 내부 온습도 센서 (DHT22 기본 / DHT11 호환)',
    model: 'DHT22 / DHT11 (안전모 내부 장착 · A0)',
    qty: 1,
    zone: '헬멧 안쪽 이마-두정부 통기 공간 (폴리곤 케이스 내부)',
    weightG: 4,
    powerMw: 12,
    mcuPins: 'Arduino A0 (DATA, 10kΩ 풀업 저항)',
    photoPath: '/assets/aistudio/IMG_7182_47a9951c.jpeg',
    optionalKey: 'dht11',
    engineeringNote:
      '헬멧 내부 체감온도(HI_in) 측정 및 음속 c(T) 보정 담당. 펌웨어 상단 DHT_SENSOR_TYPE 매크로로 DHT22↔DHT11을 1줄 전환합니다.',
  },
  {
    id: 'dht-external',
    calloutNo: 9,
    nameKo: '관제 보드 외부 기준 온습도 센서 (DHT22/11)',
    model: 'DHT22 / DHT11 (TPK-128V2.4 외부 기준)',
    qty: 1,
    zone: '중앙 관제 보드 외기 노출 위치 (J14 PF1)',
    weightG: 0,
    powerMw: 0,
    mcuPins: 'ATmega128 PF1 (J14, Timer3 펄스 해석, 10kΩ 풀업)',
    photoPath: '/assets/aistudio/IMG_7182_47a9951c.jpeg',
    engineeringNote:
      '외부 기준 체감온도(HI_out)를 측정해 HI_in ≥ HI_out + 3.0°C 열축적 경보 기준선을 산출합니다.',
  },
  {
    id: 'mq2-gas',
    calloutNo: 10,
    nameKo: '유해가스·연기 조기경보 모듈 (선택 탈부착)',
    model: 'MQ-2 가스 센서 (호흡대 전면 클립)',
    qty: 1,
    zone: '전면 챙 우측 호흡대 모듈',
    weightG: 14,
    powerMw: 800,
    mcuPins: 'Arduino A1 (AO), 5V 독립 히터 전원',
    photoPath: '/assets/aistudio/IMG_6101_9dd7dd89.png',
    optionalKey: 'mq2',
    engineeringNote:
      '히터 소비전력 ~800mW로 PoC 시연 시 유선/보조배터리 권장. 밀폐공간 가연성 가스·연기 조기경보.',
  },
  {
    id: 'ky037-sound',
    calloutNo: 11,
    nameKo: '현장 소음 감지 센서 (선택 탈부착)',
    model: 'KY-037 / LM393 마이크 모듈',
    qty: 1,
    zone: '좌측 측면 보조 클립 슬롯',
    weightG: 5,
    powerMw: 20,
    mcuPins: 'Arduino A2 (AO), LM393 비교기',
    photoPath: '/assets/aistudio/IMG_7179_0b481191.jpeg',
    optionalKey: 'ky037',
    engineeringNote:
      '건설현장 85dBA 초과 소음 감지 시 적색 LED 고속 점멸 가중 및 관리자 경보 보조.',
  },
];

/**
 * Speed of sound in air (m/s) as a function of ambient temperature (°C).
 * Formula referenced from Rudyk et al. (2025) in user's engineering report.
 */
export function calculateSpeedOfSound(tempC: number): number {
  return Number((331.3 + 0.606 * tempC).toFixed(2));
}

/**
 * Converts ultrasonic echo pulse width (microseconds) to one-way distance (cm).
 */
export function measureUltrasonicDistanceCm(echoUs: number, tempC = 20): number {
  if (echoUs <= 0) return 0;
  const speedMPerS = calculateSpeedOfSound(tempC);
  const speedCmPerUs = speedMPerS / 10000;
  return Number(((echoUs * speedCmPerUs) / 2).toFixed(2));
}

/**
 * Computes systematic distance error (cm) when assuming fixed 20°C speed of sound
 * at an actual distance and ambient temperature.
 */
export function computeTemperatureErrorCm(actualDistanceCm: number, tempC: number): number {
  const c20 = calculateSpeedOfSound(20);
  const cActual = calculateSpeedOfSound(tempC);
  const measuredWithFixed20 = actualDistanceCm * (c20 / cActual);
  return Number((measuredWithFixed20 - actualDistanceCm).toFixed(1));
}

/**
 * Detects a rapidly falling object from time-ordered crown HC-SR04 samples.
 * Requires at least 2 samples, downward closing speed >= 120 cm/s, and object within 260 cm.
 */
export function detectFallingObject(samples: UltrasonicSample[]): FallingObjectAnalysis {
  if (samples.length < 2) {
    return {
      detected: false,
      closingSpeedCmPerSec: 0,
      latestDistanceCm: samples[0]?.distanceCm ?? 400,
      etaSeconds: null,
    };
  }

  const first = samples[0];
  const last = samples[samples.length - 1];
  const dtSec = (last.timeMs - first.timeMs) / 1000;
  if (dtSec <= 0) {
    return {
      detected: false,
      closingSpeedCmPerSec: 0,
      latestDistanceCm: last.distanceCm,
      etaSeconds: null,
    };
  }

  // Positive closingSpeed means object is approaching the crown sensor
  const closingSpeedCmPerSec = (first.distanceCm - last.distanceCm) / dtSec;
  const detected =
    closingSpeedCmPerSec >= 120 && last.distanceCm > 0 && last.distanceCm <= 260;

  const etaSeconds =
    closingSpeedCmPerSec > 10
      ? Number((last.distanceCm / closingSpeedCmPerSec).toFixed(2))
      : null;

  return {
    detected,
    closingSpeedCmPerSec: Number(closingSpeedCmPerSec.toFixed(1)),
    latestDistanceCm: Number(last.distanceCm.toFixed(1)),
    etaSeconds,
  };
}

/**
 * Evaluates total helmet modular weight, KCs <=150g add-on guideline compliance,
 * and longitudinal Center-of-Gravity offset + neck torque.
 */
export function evaluateSystemWeightAndCoG(config: ModularConfig): WeightAndCoGMetrics {
  const baseHelmetG = 410;
  const clipBracketG = 28; // Non-destructive insulated ABS clip frame
  // Core helmet-mounted electronics (Rear HC-SR04 #2 9g & Green LED 1g removed):
  // HC-SR04 #1 (9g) + Buzzer (6g) + 5x Tact switches (15g) + Red LED & PCB (7g) + Arduino Uno (52g) = 89g
  const coreElectronicsG = 89;
  const optionalG =
    (config.includeDht11 ? 4 : 0) +
    (config.includeMq2 ? 14 : 0) +
    (config.includeKy037 ? 5 : 0);

  const addonModuleG = clipBracketG + coreElectronicsG + optionalG;
  const totalG = baseHelmetG + addonModuleG;

  // Longitudinal moment calculation (mm from crown center; + front, - rear):
  // Front Red LED + N-switch: 11g at +115mm
  // Crown pod (HC-SR04 #1 + buzzer + Top switch + saddle): 30g at 0mm
  // Rear Arduino pod + S-switch + clip (HC-SR04 #2 removed): 66g at -98mm
  // Side switches & rails: 10g at 0mm
  // Optional: MQ-2 (+110mm), DHT22/11 (-55mm), KY-037 (0mm)
  const weightedMomentMm =
    11 * 115 +
    66 * -98 +
    (config.includeMq2 ? 14 * 110 : 0) +
    (config.includeDht11 ? 4 * -55 : 0);

  const cogOffsetMm = Number((weightedMomentMm / totalG).toFixed(1));
  const neckTorqueNm = Number(
    (Math.abs(weightedMomentMm) / 1000 / 1000 * 9.81).toFixed(3),
  );

  let balanceLabel = '전후 균형 양호';
  if (cogOffsetMm < -14) balanceLabel = '후면 편심 (경미)';
  else if (cogOffsetMm > 14) balanceLabel = '전면 편심 주의';

  return {
    baseHelmetG,
    addonModuleG,
    totalG,
    kcsWeightCompliant: addonModuleG <= 150,
    cogOffsetMm,
    neckTorqueNm,
    balanceLabel,
  };
}

/**
 * Estimates helmet-node power consumption and continuous runtime on a 3.7V 2500mAh Li-ion pack
 * (85% boost converter efficiency -> 7.8625 Wh usable).
 */
export function computePowerBudget(config: ModularConfig): PowerBudgetMetrics {
  // Base 5V components (Rear HC-SR04 #2 45mW & Green LED 30mW removed):
  // Arduino Uno (225mW) + HC-SR04 #1 avg (45mW) + Single Red LED avg (30mW) + Buzzer avg (25mW) + Switches (2mW) + Ext DHT (30mW headroom) = 357mW
  let totalPowerMw = 357;
  if (config.includeDht11) totalPowerMw += 12;
  if (config.includeMq2) totalPowerMw += 800; // Ceramic MOS heater bottleneck from engineering paper
  if (config.includeKy037) totalPowerMw += 20;

  const totalCurrentMa = Math.round(totalPowerMw / 5);
  const usableWh = 3.7 * 2.5 * 0.85; // 7.8625 Wh
  const batteryHours = Number(((usableWh * 1000) / totalPowerMw).toFixed(1));

  return {
    totalCurrentMa,
    totalPowerMw,
    batteryHours,
    exceedsShift8h: batteryHours >= 8,
  };
}

function fitLcd16(text: string): string {
  return text.slice(0, 16).padEnd(16, ' ');
}

function formatFourDigit(num: number): string {
  const clamped = Math.max(0, Math.min(9999, Math.round(num)));
  return String(clamped).padStart(4, '0');
}

const IMPACT_CODE_MAP: Record<ImpactDirection, { code: string; ko: string }> = {
  NONE: { code: 'OK', ko: '정상' },
  NORTH: { code: 'N-FRT', ko: '전면(북) 충격' },
  SOUTH: { code: 'S-RER', ko: '후면(남) 충격' },
  EAST: { code: 'E-RGT', ko: '우측(동) 충격' },
  WEST: { code: 'W-LFT', ko: '좌측(서) 충격' },
  CROWN: { code: 'TOP', ko: '정수리 충격' },
};

const COUPLED_TACTILE_MAP: Record<
  Exclude<ImpactDirection, 'NONE'>,
  Array<Exclude<ImpactDirection, 'NONE'>>
> = {
  NORTH: ['CROWN', 'EAST', 'WEST'],
  SOUTH: ['CROWN', 'EAST', 'WEST'],
  EAST: ['CROWN', 'NORTH'],
  WEST: ['CROWN', 'NORTH'],
  CROWN: ['NORTH', 'SOUTH', 'EAST', 'WEST'],
};

/**
 * Computes primary & adjacent coupled tactile switches depressed simultaneously
 * when the outer polygon shell deflects across the inter-shell gap toward the helmet.
 */
export function getCoupledTactileSwitches(dir: ImpactDirection): {
  primary: Exclude<ImpactDirection, 'NONE'> | null;
  coupled: Array<Exclude<ImpactDirection, 'NONE'>>;
} {
  if (dir === 'NONE') {
    return { primary: null, coupled: [] };
  }
  return {
    primary: dir,
    coupled: COUPLED_TACTILE_MAP[dir],
  };
}

/**
 * Deterministic central hazard state machine shared between the 3D Helmet,
 * 3D ATmega128 TPK-128V2.4 Control Center (16x2 LCD + 8 Green LEDs + 7-Seg), and UI HUD.
 */
export function evaluateHazardState(inputs: HazardInputs): HazardOutput {
  const workerCount = Math.max(1, Math.min(8, Math.round(inputs.activeWorkerCount)));
  const workerGreenLeds = Array.from({ length: 8 }, (_, idx) => idx < workerCount);

  // Priority 1: Falling object detected by Crown HC-SR04 #1 velocity algorithm
  if (inputs.fallingDetected) {
    workerGreenLeds[0] = false; // Worker #1 LED drops to signal hazard
    const dist = Math.round(inputs.fallingDistanceCm);
    const spd = (inputs.fallingSpeedCmPerSec / 100).toFixed(1);
    return {
      severity: 'CRITICAL',
      lcdLine1: fitLcd16('WARNING: FALLING'),
      lcdLine2: fitLcd16(`W1 ${dist}cm ${spd}m/s`),
      sevenSegText: formatFourDigit(dist),
      workerGreenLeds,
      workerFaultIndex: 0,
      helmetRedHz: 2.5,
      helmetGreenOn: false,
      buzzerMode: 'RAPID',
      alertTitleKo: '상부 낙하물 위험 감지',
      alertDetailKo: `정수리 초음파 감지: 거리 ${dist}cm · 접근속도 ${spd}m/s (즉시 대피)`,
    };
  }

  // Priority 2: 5-direction Tactile Switch impact / fall detection (N/S/E/W/Crown)
  if (inputs.impactDirection !== 'NONE') {
    workerGreenLeds[0] = false;
    const info = IMPACT_CODE_MAP[inputs.impactDirection];
    const coupledCount = getCoupledTactileSwitches(inputs.impactDirection).coupled.length;
    return {
      severity: 'CRITICAL',
      lcdLine1: fitLcd16(`ALERT: HIT ${info.code}`),
      lcdLine2: fitLcd16('W1 FALL/IMPACT!'),
      sevenSegText: '9999',
      workerGreenLeds,
      workerFaultIndex: 0,
      helmetRedHz: 2.5,
      helmetGreenOn: false,
      buzzerMode: 'RAPID',
      alertTitleKo: `틈새 택트 연동 충격 감지 (${info.ko})`,
      alertDetailKo: `외피 틈새 주 스위치 + 인접 ${coupledCount}개 스위치 동시 연동 눌림으로 정확도 검증 완료`,
    };
  }

  // Priority 3: Optional MQ-2 gas alarm (> 300 ppm)
  if (inputs.includeMq2 && inputs.gasPpm >= 300) {
    workerGreenLeds[0] = false;
    const ppm = Math.round(inputs.gasPpm);
    return {
      severity: 'CRITICAL',
      lcdLine1: fitLcd16('DANGER: GAS LEAK'),
      lcdLine2: fitLcd16(`W1 MQ2 ${ppm} PPM`),
      sevenSegText: formatFourDigit(ppm),
      workerGreenLeds,
      workerFaultIndex: 0,
      helmetRedHz: 2.5,
      helmetGreenOn: false,
      buzzerMode: 'RAPID',
      alertTitleKo: '유해가스 농도 임계 초과',
      alertDetailKo: `MQ-2 감지 ${ppm} ppm (기준 300 ppm 초과) — 환기 및 대피 필요`,
    };
  }

  // Priority 4: Dual-DHT 16x16 Heat Index Accumulation (HI_in >= HI_out + threshold) or headTemp >= 36C
  if (inputs.includeDht11) {
    const tempOutC = inputs.ambientTempC ?? 30;
    const humOutPct = inputs.ambientHumidityPct ?? 60;
    const tempInC = inputs.headTempC ?? tempOutC;
    const humInPct = inputs.headHumidityPct ?? 60;
    const diffTh = inputs.heatThresholdDiffC ?? 3.0;

    const heatEval = evaluateDualHeatIndexAlarm({
      tempOutC,
      humOutPct,
      tempInC,
      humInPct,
      thresholdDiffC: diffTh,
      strictTableRange: false,
    });

    if (heatEval.alarmOn && (heatEval.reason === 'HEAT_DIFF' || heatEval.reason === 'HEAT_ABSOLUTE')) {
      return {
        severity: 'WARNING',
        lcdLine1: fitLcd16(`W1:HEAT HI${heatEval.heatIndexInC.toFixed(1)}C`),
        lcdLine2: fitLcd16(`OUT${heatEval.heatIndexOutC.toFixed(1)} +${diffTh.toFixed(1)}C`),
        sevenSegText: formatFourDigit(heatEval.heatIndexIn10),
        workerGreenLeds,
        workerFaultIndex: 0,
        helmetRedHz: 1.0,
        helmetGreenOn: false,
        buzzerMode: 'INTERMITTENT',
        alertTitleKo: '헬멧 내·외부 체감온도 차 열 축적 경보',
        alertDetailKo: `내부 HI ${heatEval.heatIndexInC.toFixed(1)}°C ≥ 외부 HI ${heatEval.heatIndexOutC.toFixed(1)}°C + ${diffTh.toFixed(1)}°C (${heatEval.uartPacket})`,
      };
    }

    if (typeof inputs.headTempC === 'number' && inputs.headTempC >= 36) {
      const tempFormatted = inputs.headTempC.toFixed(1);
      return {
        severity: 'WARNING',
        lcdLine1: fitLcd16('CAUTION: HEAT!  '),
        lcdLine2: fitLcd16(`W1 HEAD ${tempFormatted}C`),
        sevenSegText: formatFourDigit(Math.round(inputs.headTempC * 10)),
        workerGreenLeds,
        workerFaultIndex: 0,
        helmetRedHz: 1.0,
        helmetGreenOn: false,
        buzzerMode: 'INTERMITTENT',
        alertTitleKo: '헬멧 내부 두부 고온 주의 (DHT)',
        alertDetailKo: `두부 온도 ${tempFormatted}°C (36.0°C 이상 열사병 주의 — 그늘 휴식 권장)`,
      };
    }
  }

  // Safe nominal state (helmetGreenOn is false because front Green LED D12 was removed)
  const displayTemp10 = Math.round((inputs.headTempC ?? inputs.ambientTempC ?? 28.5) * 10);
  return {
    severity: 'SAFE',
    lcdLine1: fitLcd16(`SAFE: ${workerCount} WORKERS`),
    lcdLine2: fitLcd16('ALL SENSORS OK  '),
    sevenSegText: formatFourDigit(displayTemp10),
    workerGreenLeds,
    workerFaultIndex: null,
    helmetRedHz: 0,
    helmetGreenOn: false,
    buzzerMode: 'OFF',
    alertTitleKo: '스마트 안전모 정상 감시 중',
    alertDetailKo: '전면 적색 LED 소등 · 상단 낙하물 초음파 + 내·외부 DHT 체감온도 감시 정상',
  };
}
