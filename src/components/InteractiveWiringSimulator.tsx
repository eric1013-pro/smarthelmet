import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Layers,
  ListChecks,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  evaluateHazardState,
  type ImpactDirection,
  type ModularConfig,
} from '../engineering/helmetEngine';
import {
  evaluateAtmega128Display,
  type AtmegaScenarioId,
  type FndDisplayMode,
  type ImpactDirectionId,
  type LedRoleMode,
} from '../engineering/atmega128Board';
import { Atmega128ControlPanel } from './Atmega128ControlPanel';

interface InteractiveWiringSimulatorProps {
  modularConfig: ModularConfig;
  onChangeModularConfig?: (patch: Partial<ModularConfig>) => void;
}

type SimulatorMode = 'guide' | 'simulate';
type SimScenarioId = AtmegaScenarioId;

interface WiringStepItem {
  step: number;
  shortTitle: string;
  title: string;
  summary: string;
  tip: string;
  connections: Array<{
    from: string;
    to: string;
    colorName: string;
    colorHex: string;
    note: string;
  }>;
}

function buildWiringSteps(modularConfig: ModularConfig): WiringStepItem[] {
  const dhtStatus = modularConfig.includeDht11 ? '장착됨' : '미장착';
  const mq2Status = modularConfig.includeMq2 ? '장착됨' : '미장착';
  const kyStatus = modularConfig.includeKy037 ? '장착됨' : '미장착';

  return [
    {
      step: 1,
      shortTitle: '1. 전원부',
      title: '5V 전원부 & 공통 접지(GND) 연결',
      summary: '배터리 승압기(MT3608 5V 출력)를 Arduino Uno R3의 5V 및 GND에 먼저 연결합니다.',
      tip: '100µF 전해 콘덴서를 5V-GND 사이에 병렬 연결하면 부저·초음파 동시 동작 시 전압 강하를 막아줍니다 (Ch 3 커패시터 평활).',
      connections: [
        {
          from: 'MT3608 OUT+ (5V)',
          to: 'Arduino Uno 5V 핀',
          colorName: '적색',
          colorHex: '#dc2626',
          note: '모든 센서 VCC(+5V) 공통 공급선',
        },
        {
          from: 'MT3608 OUT- (GND)',
          to: 'Arduino Uno GND 핀',
          colorName: '흑색',
          colorHex: '#0f172a',
          note: '전원·센서·ATmega128 스타(Star) 공통 접지',
        },
      ],
    },
    {
      step: 2,
      shortTitle: '2. 상단 초음파',
      title: '상단 낙하물 감지 초음파(HC-SR04 #1) 단일 채널 연결',
      summary: '후방 초음파 #2(D4/D5)를 제거하고, 정수리 상단 HC-SR04 #1을 D2(TRIG)/D3(ECHO)에 단독 연결합니다.',
      tip: '황색=TRIG(발사), 청색=ECHO(수신)로 배선하고, DHT22/11 온습도 센서로 계산한 음속 c(T)=331.3+0.606T를 반영합니다.',
      connections: [
        {
          from: 'HC-SR04 #1 (상단) TRIG',
          to: 'Arduino D2',
          colorName: '황색',
          colorHex: '#ca8a04',
          note: '20cm 점퍼선 · 중앙 아치 채널 통과',
        },
        {
          from: 'HC-SR04 #1 (상단) ECHO',
          to: 'Arduino D3',
          colorName: '청색',
          colorHex: '#2563eb',
          note: '20cm 점퍼선 · 낙하물 Δd/Δt 속도 측정',
        },
        {
          from: 'HC-SR04 #2 (후방)',
          to: 'D4 / D5 (제거됨 · 미사용)',
          colorName: '회색',
          colorHex: '#64748b',
          note: '하드웨어 단순화 요청에 따라 후방 초음파는 제거되었습니다.',
        },
      ],
    },
    {
      step: 3,
      shortTitle: '3. 틈새 택트',
      title: '외피-모체 틈새 5방향 연동 택트 스위치 (전·후·좌·우·정수리)',
      summary: '안전모 모체와 폴리곤 케이스 사이 틈새에 5개 택트를 배치해 D6~D10(INPUT_PULLUP)에 연결하고 공통 GND로 묶습니다.',
      tip: 'Ch 3/7 풀업 입력 원칙: 누르지 않으면 HIGH(1), 눌리면 LOW(0). 온습도 조건과 무관하게 누르면 5초 경보를 유지합니다.',
      connections: [
        {
          from: '전(N)·후(S)·우(E)·좌(W)·정수리 틈새 택트',
          to: 'Arduino D6 · D7 · D8 · D9 · D10',
          colorName: '청색',
          colorHex: '#1d4ed8',
          note: 'INPUT_PULLUP + 인접 스위치 동시 눌림 검증',
        },
        {
          from: '택트 스위치 5개 공통 단자',
          to: 'Arduino GND (공통 접지)',
          colorName: '흑색',
          colorHex: '#0f172a',
          note: '림 테두리를 따라 데이지 체인 접지 가능',
        },
      ],
    },
    {
      step: 4,
      shortTitle: '4. 단일 적색 LED',
      title: '전면 이마 단일 적색 경고 LED (D11 · 녹색 LED D12 제거됨)',
      summary: '전면 녹색 LED(D12)를 제거하고 전면 이마 베젤에 적색 경고 LED 1개(220Ω→D11)만 연결합니다.',
      tip: 'Ch 3 직렬 저항 계산: R=(Vcc−Vf)/I. 저항 없이 5V를 인가하면 LED가 손상되므로 애노드(+) 측에 220Ω 저항을 필수로 연결합니다.',
      connections: [
        {
          from: '전면 단일 적색 5mm LED ×1 (220Ω 직렬)',
          to: 'Arduino D11 (PWM)',
          colorName: '적색',
          colorHex: '#dc2626',
          note: '낙하/충격 2.5Hz · 열축적 1.0Hz 점멸 (정상 시 소등)',
        },
        {
          from: '전면 녹색 LED',
          to: 'D12 (제거됨 · 미사용)',
          colorName: '회색',
          colorHex: '#64748b',
          note: '하드웨어 단순화 요청에 따라 전면 녹색 LED는 제거되었습니다.',
        },
      ],
    },
    {
      step: 5,
      shortTitle: '5. 능동 부저',
      title: '정수리 5V 능동 부저 (2N2222 트랜지스터 구동)',
      summary: 'Arduino D13에서 1kΩ 저항 → 2N2222 베이스(B)를 거쳐 5V 능동 부저를 안전하게 구동합니다.',
      tip: 'D13 핀에 부저를 바로 꽂지 않고 NPN 트랜지스터와 1N4148 플라이백 다이오드를 거치면 MCU 과전류·역기전력을 예방합니다.',
      connections: [
        {
          from: '5V 능동 부저 (+1kΩ · 2N2222 NPN)',
          to: 'Arduino D13',
          colorName: '주황/황색',
          colorHex: '#ea580c',
          note: '85dB 경보음 · 역기전력 보호 1N4148 병렬',
        },
      ],
    },
    {
      step: 6,
      shortTitle: '6. 온습도·확장',
      title: '내/외부 온습도(DHT22/11 · A0 & PF1) 및 선택 센서 (MQ-2 · KY-037)',
      summary: `내부 DHT[${dhtStatus}], 외부 DHT(PF1 상시), MQ-2[${mq2Status}], KY-037[${kyStatus}]. 내·외부 체감온도 차(HI_in ≥ HI_out + 3.0°C)를 판별합니다.`,
      tip: '내부(A0)와 외부(ATmega128 PF1) 모두 10kΩ 풀업 저항이 필요하며, 펌웨어 상단 DHT_SENSOR_TYPE 매크로로 DHT22↔DHT11을 1줄 전환합니다.',
      connections: [
        {
          from: `내부 두부 DHT22/11 [${dhtStatus}]`,
          to: 'Arduino A0 (DATA + 10kΩ 풀업)',
          colorName: '녹색',
          colorHex: '#059669',
          note: '내부 체감온도(HI_in) & 음속 c(T) 보정 → UART @패킷 송신',
        },
        {
          from: '외부 기준 DHT22/11 (상시)',
          to: 'ATmega128 J14 PF1 (+10kΩ 풀업)',
          colorName: '청록색',
          colorHex: '#0284c7',
          note: 'Timer3 정밀 펄스 해석 · 외부 체감온도(HI_out) 기준선 측정',
        },
        {
          from: `MQ-2 유해가스 AO [${mq2Status}]`,
          to: 'Arduino A1 (Analog)',
          colorName: '주황색',
          colorHex: '#ea580c',
          note: 'LPG·메탄·연기 농도(300ppm 이상 경보 · 히터 800mW)',
        },
        {
          from: `KY-037 소음 센서 A0 [${kyStatus}]`,
          to: 'Arduino A2 (Analog)',
          colorName: '청록색',
          colorHex: '#0d9488',
          note: '85dBA 초과 건설 소음 감지 (LM393 비교기)',
        },
      ],
    },
    {
      step: 7,
      shortTitle: '7. UART0 연결',
      title: 'Arduino Uno R3 ↔ ATmega128 (TPK-128V2.4) UART0 연장 케이블 직결',
      summary: '아두이노 TX/RX 핀을 1~3m 트위스트 연장선(TX+GND 필수, 330Ω 보호저항)으로 ATmega128 J15(PE0/PE1)에 연결합니다.',
      tip: 'Ch 10 통신 규칙: J21(MAX232 ±12V)이 아닌 J15 PE0/PE1에 직결하고 GND만 공통 연결(+5V 연결 금지)! 업로드 시 D1 커넥터 분리, 통신 시 AVRISP mkII ISP 케이블 분리 필수.',
      connections: [
        {
          from: 'Arduino Uno D1 (TX)',
          to: 'ATmega128 J15 PE0 (RXD0)',
          colorName: '보라색',
          colorHex: '#7c3aed',
          note: '9600-8N1 경보 패킷 송신 (Uno → ATmega128)',
        },
        {
          from: 'Arduino Uno D0 (RX)',
          to: 'ATmega128 J15 PE1 (TXD0)',
          colorName: '청록색',
          colorHex: '#0891b2',
          note: '관제 응답/확인 명령 수신 (코드 업로드 시 분리)',
        },
        {
          from: 'Arduino Uno GND',
          to: 'ATmega128 J33 GND',
          colorName: '흑색',
          colorHex: '#0f172a',
          note: '필수! 공통 기준 접지 미연결 시 UART 프레임 깨짐',
        },
      ],
    },
    {
      step: 8,
      shortTitle: '8. TPK 보드 내부',
      title: 'TPK-128V2.4 중앙 관제 보드 내부 헤더 점퍼 결선 (충돌 해소)',
      summary: 'ATmega128 포트 헤더(J16~J20)를 LCD·LED·FND·부저·스위치 주변장치 헤더에 점퍼선으로 연결합니다.',
      tip: 'Ch 2 p.36 선배 Term Project(LCD/FND PORTA 충돌) & Ch 4 JTAG(PF4~PF7) 교훈 반영: LCD(PA+PC), LED(PD), FND(PB+PG) 포트를 완전 분리했습니다.',
      connections: [
        {
          from: 'J18 (PA0~7) · J19 (PC0~2)',
          to: 'J28 (LCD DB0~7) · J27 (RS/RW/E)',
          colorName: '청색',
          colorHex: '#2563eb',
          note: 'Ch 6 tpk_lcd8.h 표준 · VR5(10kΩ)로 명암 조절',
        },
        {
          from: 'J20 (PD0~PD7)',
          to: 'J29 (녹색 LED Y0~Y7)',
          colorName: '녹색',
          colorHex: '#16a34a',
          note: 'Ch 5 Active Low (0=점등, 1=소등) · AR2 330Ω',
        },
        {
          from: 'J16 (PB0~7) · J17 (PG0~3)',
          to: 'J31 (7-SEG a~p) · J30 (TR0~3)',
          colorName: '적색',
          colorHex: '#dc2626',
          note: 'CA형 FND (SEG[] 테이블) · PF4~7 JTAG 핀 보존',
        },
        {
          from: 'J15 (PE3 · PE4~7) · J14 (PF1~2)',
          to: 'J32(BUZZER) · J4(X4~7) · 외부DHT/적색LED',
          colorName: '황색',
          colorHex: '#ca8a04',
          note: 'Ch 7/8 INT4~7 모드 제어 + PF1 외부 DHT(Timer3) + PF2 외부 적색 LED',
        },
      ],
    },
  ];
}

const SCENARIO_CONFIG: Record<
  SimScenarioId,
  {
    label: string;
    badge: string;
    packet: string;
    fndText: string;
    activeSensor: 'none' | 'us1' | 'tact' | 'dht11' | 'mq2' | 'uart';
    fallingDetected: boolean;
    fallingDistCm: number;
    fallingSpeed: number;
    impact: ImpactDirection;
    gasPpm: number;
    explain: string;
  }
> = {
  safe: {
    label: '정상 대기 (SAFE)',
    badge: '정상',
    packet: '@300,600,0,1,0,280,45',
    fndText: '08.00',
    activeSensor: 'none',
    fallingDetected: false,
    fallingDistCm: 300,
    fallingSpeed: 0,
    impact: 'NONE',
    gasPpm: 45,
    explain:
      '내부 HI 31.4°C / 외부 HI 30.4°C (+1.0°C < +3.0°C) 안전 범위입니다. 전면 적색 LED(D11)는 소등 상태를 유지하며, ATmega128 LCD에 정상 대기를 표시합니다.',
  },
  falling: {
    label: '낙하물 감지 (HC-SR04 #1)',
    badge: '위험 · 낙하물',
    packet: '@300,600,0,1,1,038,45',
    fndText: '0038',
    activeSensor: 'us1',
    fallingDetected: true,
    fallingDistCm: 38,
    fallingSpeed: 265,
    impact: 'NONE',
    gasPpm: 45,
    explain:
      '정수리 HC-SR04 #1(D2/D3)이 급속 접근 낙하물 감지 → Uno가 D11 전면 적색 LED(2.5Hz) + D13 부저 작동 → D1(TX)→PE0(RXD0)로 ATmega128 LCD에 FALLING 경보 표시!',
  },
  impact: {
    label: '틈새 연동 택트 충격',
    badge: '위험 · 충격',
    packet: '@300,600,1,1,0,280,45',
    fndText: '01.E1',
    activeSensor: 'tact',
    fallingDetected: false,
    fallingDistCm: 300,
    fallingSpeed: 0,
    impact: 'NORTH',
    gasPpm: 45,
    explain:
      '폴리곤 외피 눌림 → 전면 주 택트(D6) + 인접 택트 동시 연동 감지(5초 경보 유지) → 온습도와 무관하게 D11 적색 LED + 부저 + ATmega128 경보 즉시 작동!',
  },
  heat: {
    label: '체감온도 +3.1°C 초과 (HI)',
    badge: '주의 · 열축적',
    packet: '@330,600,0,1,0,280,45',
    fndText: '01.H1',
    activeSensor: 'dht11',
    fallingDetected: false,
    fallingDistCm: 300,
    fallingSpeed: 0,
    impact: 'NONE',
    gasPpm: 45,
    explain:
      '내부 DHT(33°C/60% → HI_in 33.5°C)가 외부 기준 DHT(PF1: 30°C/60% → HI_out 30.4°C) + 3.0°C 기준(33.4°C)을 초과! 16×16 PROGMEM 테이블 비교 후 즉시 열 축적 경보 발생!',
  },
  uartErr: {
    label: 'UART 끊김 / 센서 오류',
    badge: '오류 · 점검',
    packet: 'NO PACKET (>1000ms)',
    fndText: '03.U1',
    activeSensor: 'uart',
    fallingDetected: false,
    fallingDistCm: 300,
    fallingSpeed: 0,
    impact: 'NONE',
    gasPpm: 45,
    explain:
      '1000ms 이상 Arduino @패킷 수신이 없거나 내·외부 DHT Checksum 오류 시 ATmega128 checkAlarm()이 통신/센서 이상 경보를 출력합니다.',
  },
  gas: {
    label: '유해가스 감지 (MQ-2)',
    badge: '주의 · 가스',
    packet: '@300,600,0,1,0,280,360',
    fndText: '0360',
    activeSensor: 'mq2',
    fallingDetected: false,
    fallingDistCm: 300,
    fallingSpeed: 0,
    impact: 'NONE',
    gasPpm: 360,
    explain:
      'MQ-2(A1) 아날로그 전압 상승(360ppm) → Uno가 D11 적색 LED + D13 부저 작동 → ATmega128 블루 LCD에 GAS 360ppm 표시 + PORTD 해당 작업자 녹색 LED 점멸!',
  },
};

export function InteractiveWiringSimulator({
  modularConfig,
  onChangeModularConfig,
}: InteractiveWiringSimulatorProps) {
  const [simMode, setSimMode] = useState<SimulatorMode>('guide');
  const [currentStep, setCurrentStep] = useState<number>(8);
  const [showAllSteps, setShowAllSteps] = useState<boolean>(true);
  const [scenario, setScenario] = useState<SimScenarioId>('safe');
  const [impactDirection, setImpactDirection] = useState<ImpactDirectionId>(1);
  const [ledRoleMode, setLedRoleMode] = useState<LedRoleMode>('worker_fleet');
  const [activeWorkerId, setActiveWorkerId] = useState<number>(3);
  const [fndMode, setFndMode] = useState<FndDisplayMode>('worker_code');
  const [offlineWorkers, setOfflineWorkers] = useState<number[]>([1, 2, 4, 5, 6, 7, 8]);
  const [elapsedAlertSec, setElapsedAlertSec] = useState<number>(0);
  const [blinkOn, setBlinkOn] = useState<boolean>(true);

  const activeScenario = SCENARIO_CONFIG[scenario];
  const wiringSteps = useMemo(() => buildWiringSteps(modularConfig), [modularConfig]);

  // Live blink clock for physical green fault LED (4Hz critical / 1.5Hz warning)
  useEffect(() => {
    if (scenario === 'safe') {
      setBlinkOn(true);
      setElapsedAlertSec(0);
      return;
    }
    const isCrit = scenario === 'falling' || scenario === 'impact' || scenario === 'uartErr';
    const blinkIntervalMs = isCrit ? 180 : 380;
    const blinkTimer = window.setInterval(() => {
      setBlinkOn((v) => !v);
    }, blinkIntervalMs);

    const secTimer = window.setInterval(() => {
      setElapsedAlertSec((s) => s + 1);
    }, 1000);

    return () => {
      window.clearInterval(blinkTimer);
      window.clearInterval(secTimer);
    };
  }, [scenario]);

  const handleToggleOfflineWorker = (workerId: number) => {
    setOfflineWorkers((prev) =>
      prev.includes(workerId)
        ? prev.filter((id) => id !== workerId)
        : [...prev, workerId],
    );
  };

  const handleSelectWorker = (workerId: number) => {
    setActiveWorkerId(workerId);
    setOfflineWorkers((prev) =>
      prev.length >= 7
        ? [1, 2, 3, 4, 5, 6, 7, 8].filter((id) => id !== workerId)
        : prev.filter((id) => id !== workerId),
    );
  };

  const handleToggleSingleOrAllFleet = () => {
    setOfflineWorkers((prev) =>
      prev.length > 0
        ? []
        : [1, 2, 3, 4, 5, 6, 7, 8].filter((id) => id !== activeWorkerId),
    );
  };

  const simHazard = useMemo(
    () =>
      evaluateHazardState({
        fallingDetected: activeScenario.fallingDetected,
        fallingDistanceCm: activeScenario.fallingDistCm,
        fallingSpeedCmPerSec: activeScenario.fallingSpeed,
        impactDirection: activeScenario.impact,
        gasPpm: activeScenario.gasPpm,
        includeMq2: scenario === 'gas' ? true : modularConfig.includeMq2,
        includeDht11: scenario === 'heat' ? true : modularConfig.includeDht11,
        ambientTempC: scenario === 'heat' ? 30 : modularConfig.ambientTempC,
        ambientHumidityPct: 60,
        headTempC: scenario === 'heat' ? 33 : (modularConfig.innerTempC ?? modularConfig.ambientTempC + 1),
        headHumidityPct: 60,
        heatThresholdDiffC: 3.0,
        activeWorkerCount: 8 - offlineWorkers.filter((id) => id !== activeWorkerId).length,
      }),
    [
      activeScenario,
      activeWorkerId,
      modularConfig.ambientTempC,
      modularConfig.includeDht11,
      modularConfig.includeMq2,
      modularConfig.innerTempC,
      offlineWorkers,
      scenario,
    ],
  );

  // Authentic ATmega128 (TPK-128V2.4) display output (16x2 HD44780 LCD, 8x Green LEDs, 4-Digit FND)
  const boardState = useMemo(
    () =>
      evaluateAtmega128Display({
        scenario,
        activeWorkerId,
        fndMode,
        ledRoleMode,
        impactDirection,
        elapsedAlertSec,
        offlineWorkers,
      }),
    [activeWorkerId, elapsedAlertSec, fndMode, impactDirection, ledRoleMode, offlineWorkers, scenario],
  );

  const stepMeta = wiringSteps[currentStep - 1];

  // Determine visual emphasis for each wiring group (1..8)
  const wireStyle = (groupStep: number, simActive = false, installed = true) => {
    const dimFactor = installed ? 1 : 0.35;
    if (simMode === 'simulate') {
      return {
        opacity: (simActive ? 1 : 0.22) * dimFactor,
        strokeWidth: simActive ? 3.2 : 1.8,
        animated: simActive,
        dashed: !installed,
      };
    }
    if (showAllSteps) {
      return {
        opacity: 0.92 * dimFactor,
        strokeWidth: installed ? 2.3 : 1.7,
        animated: false,
        dashed: !installed,
      };
    }
    if (groupStep === currentStep) {
      return {
        opacity: 1 * (installed ? 1 : 0.55),
        strokeWidth: 3.3,
        animated: true,
        dashed: !installed,
      };
    }
    if (groupStep < currentStep) {
      return {
        opacity: 0.28 * dimFactor,
        strokeWidth: 1.8,
        animated: false,
        dashed: !installed,
      };
    }
    return {
      opacity: 0.08 * dimFactor,
      strokeWidth: 1.4,
      animated: false,
      dashed: !installed,
    };
  };

  const isAlarm = boardState.severity !== 'SAFE';
  const isCritical = boardState.severity === 'CRITICAL';
  const isSimAlarm = simMode === 'simulate' && isAlarm;

  const us1SimActive = simMode === 'simulate' && activeScenario.activeSensor === 'us1';
  const tactSimActive = simMode === 'simulate' && activeScenario.activeSensor === 'tact';
  const dhtSimActive = simMode === 'simulate' && activeScenario.activeSensor === 'dht11';
  const mq2SimActive = simMode === 'simulate' && activeScenario.activeSensor === 'mq2';
  const ledRedSimActive = simMode === 'simulate' && isAlarm;
  const buzzerSimActive = simMode === 'simulate' && (simHazard.buzzerMode !== 'OFF' || scenario === 'heat' || scenario === 'uartErr');
  const uartSimActive = simMode === 'simulate';
  const tpkInternalHighlighted = !showAllSteps && simMode === 'guide' && currentStep === 8;

  const stPower = wireStyle(1, simMode === 'simulate');
  const stUs1 = wireStyle(2, us1SimActive);
  const stTact = wireStyle(3, tactSimActive);
  const stLedRed = wireStyle(4, ledRedSimActive);
  const stBuzzer = wireStyle(5, buzzerSimActive);
  const stOptA0 = wireStyle(6, dhtSimActive, modularConfig.includeDht11);
  const stOptA1 = wireStyle(6, mq2SimActive, modularConfig.includeMq2);
  const stOptA2 = wireStyle(6, false, modularConfig.includeKy037);
  const stUart = wireStyle(7, uartSimActive);

  // Reusable animated signal dot traveling along an SVG path
  const renderSignalPulse = (pathD: string, color: string, duration = '1.2s', show = false) => {
    if (!show) return null;
    return (
      <circle r="4.5" fill={color} stroke="#ffffff" strokeWidth="1.5">
        <animateMotion dur={duration} repeatCount="indefinite" path={pathD} />
      </circle>
    );
  };

  // Dedicated orthogonal routing lanes (x = 338..454, zero overlaps with text)
  const pTactGnd = 'M 324 246 L 340 246 L 340 170 L 470 170';
  const pUs1Trig = 'M 324 52 L 352 52 L 352 200 L 470 200';
  const pUs1Echo = 'M 324 76 L 364 76 L 364 224 L 470 224';
  const pTactSig = 'M 324 218 L 400 218 L 400 306 L 470 306';
  const pLedRed = 'M 470 342 L 414 342 L 414 315 L 324 315';
  const pBuzzer = 'M 470 404 L 438 404 L 438 396 L 324 396';
  const pOptA0 = 'M 324 495 L 470 495';
  const pOptA1 = 'M 324 549 L 470 549';
  const pOptA2 = 'M 324 603 L 470 603';

  // Center-to-Right UART0 Bridge (Arduino Uno R3 <-> ATmega128 TPK-128V2.4)
  const pUartTx = 'M 736 218 L 888 218';
  const pUartRx = 'M 888 266 L 736 266';
  const pUartGnd = 'M 736 314 L 888 314';
  const pUartVcc = 'M 736 362 L 888 362';

  const lcdLine1 = boardState.lcdLine1;
  const lcdLine2 = boardState.lcdLine2;
  const fndDisplay = boardState.fnd.formatted;

  const strokeDashFor = (st: { animated: boolean; dashed: boolean }) => {
    if (st.animated) return '8 4';
    if (st.dashed) return '5 4';
    return undefined;
  };

  return (
    <div className="space-y-4" data-testid="interactive-wiring-simulator">
      {/* Top Control Bar: Mode Switcher + Step/Scenario Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Sub-mode Toggle */}
          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
            role="tablist"
            aria-label="2D 배선 시뮬레이터 모드"
          >
            <button
              type="button"
              role="tab"
              aria-selected={simMode === 'guide'}
              onClick={() => setSimMode('guide')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                simMode === 'guide'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
              단계별 배선 따라하기 (8단계)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simMode === 'simulate'}
              onClick={() => setSimMode('simulate')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                simMode === 'simulate'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              실시간 신호 흐름 시뮬레이션
            </button>
          </div>

          {simMode === 'guide' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllSteps((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  showAllSteps
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {showAllSteps ? '단계별 집중 보기' : '전체 배선 한번에 보기'}
              </button>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAllSteps(false);
                    setCurrentStep((s) => Math.max(1, s - 1));
                  }}
                  disabled={!showAllSteps && currentStep <= 1}
                  aria-label="이전 배선 단계"
                  className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-2 text-xs font-mono-tabular font-semibold text-slate-800">
                  {currentStep} / {wiringSteps.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAllSteps(false);
                    setCurrentStep((s) => Math.min(wiringSteps.length, s + 1));
                  }}
                  disabled={!showAllSteps && currentStep >= wiringSteps.length}
                  aria-label="다음 배선 단계"
                  className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                아래 시나리오 버튼 또는 왼쪽 센서 카드를 클릭해 신호 흐름을 확인하세요
              </span>
              {scenario !== 'safe' && (
                <button
                  type="button"
                  onClick={() => setScenario('safe')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  정상 복구
                </button>
              )}
            </div>
          )}
        </div>

        {/* Step Buttons OR Live Scenario Trigger Buttons */}
        {simMode === 'guide' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
            {wiringSteps.map((st) => {
              const active = !showAllSteps && currentStep === st.step;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => {
                    setShowAllSteps(false);
                    setCurrentStep(st.step);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border text-left transition-colors truncate ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                      : st.step < currentStep || showAllSteps
                        ? 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st.shortTitle}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(SCENARIO_CONFIG) as SimScenarioId[]).map((id) => {
              const sc = SCENARIO_CONFIG[id];
              const active = scenario === id;
              const isDanger = id === 'falling' || id === 'impact';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setScenario(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? id === 'safe'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : isDanger
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  {sc.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive 3-Zone 2D Visual Wiring Board (Sensors <-> Arduino Uno R3 <-> ATmega128 TPK-128V2.4) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-x-auto">
        <svg
          viewBox="0 0 1240 676"
          className="w-full min-w-[980px] h-auto block select-none"
          role="img"
          aria-label="아두이노 Uno R3, 헬멧 센서 키트 및 ATmega128 TPK-128V2.4 2D 배선 시뮬레이터"
        >
          <defs>
            <pattern id="sim-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#cbd5e1" opacity="0.55" />
            </pattern>
            <filter id="card-shadow" x="-5%" y="-5%" width="110%" height="112%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.07" />
            </filter>
            <marker id="arrow-purple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#7c3aed" />
            </marker>
            <marker id="arrow-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0891b2" />
            </marker>
          </defs>

          <rect x="0" y="0" width="1240" height="676" fill="#f8fafc" />
          <rect x="0" y="0" width="1240" height="676" fill="url(#sim-grid)" />

          {/* Column Zone Labels */}
          <text x="20" y="18" fontSize="11" fontWeight="700" fill="#475569">
            ZONE 1 · 헬멧 부착 센서 및 선택 모듈 {simMode === 'simulate' ? '(센서 클릭 가능)' : ''}
          </text>
          <text x="470" y="18" fontSize="11" fontWeight="700" fill="#0f766e">
            ZONE 2 · Arduino Uno R3 (헬멧 제어기)
          </text>
          <text x="888" y="18" fontSize="11" fontWeight="700" fill="#4338ca">
            ZONE 3 · ATmega128 TPK-128V2.4 (중앙 관제 보드 · 충돌 해소 포트맵)
          </text>

          {/* ========================================================= */}
          {/* WIRE ROUTING LAYER (ORTHOGONAL DEDICATED LANES)           */}
          {/* ========================================================= */}

          {/* Step 1: Power Supply -> Arduino Uno 5V / GND */}
          <g opacity={stPower.opacity}>
            <path
              d="M 530 94 L 530 118"
              fill="none"
              stroke="#dc2626"
              strokeWidth={stPower.strokeWidth}
              strokeLinecap="round"
            />
            <path
              d="M 600 94 L 600 118"
              fill="none"
              stroke="#0f172a"
              strokeWidth={stPower.strokeWidth}
              strokeLinecap="round"
            />
            <text x="537" y="110" fontSize="9.5" fontWeight="700" fill="#dc2626">
              +5V
            </text>
            <text x="607" y="110" fontSize="9.5" fontWeight="700" fill="#0f172a">
              GND
            </text>
          </g>

          {/* Step 2: HC-SR04 #1 only (#2 removed) */}
          <g opacity={stUs1.opacity} strokeLinejoin="round" strokeLinecap="round">
            <path
              d={pUs1Trig}
              fill="none"
              stroke="#ca8a04"
              strokeWidth={stUs1.strokeWidth}
              strokeDasharray={strokeDashFor(stUs1)}
            />
            <path
              d={pUs1Echo}
              fill="none"
              stroke="#2563eb"
              strokeWidth={stUs1.strokeWidth}
              strokeDasharray={strokeDashFor(stUs1)}
            />
          </g>

          {/* Step 3: 5-Way Tactile Switches */}
          <g opacity={stTact.opacity} strokeLinejoin="round" strokeLinecap="round">
            <path
              d={pTactSig}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth={stTact.strokeWidth}
              strokeDasharray={strokeDashFor(stTact)}
            />
            <path
              d={pTactGnd}
              fill="none"
              stroke="#1e293b"
              strokeWidth={stTact.strokeWidth}
            />
          </g>

          {/* Step 4: Single Front Red Warning LED (Green D12 removed) */}
          <g opacity={stLedRed.opacity} strokeLinejoin="round" strokeLinecap="round">
            <path
              d={pLedRed}
              fill="none"
              stroke="#dc2626"
              strokeWidth={stLedRed.strokeWidth}
              strokeDasharray={strokeDashFor(stLedRed)}
            />
          </g>

          {/* Step 5: 5V Active Buzzer */}
          <g opacity={stBuzzer.opacity} strokeLinejoin="round" strokeLinecap="round">
            <path
              d={pBuzzer}
              fill="none"
              stroke="#ea580c"
              strokeWidth={stBuzzer.strokeWidth}
              strokeDasharray={strokeDashFor(stBuzzer)}
            />
          </g>

          {/* Step 6: Individual Optional Sensor Wires (DHT11 A0, MQ-2 A1, KY-037 A2) */}
          <g opacity={stOptA0.opacity} strokeLinecap="round">
            <path
              d={pOptA0}
              fill="none"
              stroke="#059669"
              strokeWidth={stOptA0.strokeWidth}
              strokeDasharray={strokeDashFor(stOptA0)}
            />
            <rect x="358" y="481" width="76" height="14" rx="3" fill="#ecfdf5" stroke="#a7f3d0" />
            <text x="396" y="491" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#047857">
              10kΩ 풀업 → A0
            </text>
          </g>
          <g opacity={stOptA1.opacity} strokeLinecap="round">
            <path
              d={pOptA1}
              fill="none"
              stroke="#ea580c"
              strokeWidth={stOptA1.strokeWidth}
              strokeDasharray={strokeDashFor(stOptA1)}
            />
            <rect x="366" y="535" width="60" height="14" rx="3" fill="#fff7ed" stroke="#fed7aa" />
            <text x="396" y="545" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#c2410c">
              AO → A1
            </text>
          </g>
          <g opacity={stOptA2.opacity} strokeLinecap="round">
            <path
              d={pOptA2}
              fill="none"
              stroke="#0d9488"
              strokeWidth={stOptA2.strokeWidth}
              strokeDasharray={strokeDashFor(stOptA2)}
            />
            <rect x="362" y="589" width="68" height="14" rx="3" fill="#f0fdfa" stroke="#99f6e4" />
            <text x="396" y="599" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#0f766e">
              LM393 → A2
            </text>
          </g>

          {/* Step 7: UART0 Serial Bridge (Arduino Uno R3 <-> ATmega128 TPK-128V2.4) */}
          <g opacity={stUart.opacity} strokeLinecap="round">
            <path
              d={pUartTx}
              fill="none"
              stroke="#7c3aed"
              strokeWidth={stUart.strokeWidth}
              strokeDasharray={strokeDashFor(stUart)}
              markerEnd="url(#arrow-purple)"
            />
            <path
              d={pUartRx}
              fill="none"
              stroke="#0891b2"
              strokeWidth={stUart.strokeWidth}
              markerEnd="url(#arrow-cyan)"
            />
            <path
              d={pUartGnd}
              fill="none"
              stroke="#0f172a"
              strokeWidth={stUart.strokeWidth}
            />
            <path
              d={pUartVcc}
              fill="none"
              stroke="#dc2626"
              strokeWidth={1.6}
              strokeDasharray="4 4"
            />
            {/* Clean Channel Labels */}
            <rect x="748" y="196" width="128" height="17" rx="4" fill="#f5f3ff" stroke="#c4b5fd" />
            <text x="812" y="208" textAnchor="middle" fontSize="9" fontWeight="700" fill="#6d28d9">
              D1(TX) → PE0(RXD0)
            </text>
            <rect x="748" y="244" width="128" height="17" rx="4" fill="#ecfeff" stroke="#a5f3fc" />
            <text x="812" y="256" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0e7490">
              D0(RX) ← PE1(TXD0)
            </text>
            <rect x="756" y="292" width="112" height="17" rx="4" fill="#f1f5f9" stroke="#cbd5e1" />
            <text x="812" y="304" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f172a">
              공통 GND (J33 필수)
            </text>
            <text x="812" y="354" textAnchor="middle" fontSize="8.8" fill="#b91c1c">
              +5V (별도전원 시 생략)
            </text>

            {/* Live UART Packet Badge in Simulation Mode */}
            {simMode === 'simulate' && (
              <g>
                <rect
                  x="742"
                  y="142"
                  width="140"
                  height="38"
                  rx="6"
                  fill={isAlarm ? '#fef2f2' : '#ecfdf5'}
                  stroke={isAlarm ? '#ef4444' : '#10b981'}
                  strokeWidth="1.4"
                />
                <text
                  x="812"
                  y="157"
                  textAnchor="middle"
                  fontSize="8.8"
                  fontWeight="700"
                  fill={isAlarm ? '#b91c1c' : '#047857'}
                >
                  UART0 9600bps (UBRR0=95)
                </text>
                <text
                  x="812"
                  y="172"
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#0f172a"
                >
                  {boardState.uartPacket}
                </text>
              </g>
            )}
          </g>

          {/* Animated Live Signal Pulses */}
          {renderSignalPulse(pUs1Echo, '#0284c7', '1.1s', us1SimActive)}
          {renderSignalPulse(pTactSig, '#2563eb', '0.95s', tactSimActive)}
          {renderSignalPulse(pOptA0, '#059669', '1.05s', dhtSimActive)}
          {renderSignalPulse(pOptA1, '#ea580c', '1.05s', mq2SimActive)}
          {renderSignalPulse(pLedRed, '#ef4444', '0.85s', ledRedSimActive)}
          {renderSignalPulse(pBuzzer, '#f97316', '0.9s', buzzerSimActive)}
          {renderSignalPulse(
            pUartTx,
            isSimAlarm ? '#ef4444' : '#7c3aed',
            isSimAlarm ? '0.9s' : '1.7s',
            uartSimActive && scenario !== 'uartErr',
          )}

          {/* ========================================================= */}
          {/* ZONE 1: HELMET SENSORS & ACTUATORS (LEFT COLUMN)          */}
          {/* ========================================================= */}

          {/* Module 1: HC-SR04 #1 (Crown Falling Object) */}
          <g
            onClick={() => {
              if (simMode === 'simulate') setScenario('falling');
              else {
                setShowAllSteps(false);
                setCurrentStep(2);
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            <rect
              x="20"
              y="30"
              width="304"
              height="72"
              rx="10"
              fill={us1SimActive ? '#eff6ff' : '#ffffff'}
              stroke={us1SimActive || (!showAllSteps && simMode === 'guide' && currentStep === 2) ? '#2563eb' : '#cbd5e1'}
              strokeWidth={us1SimActive ? 2.4 : 1.4}
            />
            <circle cx="48" cy="66" r="12.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.8" />
            <circle cx="48" cy="66" r="6.5" fill="#1e293b" />
            <circle cx="78" cy="66" r="12.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.8" />
            <circle cx="78" cy="66" r="6.5" fill="#1e293b" />
            <text x="102" y="51" fontSize="12" fontWeight="700" fill="#0f172a">
              HC-SR04 #1 (상단 낙하물)
            </text>
            <text x="102" y="68" fontSize="9.8" fill="#475569">
              정수리 상향 30° · 음속 c(T) 보정 단독
            </text>
            <text x="102" y="86" fontSize="9.5" fontFamily="monospace" fontWeight="600" fill="#1d4ed8">
              TRIG→D2 · ECHO→D3 · 5V/GND
            </text>
            <circle cx="324" cy="52" r="4.5" fill="#ca8a04" />
            <circle cx="324" cy="76" r="4.5" fill="#2563eb" />
          </g>

          {/* Module 2: Removed Rear Ultrasonic Notice Card (Clean Consolidation Status) */}
          <g filter="url(#card-shadow)">
            <rect
              x="20"
              y="112"
              width="304"
              height="72"
              rx="10"
              fill="#f1f5f9"
              stroke="#cbd5e1"
              strokeWidth="1.2"
              strokeDasharray="5 3"
            />
            <text x="36" y="135" fontSize="11.2" fontWeight="700" fill="#475569">
              후방 초음파 #2 · 전면 녹색 LED (제거 완료)
            </text>
            <text x="36" y="153" fontSize="9.6" fill="#64748b">
              요청에 따라 D4/D5 초음파와 D12 녹색 LED는 제거되었으며
            </text>
            <text x="36" y="169" fontSize="9.3" fontFamily="monospace" fill="#0369a1">
              상단 초음파 #1 + 내·외부 DHT 체감온도 감시에 집중
            </text>
          </g>

          {/* Module 3: 5-Way Tactile Switches */}
          <g
            onClick={() => {
              if (simMode === 'simulate') setScenario('impact');
              else {
                setShowAllSteps(false);
                setCurrentStep(3);
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            <rect
              x="20"
              y="194"
              width="304"
              height="74"
              rx="10"
              fill={tactSimActive ? '#fef2f2' : '#ffffff'}
              stroke={tactSimActive || (!showAllSteps && simMode === 'guide' && currentStep === 3) ? '#2563eb' : '#cbd5e1'}
              strokeWidth={tactSimActive ? 2.4 : 1.4}
            />
            <rect x="36" y="210" width="42" height="42" rx="6" fill="#1e293b" />
            <circle cx="57" cy="231" r="12" fill={tactSimActive ? '#ef4444' : '#2563eb'} />
            <text x="92" y="216" fontSize="12" fontWeight="700" fill="#0f172a">
              틈새 연동 5방향 택트 (×5)
            </text>
            <text x="92" y="233" fontSize="9.8" fill="#475569">
              외피-모체 틈새 배치 · 0.1µF 디바운스
            </text>
            <text x="92" y="251" fontSize="9.5" fontFamily="monospace" fontWeight="600" fill="#1d4ed8">
              D6~D10 (INPUT_PULLUP) · 공통 GND
            </text>
            <circle cx="324" cy="218" r="4.5" fill="#1d4ed8" />
            <circle cx="324" cy="246" r="4.5" fill="#0f172a" />
          </g>

          {/* Module 4: Single Optimal Front Red Warning LED (Green D12 Removed) */}
          <g
            onClick={() => {
              if (simMode === 'guide') {
                setShowAllSteps(false);
                setCurrentStep(4);
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            <rect
              x="20"
              y="278"
              width="304"
              height="74"
              rx="10"
              fill={ledRedSimActive ? '#fef2f2' : '#ffffff'}
              stroke={ledRedSimActive ? '#ef4444' : (!showAllSteps && simMode === 'guide' && currentStep === 4) ? '#dc2626' : '#cbd5e1'}
              strokeWidth={ledRedSimActive ? 2.4 : 1.4}
            />
            <circle
              cx="56"
              cy="315"
              r="14"
              fill={ledRedSimActive ? '#ef4444' : '#fca5a5'}
              stroke="#991b1b"
              strokeWidth="2"
            />
            <text x="90" y="300" fontSize="12" fontWeight="700" fill="#0f172a">
              전면 단일 적색 경고 LED (×1)
            </text>
            <text x="90" y="317" fontSize="9.8" fill="#475569">
              220Ω 직렬 저항 (전면 녹색 LED D12 제거)
            </text>
            <text x="90" y="335" fontSize="9.5" fontFamily="monospace" fontWeight="600" fill="#b91c1c">
              적색→D11(PWM) · GND ({ledRedSimActive ? '경보 점멸 중!' : '정상 소등'})
            </text>
            <circle cx="324" cy="315" r="4.5" fill="#dc2626" />
          </g>

          {/* Module 5: 5V Active Buzzer */}
          <g
            onClick={() => {
              if (simMode === 'guide') {
                setShowAllSteps(false);
                setCurrentStep(5);
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            <rect
              x="20"
              y="362"
              width="304"
              height="72"
              rx="10"
              fill={buzzerSimActive ? '#fff7ed' : '#ffffff'}
              stroke={buzzerSimActive || (!showAllSteps && simMode === 'guide' && currentStep === 5) ? '#ea580c' : '#cbd5e1'}
              strokeWidth={buzzerSimActive ? 2.4 : 1.4}
            />
            <circle cx="54" cy="398" r="17" fill="#1e293b" stroke={buzzerSimActive ? '#f97316' : '#475569'} strokeWidth="2.4" />
            <circle cx="54" cy="398" r="5.5" fill={buzzerSimActive ? '#fb923c' : '#64748b'} />
            <text x="84" y="384" fontSize="12" fontWeight="700" fill="#0f172a">
              5V 능동 부저 (85dB 경보음)
            </text>
            <text x="84" y="401" fontSize="9.8" fill="#475569">
              1kΩ → 2N2222 NPN · 1N4148 역기전력 보호
            </text>
            <text x="84" y="419" fontSize="9.5" fontFamily="monospace" fontWeight="600" fill="#c2410c">
              D13 → Base(B) · {buzzerSimActive ? '경보음 출력 중!' : '대기 상태'}
            </text>
            <circle cx="324" cy="396" r="4.5" fill="#ea580c" />
          </g>

          {/* Module 6: Spacious Optional Sensor Slots (DHT11 Temp/Humidity + MQ-2 + KY-037) */}
          <g filter="url(#card-shadow)">
            <rect
              x="20"
              y="444"
              width="304"
              height="190"
              rx="10"
              fill="#f8fafc"
              stroke={!showAllSteps && simMode === 'guide' && currentStep === 6 ? '#059669' : '#94a3b8'}
              strokeWidth={!showAllSteps && simMode === 'guide' && currentStep === 6 ? 2.2 : 1.4}
            />
            <text x="32" y="462" fontSize="10.5" fontWeight="700" fill="#065f46">
              선택 센서 슬롯 (배지 클릭 시 장착/해제 전환)
            </text>

            {/* Sub-card 6a: DHT11 Temp/Humidity */}
            <g
              onClick={() => {
                if (simMode === 'simulate') setScenario('heat');
                else {
                  setShowAllSteps(false);
                  setCurrentStep(6);
                }
              }}
              className="cursor-pointer"
            >
              <rect
                x="30"
                y="472"
                width="284"
                height="46"
                rx="7"
                fill={dhtSimActive ? '#d1fae5' : modularConfig.includeDht11 ? '#ffffff' : '#f1f5f9'}
                stroke={dhtSimActive ? '#059669' : modularConfig.includeDht11 ? '#10b981' : '#cbd5e1'}
                strokeWidth={dhtSimActive ? 2.2 : 1.4}
                strokeDasharray={modularConfig.includeDht11 ? undefined : '4 3'}
              />
              <rect x="40" y="482" width="18" height="24" rx="2.5" fill="#0ea5e9" />
              <text x="66" y="490" fontSize="11" fontWeight="700" fill="#0f172a">
                DHT22/11 내부 온습도 (선택)
              </text>
              <text x="66" y="506" fontSize="9.2" fontFamily="monospace" fill="#047857">
                A0 · 기준 {modularConfig.ambientTempC}°C · HI비교/음속보정
              </text>
              <g
                onClick={(e) => {
                  if (!onChangeModularConfig) return;
                  e.stopPropagation();
                  onChangeModularConfig({ includeDht11: !modularConfig.includeDht11 });
                }}
                className={onChangeModularConfig ? 'cursor-pointer' : undefined}
              >
                <rect
                  x="258"
                  y="482"
                  width="48"
                  height="18"
                  rx="4"
                  fill={modularConfig.includeDht11 ? '#059669' : '#94a3b8'}
                />
                <text x="282" y="494" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#ffffff">
                  {modularConfig.includeDht11 ? '장착됨' : '미장착'}
                </text>
              </g>
              <circle cx="324" cy="495" r="4.5" fill={modularConfig.includeDht11 ? '#059669' : '#94a3b8'} />
            </g>

            {/* Sub-card 6b: MQ-2 Gas */}
            <g
              onClick={() => {
                if (simMode === 'simulate') setScenario('gas');
                else {
                  setShowAllSteps(false);
                  setCurrentStep(6);
                }
              }}
              className="cursor-pointer"
            >
              <rect
                x="30"
                y="526"
                width="284"
                height="46"
                rx="7"
                fill={mq2SimActive ? '#ffedd5' : modularConfig.includeMq2 ? '#ffffff' : '#f1f5f9'}
                stroke={mq2SimActive ? '#ea580c' : modularConfig.includeMq2 ? '#f97316' : '#cbd5e1'}
                strokeWidth={mq2SimActive ? 2.2 : 1.4}
                strokeDasharray={modularConfig.includeMq2 ? undefined : '4 3'}
              />
              <circle cx="49" cy="549" r="10" fill="#94a3b8" stroke="#334155" strokeWidth="1.4" />
              <text x="66" y="544" fontSize="11" fontWeight="700" fill="#0f172a">
                MQ-2 유해가스 (선택)
              </text>
              <text x="66" y="560" fontSize="9.2" fontFamily="monospace" fill="#c2410c">
                A1 · 가연성 가스·연기 (+800mW)
              </text>
              <g
                onClick={(e) => {
                  if (!onChangeModularConfig) return;
                  e.stopPropagation();
                  onChangeModularConfig({ includeMq2: !modularConfig.includeMq2 });
                }}
                className={onChangeModularConfig ? 'cursor-pointer' : undefined}
              >
                <rect
                  x="258"
                  y="536"
                  width="48"
                  height="18"
                  rx="4"
                  fill={modularConfig.includeMq2 ? '#ea580c' : '#94a3b8'}
                />
                <text x="282" y="548" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#ffffff">
                  {modularConfig.includeMq2 ? '장착됨' : '미장착'}
                </text>
              </g>
              <circle cx="324" cy="549" r="4.5" fill={modularConfig.includeMq2 ? '#ea580c' : '#94a3b8'} />
            </g>

            {/* Sub-card 6c: KY-037 Sound */}
            <g
              onClick={() => {
                if (simMode === 'guide') {
                  setShowAllSteps(false);
                  setCurrentStep(6);
                }
              }}
              className="cursor-pointer"
            >
              <rect
                x="30"
                y="580"
                width="284"
                height="46"
                rx="7"
                fill={modularConfig.includeKy037 ? '#ffffff' : '#f1f5f9'}
                stroke={modularConfig.includeKy037 ? '#0d9488' : '#cbd5e1'}
                strokeWidth={1.4}
                strokeDasharray={modularConfig.includeKy037 ? undefined : '4 3'}
              />
              <rect x="40" y="593" width="18" height="18" rx="9" fill="#334155" />
              <text x="66" y="598" fontSize="11" fontWeight="700" fill="#0f172a">
                KY-037 소음 감지 (선택)
              </text>
              <text x="66" y="614" fontSize="9.2" fontFamily="monospace" fill="#0f766e">
                A2 · LM393 비교기 (85dBA 초과)
              </text>
              <g
                onClick={(e) => {
                  if (!onChangeModularConfig) return;
                  e.stopPropagation();
                  onChangeModularConfig({ includeKy037: !modularConfig.includeKy037 });
                }}
                className={onChangeModularConfig ? 'cursor-pointer' : undefined}
              >
                <rect
                  x="258"
                  y="590"
                  width="48"
                  height="18"
                  rx="4"
                  fill={modularConfig.includeKy037 ? '#0d9488' : '#94a3b8'}
                />
                <text x="282" y="602" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#ffffff">
                  {modularConfig.includeKy037 ? '장착됨' : '미장착'}
                </text>
              </g>
              <circle cx="324" cy="603" r="4.5" fill={modularConfig.includeKy037 ? '#0d9488' : '#94a3b8'} />
            </g>
          </g>

          {/* ========================================================= */}
          {/* ZONE 2: POWER MODULE + ARDUINO UNO R3 (CENTER COLUMN)     */}
          {/* ========================================================= */}

          {/* 5V Power Supply Box */}
          <g
            onClick={() => {
              if (simMode === 'guide') {
                setShowAllSteps(false);
                setCurrentStep(1);
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            <rect
              x="470"
              y="30"
              width="266"
              height="64"
              rx="10"
              fill="#ffffff"
              stroke={!showAllSteps && simMode === 'guide' && currentStep === 1 ? '#dc2626' : '#cbd5e1'}
              strokeWidth={!showAllSteps && simMode === 'guide' && currentStep === 1 ? 2.4 : 1.4}
            />
            <rect x="484" y="44" width="40" height="36" rx="4" fill="#fef2f2" stroke="#dc2626" />
            <text x="504" y="66" textAnchor="middle" fontSize="11" fontWeight="800" fill="#dc2626">
              5V
            </text>
            <text x="536" y="55" fontSize="11.5" fontWeight="700" fill="#0f172a">
              Li-ion 2500mAh + MT3608 승압
            </text>
            <text x="536" y="73" fontSize="9.8" fill="#475569">
              안정화 5V 출력 · 100µF 평활 콘덴서
            </text>
          </g>

          {/* Arduino Uno R3 Main Board */}
          <g filter="url(#card-shadow)">
            <rect
              x="470"
              y="118"
              width="266"
              height="516"
              rx="12"
              fill="#08677a"
              stroke="#0e4f5c"
              strokeWidth="2"
            />
            <rect
              x="478"
              y="126"
              width="250"
              height="500"
              rx="8"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.2"
            />
            {/* USB-B & DC Barrel Jack silhouettes */}
            <rect x="614" y="112" width="44" height="30" rx="3" fill="#cbd5e1" stroke="#475569" />
            <text x="636" y="131" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#334155">
              USB
            </text>
            <rect x="672" y="114" width="32" height="26" rx="3" fill="#1e293b" />

            {/* Board Title */}
            <text x="603" y="164" textAnchor="middle" fontSize="15" fontWeight="800" fill="#ffffff">
              ARDUINO UNO R3
            </text>
            <text x="603" y="180" textAnchor="middle" fontSize="9.5" fill="#bae6fd">
              ATmega328P · 헬멧 제어기
            </text>

            {/* ON & TX Status LEDs */}
            <circle cx="577" cy="198" r="4.5" fill="#22c55e" />
            <text x="586" y="201" fontSize="8.5" fontWeight="700" fill="#dcfce7">
              ON
            </text>
            <circle
              cx="621"
              cy="198"
              r="4.5"
              fill={isAlarm ? '#f59e0b' : '#fde68a'}
              opacity={isAlarm ? 1 : 0.45}
            />
            <text x="630" y="201" fontSize="8.5" fontWeight="700" fill="#fef3c7">
              TX
            </text>

            {/* DIP-28 ATmega328P Chip */}
            <rect x="570" y="276" width="66" height="184" rx="4" fill="#111827" stroke="#334155" />
            <text
              x="603"
              y="368"
              textAnchor="middle"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
              fill="#e2e8f0"
              transform="rotate(-90 603 368)"
            >
              ATMEGA328P-PU
            </text>

            {/* Left Pin Headers (Sensors & Helmet Actuators) */}
            {(
              [
                { y: 146, label: '5V', fill: '#dc2626' },
                { y: 170, label: 'GND', fill: '#111827' },
                { y: 200, label: 'D2', fill: '#ca8a04' },
                { y: 224, label: 'D3', fill: '#2563eb' },
                { y: 248, label: 'D4 (미사용)', fill: '#64748b' },
                { y: 272, label: 'D5 (미사용)', fill: '#64748b' },
                { y: 306, label: 'D6~D10', fill: '#1d4ed8' },
                { y: 342, label: 'D11~ (적)', fill: '#dc2626' },
                { y: 368, label: 'D12 (미사용)', fill: '#64748b' },
                { y: 404, label: 'D13', fill: '#ea580c' },
                { y: 495, label: 'A0 (DHT)', fill: modularConfig.includeDht11 ? '#059669' : '#64748b' },
                { y: 549, label: 'A1 (MQ2)', fill: modularConfig.includeMq2 ? '#ea580c' : '#64748b' },
                { y: 603, label: 'A2 (KY)', fill: modularConfig.includeKy037 ? '#0d9488' : '#64748b' },
              ] as const
            ).map((pin) => (
              <g key={pin.label}>
                <rect x="470" y={pin.y - 8.5} width="72" height="17" rx="3" fill="#0f172a" />
                <circle cx="470" cy={pin.y} r="4.5" fill={pin.fill} stroke="#ffffff" strokeWidth="1" />
                <text
                  x="480"
                  y={pin.y + 3.5}
                  fontSize="9.2"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#f8fafc"
                >
                  {pin.label}
                </text>
              </g>
            ))}

            {/* Right Pin Headers (UART0 Serial Output to ATmega128) */}
            {(
              [
                { y: 218, label: 'D1 (TX)', fill: '#7c3aed' },
                { y: 266, label: 'D0 (RX)', fill: '#0891b2' },
                { y: 314, label: 'GND', fill: '#111827' },
                { y: 362, label: '5V', fill: '#dc2626' },
              ] as const
            ).map((pin) => (
              <g key={pin.label}>
                <rect x="662" y={pin.y - 9} width="74" height="18" rx="3" fill="#0f172a" />
                <circle cx="736" cy={pin.y} r="4.5" fill={pin.fill} stroke="#ffffff" strokeWidth="1" />
                <text
                  x="726"
                  y={pin.y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#f8fafc"
                >
                  {pin.label}
                </text>
              </g>
            ))}

            <text x="603" y="544" textAnchor="middle" fontSize="9.2" fill="#cffafe" fontWeight="600">
              칼만 필터 · 음속 c(T) 보정
            </text>
            <text x="603" y="560" textAnchor="middle" fontSize="9" fill="#a5f3fc">
              c(T) 보정 · 경보 판단 · UART0 송신
            </text>
          </g>

          {/* ========================================================= */}
          {/* ZONE 3: ATMEGA128 TPK-128V2.4 REAL BLUE BOARD (RIGHT COL) */}
          {/* ========================================================= */}
          <g
            onClick={() => {
              if (simMode === 'guide') {
                setShowAllSteps(false);
                setCurrentStep((prev) => (prev === 7 ? 8 : 7));
              }
            }}
            className="cursor-pointer"
            filter="url(#card-shadow)"
          >
            {/* Authentic Royal Blue TPK-128V2.4 PCB */}
            <rect
              x="888"
              y="30"
              width="332"
              height="604"
              rx="12"
              fill="#0f3b78"
              stroke={
                isCritical
                  ? '#ef4444'
                  : !showAllSteps && simMode === 'guide' && (currentStep === 7 || currentStep === 8)
                    ? '#7c3aed'
                    : '#1d4ed8'
              }
              strokeWidth={
                isCritical || (!showAllSteps && simMode === 'guide' && (currentStep === 7 || currentStep === 8))
                  ? 2.8
                  : 2
              }
            />
            <rect
              x="896"
              y="38"
              width="316"
              height="588"
              rx="8"
              fill="none"
              stroke="rgba(186,230,253,0.28)"
              strokeWidth="1"
            />
            {/* Corner brass mounting standoffs */}
            {[
              [902, 44],
              [1206, 44],
              [902, 620],
              [1206, 620],
            ].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
            ))}

            <text x="1054" y="53" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="#ffffff">
              TPK-128V2.4 (ATmega128)
            </text>
            <text x="1054" y="67" textAnchor="middle" fontSize="8.8" fill="#bae6fd">
              PORTA(LCD) · PORTD(LED) · PORTB/G(7-Seg) 완전 분리
            </text>

            {/* Authentic 16x2 Cobalt-Blue Backlit HD44780 CLCD (1602A) */}
            <rect
              x="904"
              y="74"
              width="300"
              height="96"
              rx="6"
              fill="#15803d"
              stroke={tpkInternalHighlighted ? '#fde047' : '#14532d'}
              strokeWidth={tpkInternalHighlighted ? 2 : 1.5}
            />
            <text x="912" y="85" fontSize="7.2" fontFamily="monospace" fill="#dcfce7" fontWeight="700">
              PA0~7(J18→J28) · PC0~2(J19→J27) · VR5
            </text>
            {/* VR5 Blue Contrast Trimpot beside LCD */}
            <rect x="1176" y="77" width="18" height="12" rx="2" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.9" />
            <circle cx="1185" cy="83" r="3" fill="#e2e8f0" />
            {/* Black LCD Bezel */}
            <rect x="912" y="90" width="284" height="72" rx="4" fill="#0b1120" stroke="#334155" strokeWidth="1.2" />
            {/* Cobalt-Blue Backlit Glass */}
            <rect x="920" y="97" width="268" height="58" rx="3" fill="#0a3ea8" stroke="#3b82f6" strokeWidth="1" />
            <rect x="926" y="103" width="256" height="20" rx="1.5" fill="#072c7d" opacity="0.65" />
            <rect x="926" y="127" width="256" height="20" rx="1.5" fill="#072c7d" opacity="0.65" />
            <text
              x="932"
              y="118"
              fontSize="13.5"
              fontFamily="monospace"
              fontWeight="800"
              fill="#ffffff"
              xmlSpace="preserve"
            >
              {lcdLine1}
            </text>
            <text
              x="932"
              y="142"
              fontSize="13.5"
              fontFamily="monospace"
              fontWeight="800"
              fill="#e0f2fe"
              xmlSpace="preserve"
            >
              {lcdLine2}
            </text>

            {/* UART0 Terminal Block (J15) on Left Side of ATmega128 */}
            <rect
              x="904"
              y="178"
              width="134"
              height="200"
              rx="6"
              fill="#08244d"
              stroke={!showAllSteps && simMode === 'guide' && currentStep === 7 ? '#a78bfa' : '#3b82f6'}
              strokeWidth={!showAllSteps && simMode === 'guide' && currentStep === 7 ? 2 : 1}
              strokeOpacity="0.85"
            />
            <text x="971" y="195" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#bae6fd">
              J15 UART0 (TTL 5V)
            </text>
            {(
              [
                { y: 218, label: 'PE0 (RXD0)', fill: '#7c3aed' },
                { y: 266, label: 'PE1 (TXD0)', fill: '#0891b2' },
                { y: 314, label: 'GND (J33)', fill: '#64748b' },
                { y: 362, label: 'VCC (+5V)', fill: '#dc2626' },
              ] as const
            ).map((pin) => (
              <g key={pin.label}>
                <circle cx="888" cy={pin.y} r="5" fill={pin.fill} stroke="#ffffff" strokeWidth="1.2" />
                <text
                  x="914"
                  y={pin.y + 3.5}
                  fontSize="9.8"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#f8fafc"
                >
                  {pin.label}
                </text>
              </g>
            ))}

            {/* U1 ATmega128A 64-Pin TQFP Chip + X1 14.7456MHz + 4KB EEPROM */}
            <rect x="1046" y="178" width="158" height="126" rx="6" fill="#08244d" stroke="#3b82f6" strokeOpacity="0.55" />
            <rect x="1062" y="186" width="126" height="66" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.3" />
            <circle cx="1072" cy="196" r="2.3" fill="#94a3b8" />
            <text x="1125" y="210" textAnchor="middle" fontSize="10.5" fontFamily="monospace" fontWeight="800" fill="#f8fafc">
              U1 ATMEGA128
            </text>
            <text x="1125" y="226" textAnchor="middle" fontSize="8.2" fontFamily="monospace" fill="#38bdf8">
              USART0_RX_vect · CTC 1s
            </text>
            <text x="1125" y="241" textAnchor="middle" fontSize="7.8" fontFamily="monospace" fill="#a7f3d0">
              4KB 내장 EEPROM (Ch 13)
            </text>
            <rect x="1062" y="262" width="126" height="24" rx="12" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <text x="1125" y="277" textAnchor="middle" fontSize="8.3" fontFamily="monospace" fontWeight="800" fill="#0f172a">
              X1 14.7456MHz (0.0%)
            </text>

            {/* Onboard Buzzer Indicator (J32 / PE3 / TR5) */}
            <rect
              x="1046"
              y="310"
              width="158"
              height="34"
              rx="6"
              fill="#08244d"
              stroke={tpkInternalHighlighted ? '#fde047' : '#3b82f6'}
              strokeWidth={tpkInternalHighlighted ? 1.8 : 1}
              strokeOpacity="0.7"
            />
            <circle
              cx="1064"
              cy="327"
              r="9"
              fill="#0f172a"
              stroke={boardState.boardBuzzerOn ? '#fbbf24' : '#64748b'}
              strokeWidth="1.8"
            />
            <circle cx="1064" cy="327" r="3" fill={boardState.boardBuzzerOn ? '#fbbf24' : '#475569'} />
            <text x="1080" y="324" fontSize="8.3" fontFamily="monospace" fontWeight="700" fill="#f8fafc">
              J32 BUZZER (PE3/TR5)
            </text>
            <text
              x="1080"
              y="337"
              fontSize="8"
              fontWeight="700"
              fill={boardState.boardBuzzerOn ? '#fde047' : '#93c5fd'}
            >
              {boardState.boardBuzzerOn ? '경보음 출력 중!' : '대기 (TR5 OFF)'}
            </text>

            {/* J4 Tactile Switches X4~X7 (PE4~PE7 / INT4~7) */}
            <rect
              x="1046"
              y="350"
              width="158"
              height="28"
              rx="6"
              fill="#08244d"
              stroke={tpkInternalHighlighted ? '#fde047' : '#3b82f6'}
              strokeWidth={tpkInternalHighlighted ? 1.8 : 1}
              strokeOpacity="0.7"
            />
            <text x="1125" y="363" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#e0f2fe">
              J4 X4~X7 → PE4~7 (INT4~7)
            </text>
            <text x="1125" y="374" textAnchor="middle" fontSize="7.4" fontFamily="monospace" fill="#93c5fd">
              EICRB=0xAA · 모드/해제/로그
            </text>

            {/* U6 4-Digit Red 7-Segment FND Display (PB0~7 J31 · PG0~3 J30 CA) */}
            <rect
              x="904"
              y="386"
              width="300"
              height="74"
              rx="6"
              fill="#08244d"
              stroke={tpkInternalHighlighted ? '#fde047' : '#3b82f6'}
              strokeWidth={tpkInternalHighlighted ? 2 : 1}
              strokeOpacity="0.8"
            />
            <text x="914" y="401" fontSize="8.3" fontWeight="700" fill="#bae6fd">
              U6 7-SEG (PB0~7 J31 · PG0~3 J30 CA) · {boardState.fnd.captionKo}
            </text>
            <rect x="914" y="408" width="280" height="44" rx="4" fill="#180505" stroke="#450a0a" />
            {boardState.fnd.digits.map((digit, idx) => {
              const dx = 949 + idx * 70;
              return (
                <g key={`fnd-${idx}`}>
                  <rect
                    x={dx - 26}
                    y="413"
                    width="52"
                    height="34"
                    rx="3"
                    fill="#260909"
                    stroke="#450a0a"
                    strokeWidth="0.9"
                  />
                  <text
                    x={dx}
                    y="438"
                    textAnchor="middle"
                    fontSize="24"
                    fontFamily="monospace"
                    fontWeight="800"
                    fill="#ff3b30"
                  >
                    {digit}
                  </text>
                  {boardState.fnd.dots[idx] && (
                    <circle cx={dx + 20} cy="439" r="3" fill="#ff3b30" />
                  )}
                </g>
              );
            })}

            {/* 8x Physically GREEN Worker LEDs in Real 2x4 Matrix (PD0~7 J20->J29 Active Low) */}
            <rect
              x="904"
              y="468"
              width="300"
              height="104"
              rx="6"
              fill="#08244d"
              stroke={tpkInternalHighlighted ? '#fde047' : '#3b82f6'}
              strokeWidth={tpkInternalHighlighted ? 2 : 1}
              strokeOpacity="0.8"
            />
            <text x="914" y="483" fontSize="8.3" fontWeight="700" fill="#bae6fd">
              작업자 녹색 LED ×8 (PD0~7 J20→J29 · Active Low)
            </text>
            <text x="1194" y="483" textAnchor="end" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#86efac">
              PORTD={boardState.portBitmaskHex}
            </text>
            {boardState.workerLeds.map((led) => {
              const cx = 942 + led.col * 70;
              const cy = led.row === 0 ? 509 : 549;
              const isBlinking = led.state === 'BLINK_FAST' || led.state === 'BLINK_SLOW';
              const isLit = led.state === 'ON' || (isBlinking && blinkOn);
              const isSelected = led.workerId === activeWorkerId;

              return (
                <g
                  key={led.workerId}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectWorker(led.workerId);
                  }}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r="12.5"
                      fill="none"
                      stroke={isBlinking ? '#fbbf24' : '#7dd3fc'}
                      strokeWidth="1.8"
                      strokeDasharray={isBlinking ? '3 2' : undefined}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r="8.5"
                    fill={
                      led.state === 'OFF'
                        ? '#0b2a19'
                        : isLit
                          ? '#22c55e'
                          : '#14532d'
                    }
                    stroke={
                      led.state === 'OFF'
                        ? '#14532d'
                        : isLit
                          ? '#bbf7d0'
                          : '#166534'
                    }
                    strokeWidth="1.6"
                  />
                  <text
                    x={cx + 14}
                    y={cy - 1}
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="800"
                    fill={isSelected ? '#fde047' : '#ffffff'}
                  >
                    W{led.workerId}
                  </text>
                  <text
                    x={cx + 14}
                    y={cy + 9}
                    fontSize="7.3"
                    fontFamily="monospace"
                    fill="#93c5fd"
                  >
                    {led.pin}
                  </text>
                </g>
              );
            })}

            {/* TPK-128V2.4 Internal Board Jumper Strip (Highlighted on Step 8) */}
            <rect
              x="904"
              y="580"
              width="300"
              height="42"
              rx="6"
              fill={tpkInternalHighlighted ? '#1e3a8a' : '#061c3d'}
              stroke={tpkInternalHighlighted ? '#fde047' : '#3b82f6'}
              strokeWidth={tpkInternalHighlighted ? 2.2 : 1}
            />
            <text x="914" y="596" fontSize="8.3" fontWeight="700" fill={tpkInternalHighlighted ? '#fde047' : '#bae6fd'}>
              보드 내부 점퍼 (Ch 2 PORTA 충돌 해소 · Ch 4 JTAG 보존)
            </text>
            <text x="914" y="611" fontSize="7.9" fontFamily="monospace" fill="#e2e8f0">
              PA→LCD · PC→CTRL · PD→LED · PB/PG→FND · PF1→외부DHT11 · PF4~7 JTAG보존
            </text>
          </g>

          {/* Bottom Wire Legend Strip */}
          <g>
            <rect x="20" y="644" width="1200" height="24" rx="5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1" />
            {[
              { x: 34, color: '#dc2626', label: '적색: +5V / 적색 LED', dash: false },
              { x: 185, color: '#0f172a', label: '흑색: 공통 GND', dash: false },
              { x: 300, color: '#ca8a04', label: '황색: TRIG / 부저', dash: false },
              { x: 425, color: '#2563eb', label: '청색: ECHO / 5방향 택트', dash: false },
              { x: 585, color: '#059669', label: '녹색: 내부 DHT22/11(A0)', dash: false },
              { x: 755, color: '#7c3aed', label: '보라/청록: UART0 교차', dash: false },
              { x: 915, color: '#64748b', label: '점선: 미장착 선택 센서', dash: true },
            ].map((item) => (
              <g key={item.label}>
                <line
                  x1={item.x}
                  y1="656"
                  x2={item.x + 18}
                  y2="656"
                  stroke={item.color}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray={item.dash ? '4 3' : undefined}
                />
                <text x={item.x + 24} y="659.5" fontSize="9.5" fontWeight="600" fill="#334155">
                  {item.label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* Dedicated ATmega128 TPK-128V2.4 Deep-Dive Interactive Control Center (LCD + 8 Green Worker LEDs + 4 FND Ideas) */}
      <Atmega128ControlPanel
        boardState={boardState}
        activeWorkerId={activeWorkerId}
        onSelectWorker={handleSelectWorker}
        fndMode={fndMode}
        onSelectFndMode={setFndMode}
        scenario={scenario}
        onSelectScenario={(next) => {
          setScenario(next);
          if (next !== 'safe') setSimMode('simulate');
        }}
        impactDirection={impactDirection}
        onSelectImpactDirection={(dir) => {
          setImpactDirection(dir);
          setScenario('impact');
          setSimMode('simulate');
        }}
        ledRoleMode={ledRoleMode}
        onChangeLedRoleMode={setLedRoleMode}
        offlineWorkers={offlineWorkers}
        onToggleOfflineWorker={handleToggleOfflineWorker}
        onToggleSingleOrAllFleet={handleToggleSingleOrAllFleet}
        blinkOn={blinkOn}
      />

      {/* Bottom Context Card: Step-by-Step Pin Guide OR Live Signal Flow Explanation */}
      {simMode === 'guide' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-mono-tabular font-semibold text-blue-700">
                STEP {stepMeta.step} / {wiringSteps.length}
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">{stepMeta.title}</h3>
              <p className="text-xs text-slate-600 mt-1">{stepMeta.summary}</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 text-xs text-amber-900 max-w-md">
              <strong className="font-semibold">조립 · 수업 팁:</strong> {stepMeta.tip}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 font-semibold">점퍼 선 색상</th>
                  <th className="px-3 py-2 font-semibold">출발 (센서 · 모듈)</th>
                  <th className="px-3 py-2 font-semibold">도착 (아두이노 · ATmega128)</th>
                  <th className="px-3 py-2 font-semibold">연결 포인트</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stepMeta.connections.map((conn) => (
                  <tr key={`${conn.from}-${conn.to}`}>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: conn.colorHex }}
                          aria-hidden="true"
                        />
                        {conn.colorName}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                      {conn.from}
                    </td>
                    <td className="px-3 py-2 font-mono-tabular font-semibold text-blue-700">
                      {conn.to}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{conn.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div
          className={`border rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4 ${
            isCritical
              ? 'bg-red-50 border-red-200 text-red-950'
              : isAlarm
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="space-y-1 flex-1 min-w-[260px]">
            <div className="inline-flex items-center gap-2 text-xs font-bold">
              <Cpu className="w-4 h-4" aria-hidden="true" />
              <span>
                현재 시뮬레이션: 작업자 W0{activeWorkerId} · {activeScenario.label}
              </span>
              <span className="font-mono-tabular opacity-80">({boardState.uartPacket})</span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{activeScenario.explain}</p>
          </div>

          <div className="text-right font-mono-tabular text-xs space-y-0.5 shrink-0">
            <div>
              ATmega128 7-Seg: <strong>{fndDisplay}</strong>
            </div>
            <div>
              ATmega128 LCD: <strong>{lcdLine1.trim()}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
