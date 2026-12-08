import { useCallback, useRef, useState } from 'react';
import { BookOpen, Cpu, Download, SlidersHorizontal, Thermometer } from 'lucide-react';
import {
  BOM_PARTS,
  calculateSpeedOfSound,
  computeTemperatureErrorCm,
  type ModularConfig,
  type PowerBudgetMetrics,
  type WeightAndCoGMetrics,
} from '../engineering/helmetEngine';
import {
  COURSE_REFERENCE_NOTES,
  TPK128_COURSE_PINMAP,
} from '../engineering/atmega128Board';
import { BeginnerWiringGuide } from './BeginnerWiringGuide';
import { InteractiveWiringSimulator } from './InteractiveWiringSimulator';

interface WiringAndBomViewProps {
  modularConfig: ModularConfig;
  onChangeModularConfig: (patch: Partial<ModularConfig>) => void;
  weightMetrics: WeightAndCoGMetrics;
  powerMetrics: PowerBudgetMetrics;
}

type CircuitGroupId = 'all' | 'power' | 'ultrasonic' | 'tact' | 'actuators' | 'optional';
type SchematicSheetId = 'uno' | 'atmega128';
type HarnessBoardTab = 'uno' | 'tpk128';

const CIRCUIT_TABS: Array<{ id: CircuitGroupId; label: string }> = [
  { id: 'all', label: '전체 회로' },
  { id: 'power', label: '전원부 (5V/GND)' },
  { id: 'ultrasonic', label: '상단 초음파 (D2·D3)' },
  { id: 'tact', label: '5방향 택트 (D6~D10)' },
  { id: 'actuators', label: '적색 LED · 부저 (D11·D13)' },
  { id: 'optional', label: '온습도·확장·UART (A0~A2)' },
];

interface WireHarnessRow {
  id: string;
  group: Exclude<CircuitGroupId, 'all'>;
  colorName: string;
  colorHex: string;
  signal: string;
  arduinoPin: string;
  targetModule: string;
  targetPin: string;
  cableType: string;
  lengthCm: number;
  routingPath: string;
  optionalKey?: 'dht11' | 'mq2' | 'ky037';
}

const WIRE_HARNESS_ROWS: WireHarnessRow[] = [
  {
    id: 'w-pwr-5v',
    group: 'power',
    colorName: '적색',
    colorHex: '#dc2626',
    signal: '+5V MAIN BUS',
    arduinoPin: '5V (Power)',
    targetModule: 'MT3608 승압기 → 공통 5V 분배',
    targetPin: 'OUT+ / VCC',
    cableType: '22AWG 실리콘 / M-F',
    lengthCm: 12,
    routingPath: '후면 배터리 포드 → Uno 5V & 100µF 평활 콘덴서',
  },
  {
    id: 'w-pwr-gnd',
    group: 'power',
    colorName: '흑색',
    colorHex: '#1e293b',
    signal: 'COMMON GND',
    arduinoPin: 'GND (×2 공통)',
    targetModule: '전원부 + 전 센서·액추에이터',
    targetPin: 'OUT- / GND',
    cableType: '22AWG 실리콘 / M-F',
    lengthCm: 12,
    routingPath: '후면 공통 접지 스타(Star) 결선 (노이즈 방지)',
  },
  {
    id: 'w-us1-trig',
    group: 'ultrasonic',
    colorName: '황색',
    colorHex: '#ca8a04',
    signal: 'US1_TRIG (낙하물)',
    arduinoPin: 'D2',
    targetModule: 'HC-SR04 #1 (정수리)',
    targetPin: 'TRIG',
    cableType: 'Dupont M-F 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 중앙 아치 내부 채널 → 정수리 포드',
  },
  {
    id: 'w-us1-echo',
    group: 'ultrasonic',
    colorName: '청색',
    colorHex: '#2563eb',
    signal: 'US1_ECHO (낙하물)',
    arduinoPin: 'D3',
    targetModule: 'HC-SR04 #1 (정수리)',
    targetPin: 'ECHO',
    cableType: 'Dupont M-F 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 중앙 아치 내부 채널 → 정수리 포드 (D4/D5 후방 #2 제거됨)',
  },
  {
    id: 'w-sw-n',
    group: 'tact',
    colorName: '청색',
    colorHex: '#1d4ed8',
    signal: 'SW1_NORTH (전면)',
    arduinoPin: 'D6 (PULLUP)',
    targetModule: '택트 스위치 #1 (전면 챙)',
    targetPin: 'NO 단자 (+0.1µF)',
    cableType: 'Dupont M-M 30cm',
    lengthCm: 30,
    routingPath: '후면 Uno → 좌측 절연 림 클립 → 전면 챙 중앙',
  },
  {
    id: 'w-sw-s',
    group: 'tact',
    colorName: '청색',
    colorHex: '#1d4ed8',
    signal: 'SW2_SOUTH (후면)',
    arduinoPin: 'D7 (PULLUP)',
    targetModule: '택트 스위치 #2 (후면 림)',
    targetPin: 'NO 단자 (+0.1µF)',
    cableType: 'Dupont M-M 10cm',
    lengthCm: 10,
    routingPath: '후면 Uno → 후면 림 클립 최단 결선',
  },
  {
    id: 'w-sw-e',
    group: 'tact',
    colorName: '청색',
    colorHex: '#1d4ed8',
    signal: 'SW3_EAST (우측)',
    arduinoPin: 'D8 (PULLUP)',
    targetModule: '택트 스위치 #3 (우측 림)',
    targetPin: 'NO 단자 (+0.1µF)',
    cableType: 'Dupont M-M 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 우측 절연 림 클립 중간 지점',
  },
  {
    id: 'w-sw-w',
    group: 'tact',
    colorName: '청색',
    colorHex: '#1d4ed8',
    signal: 'SW4_WEST (좌측)',
    arduinoPin: 'D9 (PULLUP)',
    targetModule: '택트 스위치 #4 (좌측 림)',
    targetPin: 'NO 단자 (+0.1µF)',
    cableType: 'Dupont M-M 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 좌측 절연 림 클립 중간 지점',
  },
  {
    id: 'w-sw-top',
    group: 'tact',
    colorName: '청색',
    colorHex: '#1d4ed8',
    signal: 'SW5_CROWN (정수리)',
    arduinoPin: 'D10 (PULLUP)',
    targetModule: '택트 스위치 #5 (정수리)',
    targetPin: 'NO 단자 (+0.1µF)',
    cableType: 'Dupont M-M 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 중앙 아치 내부 채널 → 정수리 포드',
  },
  {
    id: 'w-led-red',
    group: 'actuators',
    colorName: '적색',
    colorHex: '#dc2626',
    signal: 'LED_RED ×1 (단일 경고 · 녹색 제거)',
    arduinoPin: 'D11 (PWM)',
    targetModule: '전면 적색 5mm LED ×1 (220Ω 직렬)',
    targetPin: 'Anode (+) ×1 · D12 미사용',
    cableType: 'Dupont M-M 30cm',
    lengthCm: 30,
    routingPath: '후면 Uno → 좌측 절연 림 → 전면 이마 단일 베젤 (녹색 LED 제거됨)',
  },
  {
    id: 'w-buz-drv',
    group: 'actuators',
    colorName: '황색',
    colorHex: '#d97706',
    signal: 'BUZZER_DRV (85dB)',
    arduinoPin: 'D13',
    targetModule: '1kΩ → 2N2222 NPN → 정수리 부저',
    targetPin: 'Base (B) → BZ-',
    cableType: 'Dupont M-F 20cm',
    lengthCm: 20,
    routingPath: '후면 트랜지스터 구동부 → 중앙 아치 → 정수리 부저',
  },
  {
    id: 'w-opt-dht',
    group: 'optional',
    colorName: '녹색',
    colorHex: '#059669',
    signal: 'DHT22/11_DATA (내부 온습도)',
    arduinoPin: 'A0 (10kΩ 풀업)',
    targetModule: 'DHT22(기본)/DHT11 내부 두부 온습도',
    targetPin: 'DATA (Pin 2) ↔ PF1 외부 기준 비교',
    cableType: 'Dupont M-F 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 내부 서스펜션 틈새 → 헬멧 안쪽 (HI_in 계산용)',
    optionalKey: 'dht11',
  },
  {
    id: 'w-opt-mq2',
    group: 'optional',
    colorName: '주황색',
    colorHex: '#ea580c',
    signal: 'MQ2_AO (선택 · 유해가스)',
    arduinoPin: 'A1 (Analog)',
    targetModule: 'MQ-2 모듈 (전면 우측 호흡대)',
    targetPin: 'AO (5V 별도 권장)',
    cableType: 'Dupont M-F 30cm',
    lengthCm: 30,
    routingPath: '후면 Uno → 우측 절연 림 → 전면 챙 우측 슬롯',
    optionalKey: 'mq2',
  },
  {
    id: 'w-opt-ky',
    group: 'optional',
    colorName: '청록색',
    colorHex: '#0d9488',
    signal: 'KY037_AO (선택 · 소음)',
    arduinoPin: 'A2 (Analog)',
    targetModule: 'KY-037 모듈 (좌측 측면 슬롯)',
    targetPin: 'A0 (LM393)',
    cableType: 'Dupont M-F 20cm',
    lengthCm: 20,
    routingPath: '후면 Uno → 좌측 절연 림 보조 슬롯',
    optionalKey: 'ky037',
  },
  {
    id: 'w-uart-ext',
    group: 'optional',
    colorName: '보라·청록',
    colorHex: '#7c3aed',
    signal: 'UART0 TX/RX (9600-8N1)',
    arduinoPin: 'D1(TX) / D0(RX) / GND',
    targetModule: 'ATmega128 TPK-128V2.4 관제 보드',
    targetPin: 'J15 PE0(RXD0) / PE1(TXD0) / J33 GND',
    cableType: '4핀 Dupont M-F / Molex',
    lengthCm: 30,
    routingPath: 'Uno TX→PE0, Uno RX←PE1 교차 결선 + 공통 GND 필수 연결 (Ch 10)',
  },
];

function resolvePublicAsset(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  if (typeof window !== 'undefined') {
    const inlineMap = (window as unknown as { __STANDALONE_ASSETS__?: Record<string, string> }).__STANDALONE_ASSETS__;
    if (inlineMap && inlineMap[clean]) {
      return inlineMap[clean];
    }
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}

export function WiringAndBomView({
  modularConfig,
  onChangeModularConfig,
  weightMetrics,
  powerMetrics,
}: WiringAndBomViewProps) {
  const [wiringViewMode, setWiringViewMode] = useState<'beginner' | 'simulator' | 'schematic'>('beginner');
  const [schematicSheet, setSchematicSheet] = useState<SchematicSheetId>('uno');
  const [activeGroup, setActiveGroup] = useState<CircuitGroupId>('all');
  const [harnessBoardTab, setHarnessBoardTab] = useState<HarnessBoardTab>('uno');
  const schematicSvgRef = useRef<SVGSVGElement | null>(null);

  const helmetParts = BOM_PARTS.filter((p) => {
    if (p.id === 'atmega128-station') return false;
    if (!p.optionalKey) return true;
    if (p.optionalKey === 'dht11') return modularConfig.includeDht11;
    if (p.optionalKey === 'mq2') return modularConfig.includeMq2;
    if (p.optionalKey === 'ky037') return modularConfig.includeKy037;
    return true;
  });

  const visibleHarness =
    activeGroup === 'all'
      ? WIRE_HARNESS_ROWS
      : WIRE_HARNESS_ROWS.filter((row) => row.group === activeGroup);

  const soundSpeed = calculateSpeedOfSound(modularConfig.ambientTempC);
  const winterErr = computeTemperatureErrorCm(200, -15);

  const opacityFor = (group: Exclude<CircuitGroupId, 'all'>) =>
    activeGroup === 'all' || activeGroup === group ? 1 : 0.2;

  const isOptionalInstalled = (key?: 'dht11' | 'mq2' | 'ky037') => {
    if (key === 'dht11') return modularConfig.includeDht11;
    if (key === 'mq2') return modularConfig.includeMq2;
    if (key === 'ky037') return modularConfig.includeKy037;
    return true;
  };

  const handleExportWiringSvg = useCallback(() => {
    const svgEl = schematicSvgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      schematicSheet === 'uno'
        ? 'smart-helmet-arduino-uno-schematic.svg'
        : 'smart-helmet-atmega128-tpk128-schematic.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [schematicSheet]);

  const referencePhotos = [
    {
      src: resolvePublicAsset('assets/aistudio/image_8737d6c1.png'),
      title: '산업용 안전모 모체 (기준 형상)',
      meta: 'KCs ABE종 · 무천공 절연 클립 적용 대상',
    },
    {
      src: resolvePublicAsset('assets/aistudio/IMG_6101_9dd7dd89.png'),
      title: 'Arduino Uno R3 초보자 키트 (E2-B3)',
      meta: 'Uno R3 CH340 · 부저 · LED · MQ-2 · 저항 · 점퍼',
    },
    {
      src: resolvePublicAsset('assets/aistudio/IMG_7181_d6d2b996.jpeg'),
      title: 'HC-SR04 초음파 + 대형 택트 스위치',
      meta: '상단 낙하물 초음파(1개 · 후방 #2 제거) · 5방향 충격 택트(5개)',
    },
    {
      src: resolvePublicAsset('assets/aistudio/IMG_7182_47a9951c.jpeg'),
      title: 'DHT22 / DHT11 온습도 센서 모듈',
      meta: '내부(A0)·외부(PF1) 체감온도 비교 · 음속 c(T) 보정',
    },
    {
      src: resolvePublicAsset('assets/aistudio/IMG_7179_0b481191.jpeg'),
      title: 'KY-037 소음 감지 모듈 (LM393)',
      meta: '85dBA 건설 현장 소음 감지 확장 슬롯 (A2)',
    },
    {
      src: resolvePublicAsset('assets/aistudio/IMG_7178_adceb581.jpeg'),
      title: 'ATmega128 중앙 관제 보드 (TPK-128V2.4)',
      meta: '16×2 블루 LCD · 4-Digit 7-Seg · 녹색 LED 8개(Y0~Y7) · 14.7456MHz',
    },
  ];

  // Helper to draw a crisp horizontal zigzag resistor symbol
  const renderResistorH = (x: number, y: number, stroke = '#475569') => (
    <path
      d={`M ${x} ${y} l 6 0 l 3 -5 l 5 10 l 5 -10 l 5 10 l 5 -10 l 3 5 l 6 0`}
      fill="none"
      stroke={stroke}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  );

  // Helper to draw an LED diode + emitted light arrows symbol
  const renderLedH = (x: number, y: number, color: string) => (
    <g>
      <polygon
        points={`${x},${y - 6} ${x + 12},${y} ${x},${y + 6}`}
        fill={color}
        fillOpacity="0.22"
        stroke={color}
        strokeWidth="1.5"
      />
      <line x1={x + 12} y1={y - 6} x2={x + 12} y2={y + 6} stroke={color} strokeWidth="1.7" />
      <path d={`M ${x + 3} ${y - 9} l 5 -5 m -3 0 l 3 0 l 0 3`} fill="none" stroke={color} strokeWidth="1.1" />
      <path d={`M ${x + 8} ${y - 8} l 5 -5 m -3 0 l 3 0 l 0 3`} fill="none" stroke={color} strokeWidth="1.1" />
    </g>
  );

  return (
    <div className="h-full overflow-auto bg-slate-50">
      <div className="max-w-[1380px] mx-auto px-6 py-7 space-y-10">
        {/* Section 01: Interactive 2D Wiring Simulator & Dual-Sheet Precision Schematics */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                01. 아두이노 · 센서 · ATmega128 배선 시뮬레이터 및 정밀 회로도
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                헬멧 센서(Uno R3)와 중앙 관제 보드(TPK-128V2.4)의 포트 분리 배선, 선택 센서(DHT22/11 온습도·MQ-2·KY-037) 장착 상태를 실시간으로 확인하세요.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg shadow-xs"
                role="tablist"
                aria-label="배선도 보기 형식 전환"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={wiringViewMode === 'beginner'}
                  onClick={() => setWiringViewMode('beginner')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    wiringViewMode === 'beginner'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  초보자 1:1 쉬운 배선도
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={wiringViewMode === 'simulator'}
                  onClick={() => setWiringViewMode('simulator')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    wiringViewMode === 'simulator'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  쉬운 2D 배선 시뮬레이터
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={wiringViewMode === 'schematic'}
                  onClick={() => setWiringViewMode('schematic')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    wiringViewMode === 'schematic'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  정밀 핀별 회로도 (SVG)
                </button>
              </div>
              {wiringViewMode === 'schematic' && (
                <button
                  type="button"
                  onClick={handleExportWiringSvg}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {schematicSheet === 'uno' ? 'Sheet 01 SVG 저장' : 'Sheet 02 SVG 저장'}
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Optional Sensor Control Toolbar (DHT11 Temp/Humidity + MQ-2 + KY-037) */}
          <div
            className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-4"
            data-testid="optional-sensor-toolbar"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                선택 센서 모듈 구성:
              </span>
              <span className="px-2 py-1 rounded-md bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700">
                ✓ 녹색 LED(D12) · 후방 초음파 #2(D4/D5) 제거됨
              </span>

              <label
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  modularConfig.includeDht11
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={modularConfig.includeDht11}
                  onChange={(e) => onChangeModularConfig({ includeDht11: e.target.checked })}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>내부 온습도 DHT22/11 (A0)</span>
                <span className="text-[10px] font-mono-tabular opacity-80">+4g · 12mW · 10kΩ</span>
              </label>

              <label
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  modularConfig.includeMq2
                    ? 'bg-orange-50 border-orange-400 text-orange-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={modularConfig.includeMq2}
                  onChange={(e) => onChangeModularConfig({ includeMq2: e.target.checked })}
                  className="rounded border-slate-300 text-orange-600 focus:ring-orange-600"
                />
                <span>유해가스 MQ-2 (A1)</span>
                <span className="text-[10px] font-mono-tabular opacity-80">+14g · 800mW</span>
              </label>

              <label
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  modularConfig.includeKy037
                    ? 'bg-teal-50 border-teal-400 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={modularConfig.includeKy037}
                  onChange={(e) => onChangeModularConfig({ includeKy037: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>현장소음 KY-037 (A2)</span>
                <span className="text-[10px] font-mono-tabular opacity-80">+5g · 20mW</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                <Thermometer className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <label htmlFor="wiring-temp-slider" className="font-medium text-slate-700 whitespace-nowrap">
                  외기온도
                </label>
                <input
                  id="wiring-temp-slider"
                  type="range"
                  min={-15}
                  max={45}
                  value={modularConfig.ambientTempC}
                  onChange={(e) => onChangeModularConfig({ ambientTempC: Number(e.target.value) })}
                  className="cad-slider w-20"
                />
                <span className="font-mono-tabular font-semibold text-slate-900 w-24 text-right">
                  {modularConfig.ambientTempC}°C ({soundSpeed}m/s)
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono-tabular text-slate-600">
                <span>
                  모듈 <strong className="text-slate-900">{weightMetrics.addonModuleG}g</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-slate-900">{powerMetrics.totalPowerMw}mW</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className={powerMetrics.exceedsShift8h ? 'text-emerald-700' : 'text-amber-700'}>
                    {powerMetrics.batteryHours}h
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {wiringViewMode === 'beginner' ? (
            <BeginnerWiringGuide modularConfig={modularConfig} />
          ) : wiringViewMode === 'simulator' ? (
            <InteractiveWiringSimulator
              modularConfig={modularConfig}
              onChangeModularConfig={onChangeModularConfig}
            />
          ) : (
            <>
              {/* Sheet Switcher + Subsystem Highlight Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg shadow-xs"
                    role="tablist"
                    aria-label="정밀 회로도 시트 선택"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={schematicSheet === 'uno'}
                      onClick={() => setSchematicSheet('uno')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        schematicSheet === 'uno'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sheet 01 · 헬멧 Arduino Uno R3
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={schematicSheet === 'atmega128'}
                      onClick={() => setSchematicSheet('atmega128')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        schematicSheet === 'atmega128'
                          ? 'bg-[#0f3b78] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sheet 02 · 관제 ATmega128 (TPK-128V2.4)
                    </button>
                  </div>

                  {schematicSheet === 'uno' && (
                    <div className="inline-flex flex-wrap items-center gap-1.5" role="tablist" aria-label="회로 계통 하이라이트">
                      {CIRCUIT_TABS.map((tab) => {
                        const active = activeGroup === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveGroup(tab.id)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-600 font-mono-tabular">
                  <span>음속 c({modularConfig.ambientTempC}°C) = {soundSpeed} m/s</span>
                  <span aria-hidden="true">·</span>
                  <span>혹한기 -15°C 미보정 오차 +{winterErr}cm</span>
                </div>
              </div>

              {/* Dual-Sheet CAD Precision Schematic SVG */}
              <div className="bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto shadow-xs">
                {schematicSheet === 'uno' ? (
                  <svg
                    ref={schematicSvgRef}
                    viewBox="0 0 1420 820"
                    className="w-full min-w-[1060px] h-auto block"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-label="Arduino Uno R3 스마트 안전모 정밀 핀별 회로도 (Sheet 01)"
                  >
                    <defs>
                      <pattern id="schemGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
                      </pattern>
                    </defs>

                    <rect x="0" y="0" width="1420" height="820" fill="#fcfdff" />
                    <rect x="10" y="10" width="1400" height="800" fill="url(#schemGrid)" stroke="#94a3b8" strokeWidth="1.5" />

                    {/* Header Strip */}
                    <rect x="10" y="10" width="1400" height="34" fill="#0f172a" />
                    <text x="26" y="31" fill="#f8fafc" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, Noto Sans KR, sans-serif">
                      SHEET 01 — HELMET NODE: ARDUINO UNO R3 · 5V RAIL · NON-DESTRUCTIVE CLIP SYSTEM
                    </text>
                    <text x="1394" y="31" fill="#94a3b8" fontSize="11" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                      REV 2.5 · 5V DC · {powerMetrics.totalCurrentMa}mA AVG · {powerMetrics.batteryHours}h
                    </text>

                    {/* ==================== SUBSYSTEM 1: POWER MODULE (TOP) ==================== */}
                    <g style={{ opacity: opacityFor('power'), transition: 'opacity 180ms ease' }}>
                      <rect x="350" y="54" width="720" height="86" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.6" />
                      <text x="366" y="74" fill="#92400e" fontSize="12" fontWeight="700">
                        POWER SUPPLY &amp; 5V DISTRIBUTION (후면 배터리 포드 · 연속 {powerMetrics.batteryHours}시간 구동)
                      </text>

                      <rect x="366" y="84" width="136" height="44" rx="4" fill="#ffffff" stroke="#b45309" strokeWidth="1.2" />
                      <text x="434" y="103" fill="#0f172a" fontSize="10.5" fontWeight="700" textAnchor="middle">Li-Ion 18650 / Pouch</text>
                      <text x="434" y="119" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">3.7V · 2500mAh</text>

                      <line x1="502" y1="106" x2="528" y2="106" stroke="#dc2626" strokeWidth="2" />
                      <rect x="528" y="84" width="140" height="44" rx="4" fill="#ffffff" stroke="#b45309" strokeWidth="1.2" />
                      <text x="598" y="103" fill="#0f172a" fontSize="10.5" fontWeight="700" textAnchor="middle">TP4056 충방전 보호</text>
                      <text x="598" y="119" fill="#64748b" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">USB-C 5V · DW01A</text>

                      <line x1="668" y1="106" x2="694" y2="106" stroke="#dc2626" strokeWidth="2" />
                      <rect x="694" y="84" width="144" height="44" rx="4" fill="#ffffff" stroke="#dc2626" strokeWidth="1.4" />
                      <text x="766" y="103" fill="#0f172a" fontSize="10.5" fontWeight="700" textAnchor="middle">MT3608 DC-DC 승압</text>
                      <text x="766" y="119" fill="#b91c1c" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">3.7V → 5.0V (η 85%)</text>

                      <line x1="838" y1="106" x2="864" y2="106" stroke="#dc2626" strokeWidth="2" />
                      <rect x="864" y="84" width="190" height="44" rx="4" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />
                      <text x="959" y="103" fill="#0f172a" fontSize="10.5" fontWeight="700" textAnchor="middle">메인 전원 SW + C1 100µF</text>
                      <text x="959" y="119" fill="#475569" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Ch 3 전원 보조 평활 · 스타 GND</text>

                      <path d="M 910 140 L 910 156 L 484 156 L 484 214 L 528 214" fill="none" stroke="#dc2626" strokeWidth="2.4" />
                      <path d="M 985 140 L 985 166 L 470 166 L 470 240 L 528 240" fill="none" stroke="#1e293b" strokeWidth="2.4" />
                      <circle cx="484" cy="214" r="3.5" fill="#dc2626" />
                      <circle cx="470" cy="240" r="3.5" fill="#1e293b" />
                      <text x="492" y="152" fill="#dc2626" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">+5V MAIN RAIL</text>
                      <text x="918" y="152" fill="#1e293b" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">GND STAR RAIL</text>
                    </g>

                    {/* ==================== CENTER: ARDUINO UNO R3 MCU BOARD ==================== */}
                    <g>
                      <rect x="534" y="184" width="352" height="536" rx="10" fill="#0d4a6f" stroke="#0f172a" strokeWidth="2.4" />
                      <rect x="544" y="194" width="332" height="516" rx="6" fill="none" stroke="#38bdf8" strokeWidth="0.9" strokeOpacity="0.45" />

                      <rect x="562" y="174" width="58" height="28" rx="2" fill="#cbd5e1" stroke="#334155" strokeWidth="1.5" />
                      <text x="591" y="192" fill="#0f172a" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">USB-B</text>
                      <rect x="786" y="174" width="54" height="28" rx="2" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                      <text x="813" y="192" fill="#e2e8f0" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">7~12V</text>

                      <text x="710" y="224" fill="#ffffff" fontSize="15.5" fontWeight="800" textAnchor="middle">
                        Arduino Uno R3
                      </text>
                      <text x="710" y="241" fill="#bae6fd" fontSize="10.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                        ATmega328P · CH340G · 16MHz
                      </text>

                      <rect x="664" y="302" width="92" height="214" rx="4" fill="#111827" stroke="#64748b" strokeWidth="1.5" />
                      <path d="M 702 302 A 8 8 0 0 0 718 302" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
                      <text x="710" y="396" fill="#e2e8f0" fontSize="10.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">ATmega328P</text>
                      <text x="710" y="413" fill="#94a3b8" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono, monospace">DIP-28 · 5V</text>
                      <text x="710" y="430" fill="#38bdf8" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Kalman + c(T)</text>
                      <text x="710" y="446" fill="#a7f3d0" fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">c(T) 음속 보정</text>

                      <rect x="680" y="260" width="60" height="20" rx="10" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
                      <text x="710" y="273" fill="#0f172a" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">16.000MHz</text>

                      <rect x="676" y="536" width="68" height="26" rx="4" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
                      <text x="710" y="553" fill="#cbd5e1" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">CH340G</text>

                      <circle cx="710" cy="672" r="11" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.5" />
                      <text x="710" y="694" fill="#cbd5e1" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">RESET</text>

                      {/* LEFT PIN HEADER */}
                      {[
                        { y: 214, label: '5V', fill: '#ef4444' },
                        { y: 240, label: 'GND', fill: '#475569' },
                        { y: 282, label: 'D2', fill: '#eab308' },
                        { y: 306, label: 'D3', fill: '#3b82f6' },
                        { y: 330, label: 'D4 (미사용)', fill: '#64748b' },
                        { y: 354, label: 'D5 (미사용)', fill: '#64748b' },
                        { y: 396, label: 'D6', fill: '#60a5fa' },
                        { y: 420, label: 'D7', fill: '#60a5fa' },
                        { y: 444, label: 'D8', fill: '#60a5fa' },
                        { y: 468, label: 'D9', fill: '#60a5fa' },
                        { y: 492, label: 'D10', fill: '#60a5fa' },
                        { y: 558, label: 'A0', fill: '#10b981' },
                        { y: 624, label: 'A1', fill: '#f97316' },
                        { y: 678, label: 'A2', fill: '#14b8a6' },
                      ].map((pin) => (
                        <g key={`L-${pin.label}`}>
                          <rect x="528" y={pin.y - 6} width="14" height="12" rx="1.5" fill="#0f172a" stroke="#facc15" strokeWidth="1" />
                          <circle cx="535" cy={pin.y} r="2.6" fill={pin.fill} />
                          <text x="550" y={pin.y + 4} fill={pin.fill === '#64748b' ? '#94a3b8' : '#f8fafc'} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                            {pin.label}
                          </text>
                        </g>
                      ))}

                      {/* RIGHT PIN HEADER */}
                      {[
                        { y: 236, label: 'D13', fill: '#f59e0b' },
                        { y: 382, label: 'D11 (PWM)', fill: '#ef4444' },
                        { y: 484, label: 'D12 (미사용)', fill: '#64748b' },
                        { y: 596, label: 'D1 (TX)', fill: '#a78bfa' },
                        { y: 624, label: 'D0 (RX)', fill: '#0891b2' },
                        { y: 652, label: '5V OUT', fill: '#ef4444' },
                        { y: 680, label: 'GND', fill: '#64748b' },
                      ].map((pin) => (
                        <g key={`R-${pin.label}`}>
                          <rect x="878" y={pin.y - 6} width="14" height="12" rx="1.5" fill="#0f172a" stroke="#facc15" strokeWidth="1" />
                          <circle cx="885" cy={pin.y} r="2.6" fill={pin.fill} />
                          <text x="870" y={pin.y + 4} fill={pin.fill === '#64748b' ? '#94a3b8' : '#f8fafc'} fontSize="10.5" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                            {pin.label}
                          </text>
                        </g>
                      ))}
                    </g>

                    {/* ==================== SUBSYSTEM 2: UPPER ULTRASONIC ONLY (LEFT TOP) ==================== */}
                    <g style={{ opacity: opacityFor('ultrasonic'), transition: 'opacity 180ms ease' }}>
                      <rect x="28" y="184" width="404" height="184" rx="6" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.8" />
                      <text x="42" y="205" fill="#0c4a6e" fontSize="12.5" fontWeight="700">
                        상단 초음파 센서 모듈 ×1 (HC-SR04 #1 · 후방 #2 제거됨)
                      </text>

                      {/* HC-SR04 #1 Crown */}
                      <rect x="42" y="216" width="376" height="80" rx="4" fill="#ffffff" stroke="#0369a1" strokeWidth="1.4" />
                      <circle cx="68" cy="256" r="15" fill="#e2e8f0" stroke="#475569" strokeWidth="1.4" />
                      <circle cx="68" cy="256" r="7.5" fill="#94a3b8" />
                      <circle cx="106" cy="256" r="15" fill="#e2e8f0" stroke="#475569" strokeWidth="1.4" />
                      <circle cx="106" cy="256" r="7.5" fill="#94a3b8" />
                      <text x="132" y="241" fill="#0f172a" fontSize="11.5" fontWeight="700">#1 정수리 상단 (낙하물 Δd/Δt 단독 감지)</text>
                      <text x="132" y="259" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">VCC(+5V) · GND · 중앙 아치 배선</text>
                      <text x="132" y="277" fill="#0369a1" fontSize="10" fontFamily="JetBrains Mono, monospace">TRIG→D2 (황색) | ECHO→D3 (청색)</text>
                      <text x="410" y="246" fill="#ca8a04" fontSize="9.5" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">TRIG</text>
                      <text x="410" y="268" fill="#2563eb" fontSize="9.5" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">ECHO</text>

                      {/* Consolidation confirmation note */}
                      <rect x="42" y="304" width="376" height="52" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" strokeDasharray="4 3" />
                      <text x="54" y="324" fill="#475569" fontSize="10.2" fontWeight="700">
                        ✓ 후방 초음파 센서 #2 (D4/D5) 제거 확인 완료
                      </text>
                      <text x="54" y="342" fill="#64748b" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        D4/D5 미사용 처리 · c(T)={soundSpeed}m/s 음속 보정 단일 채널
                      </text>

                      <path d="M 418 242 L 490 242 L 490 282 L 528 282" fill="none" stroke="#ca8a04" strokeWidth="2.1" />
                      <path d="M 418 264 L 478 264 L 478 306 L 528 306" fill="none" stroke="#2563eb" strokeWidth="2.1" />
                    </g>

                    {/* ==================== SUBSYSTEM 3: 5-WAY TACTILE SWITCHES (LEFT MID) ==================== */}
                    <g style={{ opacity: opacityFor('tact'), transition: 'opacity 180ms ease' }}>
                      <rect x="28" y="378" width="404" height="140" rx="6" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="1.8" />
                      <text x="42" y="398" fill="#1e3a8a" fontSize="12.5" fontWeight="700">
                        5방향 충격·전도 택트 스위치 (SW1~SW5 · INPUT_PULLUP)
                      </text>
                      <text x="42" y="413" fill="#3b82f6" fontSize="9.8" fontFamily="JetBrains Mono, monospace">
                        Ch 3/7 풀업(누르면 1→0) · 0.1µF 하드웨어 디바운스 · 공통 GND
                      </text>

                      {[
                        { label: 'SW1 전면(N)', y: 432, pinY: 396 },
                        { label: 'SW2 후면(S)', y: 450, pinY: 420 },
                        { label: 'SW3 우측(E)', y: 468, pinY: 444 },
                        { label: 'SW4 좌측(W)', y: 486, pinY: 468 },
                        { label: 'SW5 정수리', y: 504, pinY: 492 },
                      ].map((sw, idx) => (
                        <g key={sw.label}>
                          <line x1="152" y1={sw.y} x2="182" y2={sw.y} stroke="#334155" strokeWidth="1.4" />
                          <circle cx="152" cy={sw.y} r="2.2" fill="#334155" />
                          <circle cx="184" cy={sw.y} r="2" fill="#1d4ed8" />
                          <line x1="186" y1={sw.y - 1} x2="208" y2={sw.y - 7} stroke="#1d4ed8" strokeWidth="1.7" />
                          <line x1="197" y1={sw.y - 10} x2="197" y2={sw.y - 4} stroke="#1d4ed8" strokeWidth="1.2" />
                          <circle cx="210" cy={sw.y} r="2" fill="#1d4ed8" />
                          <line x1="212" y1={sw.y} x2="418" y2={sw.y} stroke="#2563eb" strokeWidth="1.7" />
                          <text x="44" y={sw.y + 3.5} fill="#0f172a" fontSize="10.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                            {sw.label}
                          </text>
                          <text x="230" y={sw.y - 3} fill="#64748b" fontSize="8.8" fontFamily="JetBrains Mono, monospace">
                            C{idx + 2} 0.1µF // GND
                          </text>
                          <path
                            d={`M 418 ${sw.y} L ${448 + idx * 11} ${sw.y} L ${448 + idx * 11} ${sw.pinY} L 528 ${sw.pinY}`}
                            fill="none"
                            stroke="#2563eb"
                            strokeWidth="1.8"
                          />
                        </g>
                      ))}
                      <line x1="152" y1="432" x2="152" y2="510" stroke="#334155" strokeWidth="2" />
                      <text x="142" y="511" fill="#334155" fontSize="8.5" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">GND</text>
                    </g>

                    {/* ==================== SUBSYSTEM 4: OPTIONAL EXTENSION SENSORS (LEFT BOTTOM) ==================== */}
                    <g style={{ opacity: opacityFor('optional'), transition: 'opacity 180ms ease' }}>
                      <rect x="28" y="528" width="404" height="192" rx="6" fill="#ecfdf5" stroke="#059669" strokeWidth="1.8" />
                      <text x="42" y="548" fill="#065f46" fontSize="12" fontWeight="700">
                        선택 탈부착 센서 슬롯 (온습도 DHT22/11 · 가스 · 소음)
                      </text>

                      {/* DHT11 with explicit 10k pullup detail */}
                      <rect
                        x="42"
                        y="556"
                        width="376"
                        height="58"
                        rx="4"
                        fill={modularConfig.includeDht11 ? '#ffffff' : '#f1f5f9'}
                        stroke={modularConfig.includeDht11 ? '#059669' : '#94a3b8'}
                        strokeWidth={modularConfig.includeDht11 ? 1.5 : 1.1}
                        strokeDasharray={modularConfig.includeDht11 ? undefined : '4 3'}
                      />
                      <text x="54" y="575" fill="#0f172a" fontSize="11" fontWeight="700">DHT22/11 내부 온습도 (선택 · +4g)</text>
                      <text x="54" y="591" fill="#047857" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        DATA(Pin2) + R_PU 10kΩ(+5V) → A0 | VCC/GND
                      </text>
                      <text x="54" y="605" fill="#475569" fontSize="8.8" fontFamily="JetBrains Mono, monospace">
                        HI_in ≥ HI_out+3°C 열축적 경보 &amp; c(T)={soundSpeed}m/s
                      </text>
                      <text x="408" y="575" fill={modularConfig.includeDht11 ? '#059669' : '#64748b'} fontSize="9.5" fontWeight="700" textAnchor="end">
                        {modularConfig.includeDht11 ? '장착됨' : '미장착'}
                      </text>
                      <path
                        d="M 418 585 L 494 585 L 494 558 L 528 558"
                        fill="none"
                        stroke="#059669"
                        strokeWidth="2.1"
                        strokeDasharray={modularConfig.includeDht11 ? undefined : '4 3'}
                      />

                      {/* MQ-2 */}
                      <rect
                        x="42"
                        y="622"
                        width="376"
                        height="40"
                        rx="4"
                        fill={modularConfig.includeMq2 ? '#ffffff' : '#f1f5f9'}
                        stroke={modularConfig.includeMq2 ? '#ea580c' : '#94a3b8'}
                        strokeWidth="1.3"
                        strokeDasharray={modularConfig.includeMq2 ? undefined : '4 3'}
                      />
                      <text x="54" y="640" fill="#0f172a" fontSize="10.8" fontWeight="700">MQ-2 유해가스 (선택)</text>
                      <text x="54" y="654" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">AO → A1 (히터 800mW · ≥300ppm 경보)</text>
                      <text x="408" y="645" fill={modularConfig.includeMq2 ? '#ea580c' : '#64748b'} fontSize="9.5" fontWeight="700" textAnchor="end">
                        {modularConfig.includeMq2 ? '장착됨' : '미장착'}
                      </text>
                      <path
                        d="M 418 642 L 502 642 L 502 624 L 528 624"
                        fill="none"
                        stroke="#ea580c"
                        strokeWidth="2"
                        strokeDasharray={modularConfig.includeMq2 ? undefined : '4 3'}
                      />

                      {/* KY-037 */}
                      <rect
                        x="42"
                        y="668"
                        width="376"
                        height="40"
                        rx="4"
                        fill={modularConfig.includeKy037 ? '#ffffff' : '#f1f5f9'}
                        stroke={modularConfig.includeKy037 ? '#0d9488' : '#94a3b8'}
                        strokeWidth="1.3"
                        strokeDasharray={modularConfig.includeKy037 ? undefined : '4 3'}
                      />
                      <text x="54" y="686" fill="#0f172a" fontSize="10.8" fontWeight="700">KY-037 소음감지 (선택)</text>
                      <text x="54" y="700" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">LM393 AO → A2 (85dBA 초과 감지)</text>
                      <text x="408" y="691" fill={modularConfig.includeKy037 ? '#0d9488' : '#64748b'} fontSize="9.5" fontWeight="700" textAnchor="end">
                        {modularConfig.includeKy037 ? '장착됨' : '미장착'}
                      </text>
                      <path
                        d="M 418 688 L 512 688 L 512 678 L 528 678"
                        fill="none"
                        stroke="#0d9488"
                        strokeWidth="2"
                        strokeDasharray={modularConfig.includeKy037 ? undefined : '4 3'}
                      />
                    </g>

                    {/* ==================== SUBSYSTEM 5: ACTIVE BUZZER NPN DRIVER (RIGHT TOP) ==================== */}
                    <g style={{ opacity: opacityFor('actuators'), transition: 'opacity 180ms ease' }}>
                      <rect x="988" y="184" width="404" height="156" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.8" />
                      <text x="1002" y="206" fill="#92400e" fontSize="12.5" fontWeight="700">
                        능동 피에조 부저 NPN 증폭 구동부 (D13 · 85dB)
                      </text>
                      <text x="1002" y="222" fill="#b45309" fontSize="9.8" fontFamily="JetBrains Mono, monospace">
                        Ch 3 트랜지스터 스위치 · 1N4148 역기전력 보호
                      </text>

                      <line x1="892" y1="236" x2="1008" y2="236" stroke="#d97706" strokeWidth="2.2" />
                      <path d="M 1008 236 L 1008 278 L 1024 278" fill="none" stroke="#d97706" strokeWidth="2" />
                      {renderResistorH(1024, 278, '#b45309')}
                      <text x="1044" y="265" fill="#92400e" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">R_B 1kΩ</text>

                      <line x1="1062" y1="278" x2="1100" y2="278" stroke="#0f172a" strokeWidth="1.8" />
                      <circle cx="1110" cy="278" r="16" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
                      <line x1="1102" y1="268" x2="1102" y2="288" stroke="#0f172a" strokeWidth="2.4" />
                      <line x1="1102" y1="273" x2="1118" y2="263" stroke="#0f172a" strokeWidth="1.7" />
                      <line x1="1102" y1="283" x2="1118" y2="293" stroke="#0f172a" strokeWidth="1.7" />
                      <polygon points="1118,293 1110,292 1114,286" fill="#0f172a" />
                      <text x="1110" y="308" fill="#0f172a" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">Q1 2N2222</text>

                      <line x1="1118" y1="293" x2="1118" y2="322" stroke="#1e293b" strokeWidth="1.8" />
                      <line x1="1106" y1="322" x2="1130" y2="322" stroke="#1e293b" strokeWidth="2" />
                      <line x1="1110" y1="327" x2="1126" y2="327" stroke="#1e293b" strokeWidth="1.6" />
                      <line x1="1114" y1="332" x2="1122" y2="332" stroke="#1e293b" strokeWidth="1.3" />

                      <path d="M 1118 263 L 1118 250 L 1192 250" fill="none" stroke="#0f172a" strokeWidth="1.8" />
                      <rect x="1192" y="234" width="84" height="36" rx="18" fill="#1e293b" stroke="#0f172a" strokeWidth="1.6" />
                      <text x="1234" y="256" fill="#fde047" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">BZ1 5V</text>
                      <text x="1234" y="284" fill="#475569" fontSize="9.5" textAnchor="middle">정수리 능동 부저</text>

                      <line x1="1276" y1="250" x2="1332" y2="250" stroke="#dc2626" strokeWidth="2" />
                      <text x="1338" y="254" fill="#dc2626" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">+5V</text>

                      <path d="M 1170 250 L 1170 308 L 1300 308 L 1300 250" fill="none" stroke="#64748b" strokeWidth="1.4" />
                      <circle cx="1170" cy="250" r="2.5" fill="#0f172a" />
                      <circle cx="1300" cy="250" r="2.5" fill="#dc2626" />
                      <polygon points="1226,302 1240,308 1226,314" fill="#ffffff" stroke="#475569" strokeWidth="1.4" />
                      <line x1="1240" y1="302" x2="1240" y2="314" stroke="#475569" strokeWidth="1.8" />
                      <text x="1235" y="326" fill="#475569" fontSize="9.2" textAnchor="middle" fontFamily="JetBrains Mono, monospace">D1 1N4148 (역기전력 보호)</text>
                    </g>

                    {/* ==================== SUBSYSTEM 6: SINGLE FRONT RED LED MODULE (RIGHT MID) ==================== */}
                    <g style={{ opacity: opacityFor('actuators'), transition: 'opacity 180ms ease' }}>
                      <rect x="988" y="352" width="404" height="194" rx="6" fill="#fef2f2" stroke="#dc2626" strokeWidth="1.8" />
                      <text x="1002" y="373" fill="#991b1b" fontSize="12" fontWeight="700">
                        전면 단일 적색 경고 LED 모듈 (D11 · 녹색 LED 제거됨)
                      </text>
                      <text x="1002" y="389" fill="#b91c1c" fontSize="9.3" fontFamily="JetBrains Mono, monospace">
                        Ch 3 직렬저항: R=(Vcc−Vf)/I = (5−2.0)/13.6mA ≈ 220Ω
                      </text>

                      <line x1="892" y1="382" x2="1010" y2="382" stroke="#dc2626" strokeWidth="2.2" />
                      <path d="M 1010 382 L 1010 434 L 1028 434" fill="none" stroke="#dc2626" strokeWidth="2" />
                      <circle cx="1010" cy="434" r="2.4" fill="#dc2626" />
                      {renderResistorH(1028, 434, '#b91c1c')}
                      <text x="1047" y="422" fill="#b91c1c" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">220Ω</text>
                      <line x1="1066" y1="434" x2="1094" y2="434" stroke="#dc2626" strokeWidth="1.6" />
                      {renderLedH(1094, 434, '#dc2626')}
                      <line x1="1106" y1="434" x2="1142" y2="434" stroke="#334155" strokeWidth="1.6" />
                      <circle cx="1142" cy="434" r="2.4" fill="#1e293b" />
                      <text x="1160" y="438" fill="#0f172a" fontSize="10.5" fontWeight="700">
                        RED #1 · 전면 이마 (13.6mA)
                      </text>

                      <rect x="1006" y="466" width="370" height="46" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.1" strokeDasharray="4 3" />
                      <text x="1020" y="486" fill="#475569" fontSize="10.2" fontWeight="700">
                        ✓ 전면 녹색 상태 LED (D12 · 150Ω) 제거 완료
                      </text>
                      <text x="1020" y="502" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        정상 시 소등 · 위험/충격 2.5Hz · 열축적 1.0Hz 적색 점멸
                      </text>

                      <line x1="1142" y1="434" x2="1142" y2="528" stroke="#1e293b" strokeWidth="2" />
                      <text x="1142" y="540" fill="#1e293b" fontSize="8.8" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">COMMON GND</text>
                    </g>

                    {/* ==================== SUBSYSTEM 7: 4-PIN UART0 BRIDGE (RIGHT BOTTOM) ==================== */}
                    <g style={{ opacity: opacityFor('optional'), transition: 'opacity 180ms ease' }}>
                      <rect x="988" y="558" width="404" height="162" rx="6" fill="#f5f3ff" stroke="#7c3aed" strokeWidth="1.7" />
                      <text x="1002" y="579" fill="#5b21b6" fontSize="12" fontWeight="700">
                        J_UART0 → ATmega128 (TPK-128V2.4) 직렬 연결
                      </text>
                      <text x="1002" y="595" fill="#6d28d9" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        Ch 10: TX↔RX 교차 결선 · 9600-8N1 (UBRR0=95, 오차 0.0%)
                      </text>

                      {[
                        { srcY: 596, dstY: 620, bendX: 960, pinNo: 'PIN 1', sig: 'D1(TX) → J15 PE0 (RXD0)', color: '#7c3aed' },
                        { srcY: 624, dstY: 644, bendX: 946, pinNo: 'PIN 2', sig: 'D0(RX) ← J15 PE1 (TXD0)', color: '#0891b2' },
                        { srcY: 652, dstY: 668, bendX: 932, pinNo: 'PIN 3', sig: '+5V (별도전원 시 생략)', color: '#dc2626' },
                        { srcY: 680, dstY: 694, bendX: 918, pinNo: 'PIN 4', sig: 'GND ↔ J33 GND (공통 필수)', color: '#1e293b' },
                      ].map((u) => (
                        <g key={u.pinNo}>
                          <path
                            d={`M 892 ${u.srcY} L ${u.bendX} ${u.srcY} L ${u.bendX} ${u.dstY} L 1006 ${u.dstY}`}
                            fill="none"
                            stroke={u.color}
                            strokeWidth="1.9"
                          />
                          <rect x="1006" y={u.dstY - 8} width="46" height="16" rx="2" fill="#ffffff" stroke={u.color} strokeWidth="1.2" />
                          <text x="1029" y={u.dstY + 3.2} fill="#0f172a" fontSize="8.8" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                            {u.pinNo}
                          </text>
                          <text x="1064" y={u.dstY + 3.5} fill="#334155" fontSize="10" fontFamily="JetBrains Mono, monospace">
                            {u.sig}
                          </text>
                        </g>
                      ))}
                    </g>

                    {/* ==================== BOTTOM LEGEND & DESIGN NOTES BAR ==================== */}
                    <g>
                      <rect x="28" y="734" width="1364" height="64" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
                      <text x="44" y="756" fill="#0f172a" fontSize="11.5" fontWeight="700">
                        5색 점퍼 하네스 배선 규격 (Wire Color Code) · Sheet 02에서 ATmega128 보드 내부 배선 확인 가능
                      </text>
                      {[
                        { x: 44, color: '#dc2626', label: '적색: +5V / 적색 LED' },
                        { x: 215, color: '#1e293b', label: '흑색: 공통 GND' },
                        { x: 350, color: '#ca8a04', label: '황색: 초음파 TRIG / 부저' },
                        { x: 545, color: '#2563eb', label: '청색: ECHO / 5방향 택트' },
                        { x: 745, color: '#16a34a', label: '녹색: 내부 DHT22/11(A0)' },
                      ].map((leg) => (
                        <g key={leg.label}>
                          <line x1={leg.x} y1="778" x2={leg.x + 20} y2="778" stroke={leg.color} strokeWidth="3.2" strokeLinecap="round" />
                          <text x={leg.x + 27} y="782" fill="#334155" fontSize="10.2" fontFamily="Plus Jakarta Sans, Noto Sans KR, sans-serif">
                            {leg.label}
                          </text>
                        </g>
                      ))}
                      <text x="1376" y="756" fill="#0f172a" fontSize="11" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                        ADD-ON {weightMetrics.addonModuleG}g / TOTAL {weightMetrics.totalG}g
                      </text>
                      <text x="1376" y="780" fill="#475569" fontSize="10.2" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                        {powerMetrics.totalPowerMw}mW ({powerMetrics.totalCurrentMa}mA @ 5V) · KCs 무천공 준수
                      </text>
                    </g>
                  </svg>
                ) : (
                  <svg
                    ref={schematicSvgRef}
                    viewBox="0 0 1420 820"
                    className="w-full min-w-[1060px] h-auto block"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-label="ATmega128 TPK-128V2.4 중앙 관제 보드 정밀 회로도 (Sheet 02)"
                  >
                    <defs>
                      <pattern id="schemGrid2" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
                      </pattern>
                    </defs>

                    <rect x="0" y="0" width="1420" height="820" fill="#fcfdff" />
                    <rect x="10" y="10" width="1400" height="800" fill="url(#schemGrid2)" stroke="#94a3b8" strokeWidth="1.5" />

                    {/* Header Strip */}
                    <rect x="10" y="10" width="1400" height="34" fill="#0f3b78" />
                    <text x="26" y="31" fill="#f8fafc" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, Noto Sans KR, sans-serif">
                      SHEET 02 — CENTRAL STATION: ATMEGA128 (TPK-128V2.4 · PORT-CONFLICT FREE · CH 2~13 COURSE STANDARD)
                    </text>
                    <text x="1394" y="31" fill="#bae6fd" fontSize="11" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                      F_CPU 14.7456MHz · UBRR0=95 (0.0%) · FUSES FF/89/FF
                    </text>

                    {/* Top 4 Core Hardware Blocks (Ch 3 & Ch 4) */}
                    <g>
                      <rect x="28" y="54" width="326" height="86" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.5" />
                      <text x="42" y="75" fill="#92400e" fontSize="11.5" fontWeight="700">1. 전원부 LM7805 (Ch 3)</text>
                      <text x="42" y="94" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">J1/J2 12V IN → U2 LM7805 → +5V</text>
                      <text x="42" y="111" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">C1·C3 0.1µF + C2·C4 100µF 안정화</text>
                      <text x="42" y="127" fill="#b45309" fontSize="9" fontFamily="JetBrains Mono, monospace">SW1 EXT_PWR · SW10 EXT/ISP · J33 GND</text>

                      <rect x="368" y="54" width="336" height="86" rx="6" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.5" />
                      <text x="382" y="75" fill="#0c4a6e" fontSize="11.5" fontWeight="700">2. 발진 회로 X1 (Ch 3 · Ch 8 · Ch 10)</text>
                      <text x="382" y="94" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">X1 14.7456MHz + C16/C17 20pF → XTAL1/2</text>
                      <text x="382" y="111" fill="#0369a1" fontSize="9.5" fontFamily="JetBrains Mono, monospace">14,745,600 = 2¹⁶×225 (1s=OCR0 224×64)</text>
                      <text x="382" y="127" fill="#475569" fontSize="9" fontFamily="JetBrains Mono, monospace">USART 표준 보레이트 오차 0.0% 근거</text>

                      <rect x="718" y="54" width="326" height="86" rx="6" fill="#f8fafc" stroke="#475569" strokeWidth="1.5" />
                      <text x="732" y="75" fill="#0f172a" fontSize="11.5" fontWeight="700">3. 리셋 · PEN · AVcc 필터 (Ch 3)</text>
                      <text x="732" y="94" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">SW11 + R7 1kΩ + C18 0.1µF + D2 → RESET</text>
                      <text x="732" y="111" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">PEN(Pin1) ← R5 10kΩ 풀업</text>
                      <text x="732" y="127" fill="#475569" fontSize="9" fontFamily="JetBrains Mono, monospace">AVCC/AREF ← L1/C15 LC 잡음 필터</text>

                      <rect x="1058" y="54" width="334" height="86" rx="6" fill="#f5f3ff" stroke="#7c3aed" strokeWidth="1.5" />
                      <text x="1072" y="75" fill="#5b21b6" fontSize="11.5" fontWeight="700">4. ISP 6핀 &amp; 퓨즈 설정 (Ch 4)</text>
                      <text x="1072" y="94" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">AVRISP mkII: PE0(PDI)/PE1(PDO)/PB1(SCK)</text>
                      <text x="1072" y="111" fill="#6d28d9" fontSize="9.5" fontFamily="JetBrains Mono, monospace">EXT 0xFF(M103C=1 해제) · HIGH 0x89 · LOW 0xFF</text>
                      <text x="1072" y="127" fill="#475569" fontSize="9" fontFamily="JetBrains Mono, monospace">Linker: -Wl,-u,vfprintf -lprintf_flt</text>
                    </g>

                    {/* Center MCU Block: U1 ATmega128-64TQFP */}
                    <g>
                      <rect x="520" y="170" width="380" height="548" rx="10" fill="#0f3b78" stroke="#0f172a" strokeWidth="2.4" />
                      <rect x="530" y="180" width="360" height="528" rx="6" fill="none" stroke="#60a5fa" strokeWidth="1" strokeOpacity="0.45" />
                      <text x="710" y="198" fill="#ffffff" fontSize="14.5" fontWeight="800" textAnchor="middle">
                        U1 · ATmega128-64TQFP
                      </text>
                      <text x="710" y="214" fill="#bae6fd" fontSize="9.2" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                        TPK-128V2.4 · 14.7456MHz
                      </text>
                      <text x="710" y="229" fill="#93c5fd" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                        128K Flash · 4K SRAM · 4K EEPROM
                      </text>

                      {/* Inner Core Diagram */}
                      <rect x="646" y="264" width="128" height="390" rx="6" fill="#08244d" stroke="#38bdf8" strokeWidth="1.2" />
                      <text x="710" y="300" fill="#f8fafc" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">AVR 8-bit RISC</text>
                      <text x="710" y="322" fill="#93c5fd" fontSize="9.2" textAnchor="middle" fontFamily="JetBrains Mono, monospace">SREG (sei / cli)</text>
                      <line x1="660" y1="336" x2="760" y2="336" stroke="#1e40af" strokeWidth="1" />
                      <text x="710" y="360" fill="#fde047" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">T/C0 CTC (1.000s)</text>
                      <text x="710" y="376" fill="#cbd5e1" fontSize="8.8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">OCR0=224 × 64회</text>
                      <text x="710" y="404" fill="#fde047" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">T/C2 FND 스캔</text>
                      <text x="710" y="420" fill="#cbd5e1" fontSize="8.8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">4자리 멀티플렉싱</text>
                      <line x1="660" y1="436" x2="760" y2="436" stroke="#1e40af" strokeWidth="1" />
                      <text x="710" y="462" fill="#c4b5fd" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">USART0_RX_vect</text>
                      <text x="710" y="478" fill="#cbd5e1" fontSize="8.8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">9600-8N1 링버퍼</text>
                      <line x1="660" y1="494" x2="760" y2="494" stroke="#1e40af" strokeWidth="1" />
                      <text x="710" y="520" fill="#a7f3d0" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">4KB 내장 EEPROM</text>
                      <text x="710" y="536" fill="#cbd5e1" fontSize="8.8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">0x000~0xFFF 로그</text>
                      <line x1="660" y1="548" x2="760" y2="548" stroke="#1e40af" strokeWidth="1" />
                      <text x="710" y="570" fill="#fca5a5" fontSize="9.2" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">16×16 체감온도 표</text>
                      <text x="710" y="586" fill="#cbd5e1" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">512B PROGMEM · Timer3</text>
                      <text x="710" y="610" fill="#cbd5e1" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">HI_in ≥ HI_out + 3.0°C</text>

                      {/* LEFT MCU PINS */}
                      {[
                        { y: 214, label: 'PE0 (RXD0)', fill: '#7c3aed' },
                        { y: 244, label: 'PE1 (TXD0)', fill: '#0891b2' },
                        { y: 310, label: 'PE4 (INT4)', fill: '#d97706' },
                        { y: 336, label: 'PE5 (INT5)', fill: '#d97706' },
                        { y: 362, label: 'PE6 (INT6)', fill: '#d97706' },
                        { y: 388, label: 'PE7 (INT7)', fill: '#d97706' },
                        { y: 456, label: 'PF0 (ADC0)', fill: '#10b981' },
                        { y: 486, label: 'PF1 (외부 DHT)', fill: '#0284c7' },
                        { y: 516, label: 'PF2 (적색 LED)', fill: '#ef4444' },
                        { y: 544, label: 'PF4~7 (JTAG)', fill: '#64748b' },
                        { y: 642, label: 'EEPROM BUS', fill: '#059669' },
                      ].map((pin) => (
                        <g key={`M2L-${pin.label}`}>
                          <rect x="514" y={pin.y - 7} width="16" height="14" rx="2" fill="#0f172a" stroke="#facc15" strokeWidth="1" />
                          <circle cx="522" cy={pin.y} r="2.8" fill={pin.fill} />
                          <text x="536" y={pin.y + 4} fill="#f8fafc" fontSize="10.2" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                            {pin.label}
                          </text>
                        </g>
                      ))}

                      {/* RIGHT MCU PINS */}
                      {[
                        { y: 216, label: 'PA0~7 (J18)', fill: '#2563eb' },
                        { y: 252, label: 'PC0~2 (J19)', fill: '#2563eb' },
                        { y: 356, label: 'PD0~7 (J20)', fill: '#22c55e' },
                        { y: 488, label: 'PB0~7 (J16)', fill: '#ef4444' },
                        { y: 524, label: 'PG0~3 (J17)', fill: '#f97316' },
                        { y: 646, label: 'PE3 (OC3A)', fill: '#eab308' },
                      ].map((pin) => (
                        <g key={`M2R-${pin.label}`}>
                          <rect x="890" y={pin.y - 7} width="16" height="14" rx="2" fill="#0f172a" stroke="#facc15" strokeWidth="1" />
                          <circle cx="898" cy={pin.y} r="2.8" fill={pin.fill} />
                          <text x="884" y={pin.y + 4} fill="#f8fafc" fontSize="10.2" fontWeight="700" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                            {pin.label}
                          </text>
                        </g>
                      ))}
                    </g>

                    {/* LEFT PERIPHERALS (Zero Overlap: L1 168..264, L2 276..404, L3 416..556, L4 568..716) */}
                    {/* L1: UART0 TTL Bridge */}
                    <g>
                      <rect x="28" y="168" width="410" height="96" rx="6" fill="#f5f3ff" stroke="#7c3aed" strokeWidth="1.7" />
                      <text x="42" y="188" fill="#5b21b6" fontSize="11.8" fontWeight="700">
                        J15 UART0 ↔ Arduino Uno R3 직결 (Ch 10)
                      </text>
                      <text x="42" y="206" fill="#334155" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                        Uno D1(TX) ──→ PE0(RXD0) [9600bps TTL 교차]
                      </text>
                      <text x="42" y="224" fill="#334155" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                        Uno D0(RX) ←── PE1(TXD0) | J33 GND ↔ Uno GND
                      </text>
                      <text x="42" y="242" fill="#6d28d9" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        UBRR0L=95 (0.0%) · 1~3m 연장선(꼬임+330Ω) · ISP분리
                      </text>
                      <line x1="438" y1="214" x2="514" y2="214" stroke="#7c3aed" strokeWidth="2.2" />
                      <line x1="438" y1="244" x2="514" y2="244" stroke="#0891b2" strokeWidth="2.2" />
                    </g>

                    {/* L2: Tactile Switches X4~X7 */}
                    <g>
                      <rect x="28" y="276" width="410" height="128" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.7" />
                      <text x="42" y="295" fill="#92400e" fontSize="11.8" fontWeight="700">
                        J4 관제 택트 스위치 X4~X7 (Ch 7 · 외부 인터럽트)
                      </text>
                      <text x="42" y="311" fill="#b45309" fontSize="9.1" fontFamily="JetBrains Mono, monospace">
                        AR1 1kΩ 풀업 · EICRB=0xAA(하강 에지) · EIMSK=0xF0
                      </text>
                      {[
                        { y: 329, targetY: 310, label: 'X4 (PE4/INT4) : FND 표시 모드 전환 (코드/HI/차이)' },
                        { y: 348, targetY: 336, label: 'X5 (PE5/INT5) : 감시 대상 작업자 선택 (W1~W8)' },
                        { y: 367, targetY: 362, label: 'X6 (PE6/INT6) : 관제사 경보 확인 · 부저 음소거' },
                        { y: 386, targetY: 388, label: 'X7 (PE7/INT7) : 내장 EEPROM 최근 사고 로그 조회' },
                      ].map((sw) => (
                        <g key={sw.label}>
                          <text x="42" y={sw.y + 3} fill="#0f172a" fontSize="9.3" fontFamily="JetBrains Mono, monospace">
                            {sw.label}
                          </text>
                          <path
                            d={`M 438 ${sw.y} L 476 ${sw.y} L 476 ${sw.targetY} L 514 ${sw.targetY}`}
                            fill="none"
                            stroke="#d97706"
                            strokeWidth="1.7"
                          />
                        </g>
                      ))}
                    </g>

                    {/* L3: J14 External DHT22/11 (PF1) + Red LED (PF2) + ADC0 (PF0) */}
                    <g>
                      <rect x="28" y="416" width="410" height="140" rx="6" fill="#ecfdf5" stroke="#0284c7" strokeWidth="1.7" />
                      <text x="42" y="436" fill="#0c4a6e" fontSize="11.8" fontWeight="700">
                        J14 외부 기준 DHT22/11 (PF1) · 적색LED (PF2) · V0 (PF0)
                      </text>
                      <text x="42" y="459" fill="#047857" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        PF0 (J5 VR1 ADC0) : clkADC=115.2kHz (ADPS=111)
                      </text>
                      <text x="42" y="489" fill="#0369a1" fontSize="9.6" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                        PF1 ← 외부 DHT DATA + 10kΩ(+5V) · Timer3 HI_out 측정
                      </text>
                      <text x="42" y="519" fill="#b91c1c" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        PF2 → 330Ω → 외부 적색 경보 LED (선택 확장)
                      </text>
                      <text x="42" y="544" fill="#64748b" fontSize="8.8" fontFamily="JetBrains Mono, monospace">
                        PF4~PF7 (JTAG 디버깅 전용 보존 · I/O 미사용)
                      </text>
                      <line x1="438" y1="456" x2="514" y2="456" stroke="#10b981" strokeWidth="2" />
                      <line x1="438" y1="486" x2="514" y2="486" stroke="#0284c7" strokeWidth="2.4" />
                      <line x1="438" y1="516" x2="514" y2="516" stroke="#ef4444" strokeWidth="2" />
                      <line x1="438" y1="544" x2="514" y2="544" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 3" />
                    </g>

                    {/* L4: Internal 4KB EEPROM & Comparator (Ch 13) */}
                    <g>
                      <rect x="28" y="568" width="410" height="148" rx="6" fill="#f0fdf4" stroke="#15803d" strokeWidth="1.6" />
                      <text x="42" y="589" fill="#14532d" fontSize="11.8" fontWeight="700">
                        칩 내장 4KB EEPROM &amp; 16×16 체감온도 비교 (Ch 13)
                      </text>
                      <text x="42" y="609" fill="#0f172a" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                        주소공간: 0x000~0xFFF (EEAR / EEDR / EECR 직접 제어)
                      </text>
                      <text x="42" y="628" fill="#15803d" fontSize="9.3" fontFamily="JetBrains Mono, monospace">
                        안전 쓰기: EEWE 대기→cli()→EEMWE=1→4클럭내 EEWE=1→sei()
                      </text>
                      <text x="42" y="648" fill="#475569" fontSize="9.1" fontFamily="JetBrains Mono, monospace">
                        쓰기 수명 10만 회 보호: 위험 상태 전이 시 1회만 기록
                      </text>
                      <text x="42" y="670" fill="#0369a1" fontSize="9.1" fontFamily="JetBrains Mono, monospace">
                        [체감온도] heatIndexTable[16][16] PROGMEM (512 Byte)
                      </text>
                      <text x="42" y="692" fill="#64748b" fontSize="8.8" fontFamily="JetBrains Mono, monospace">
                        [Ch 11·12] 장기 대용량 로깅 시 PD0/PD1 AT24C02 TWI 확장 가능
                      </text>
                      <line x1="438" y1="642" x2="514" y2="642" stroke="#059669" strokeWidth="2.1" strokeDasharray="5 3" />
                    </g>

                    {/* RIGHT PERIPHERALS */}
                    {/* R1: 16x2 CLCD */}
                    <g>
                      <rect x="982" y="170" width="410" height="128" rx="6" fill="#eff6ff" stroke="#2563eb" strokeWidth="1.8" />
                      <text x="996" y="191" fill="#1e3a8a" fontSize="12" fontWeight="700">
                        J21 16×2 블루 캐릭터 LCD (1602A · Ch 6)
                      </text>
                      <text x="996" y="212" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J28 (DB0~DB7) ← J18 PORTA (PA0~PA7 · 8비트 모드)
                      </text>
                      <text x="996" y="232" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J27 (RS/RW/E) ← J19 PORTC (PC0~PC2 · PC3~7 미사용)
                      </text>
                      <text x="996" y="252" fill="#1d4ed8" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        tpk_lcd8.h 표준 · DDRAM 1행 0x80 / 2행 0xC0 (ASCII 16자)
                      </text>
                      <text x="996" y="272" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        VR5 (10kΩ 가변저항)으로 백라이트/글자 명암 대비 조절
                      </text>
                      <line x1="906" y1="216" x2="982" y2="216" stroke="#2563eb" strokeWidth="2.4" />
                      <line x1="906" y1="252" x2="982" y2="252" stroke="#2563eb" strokeWidth="2.2" />
                    </g>

                    {/* R2: 8x Green Worker LEDs */}
                    <g>
                      <rect x="982" y="312" width="410" height="112" rx="6" fill="#f0fdf4" stroke="#16a34a" strokeWidth="1.8" />
                      <text x="996" y="333" fill="#14532d" fontSize="12" fontWeight="700">
                        J29 작업자 녹색 LED ×8 (D6~D13 / Y0~Y7 · Ch 5)
                      </text>
                      <text x="996" y="354" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J29 (Y0~Y7 캐소드) ← J20 PORTD (PD0~PD7)
                      </text>
                      <text x="996" y="374" fill="#15803d" fontSize="9.6" fontFamily="JetBrains Mono, monospace">
                        애노드 ← AR2 330Ω → +5V | Active Low (0=점등, 1=소등)
                      </text>
                      <text x="996" y="394" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        예: W1~W8 모두 정상 → PORTD=0x00 | W8 미착용 → 0x80
                      </text>
                      <text x="996" y="411" fill="#047857" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        ★ Ch 2 PORTA LCD 충돌을 피하기 위해 PORTD로 분리 배정
                      </text>
                      <line x1="906" y1="356" x2="982" y2="356" stroke="#16a34a" strokeWidth="2.4" />
                    </g>

                    {/* R3: 4-Digit CA 7-Segment FND */}
                    <g>
                      <rect x="982" y="438" width="410" height="148" rx="6" fill="#fef2f2" stroke="#dc2626" strokeWidth="1.8" />
                      <text x="996" y="459" fill="#991b1b" fontSize="12" fontWeight="700">
                        U6 4자리 CA 7-Segment FND (Ch 5 · Ch 8)
                      </text>
                      <text x="996" y="481" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J31 (세그먼트 a~g,dp) ← J16 PORTB (PB0~PB7)
                      </text>
                      <text x="996" y="501" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J30 (자리 Q0~Q3 PNP TR) ← J17 PORTG (PG0~PG3)
                      </text>
                      <text x="996" y="523" fill="#b91c1c" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        CA형 Active Low (SEG[0]=0xC0) · T/C2 2ms 다이나믹 구동
                      </text>
                      <text x="996" y="544" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        표시 모드(X4 전환): 작업자.코드(03.F1) / 거리 / 온도 / 골든타임
                      </text>
                      <text x="996" y="564" fill="#991b1b" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        ★ PORTA(LCD)·PF4~7(JTAG) 미사용으로 글자 깨짐·디버거 충돌 제로
                      </text>
                      <line x1="906" y1="488" x2="982" y2="488" stroke="#dc2626" strokeWidth="2.4" />
                      <line x1="906" y1="524" x2="982" y2="524" stroke="#f97316" strokeWidth="2.2" />
                    </g>

                    {/* R4: Onboard Piezo Buzzer */}
                    <g>
                      <rect x="982" y="600" width="410" height="118" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.7" />
                      <text x="996" y="621" fill="#92400e" fontSize="12" fontWeight="700">
                        J32 온보드 피에조 부저 (TR5 DTC113 구동 · Ch 3/8)
                      </text>
                      <text x="996" y="643" fill="#0f172a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        J32 (BUZZER) ← J15 PE3 (OC3A · 16비트 타이머3 PWM)
                      </text>
                      <text x="996" y="664" fill="#b45309" fontSize="9.4" fontFamily="JetBrains Mono, monospace">
                        D5 1N4148 플라이백 다이오드 + TR5 디지털 트랜지스터 내장
                      </text>
                      <text x="996" y="685" fill="#475569" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                        CRITICAL(낙하/충격): 고속 비프 | WARNING(체감온도 ΔHI≥3°C/가스): 간헐 비프
                      </text>
                      <text x="996" y="703" fill="#475569" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        X6 인터럽트 버튼으로 관제사 경보 인지 및 부저 음소거 가능
                      </text>
                      <line x1="906" y1="646" x2="982" y2="646" stroke="#eab308" strokeWidth="2.4" />
                    </g>

                    {/* Bottom Legend Bar */}
                    <g>
                      <rect x="28" y="734" width="1364" height="64" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
                      <text x="44" y="756" fill="#0f172a" fontSize="11.5" fontWeight="700">
                        TPK-128V2.4 포트 충돌 해소 설계 요약 (Ch 2~13 수업 자료 반영)
                      </text>
                      <text x="44" y="778" fill="#334155" fontSize="9.8" fontFamily="JetBrains Mono, monospace">
                        PA: LCD | PC0~2: 제어 | PD: LED | PB/PG: FND | PE0: UART0 | PE3: 부저 | PE4~7: INT | PF1: 외부DHT | PF2: 적LED | PF4~7: JTAG보존
                      </text>
                    </g>
                  </svg>
                )}
              </div>
            </>
          )}
        </section>

        {/* Section 02: Physical Jumper Wire 1:1 Assembly Tables (Uno R3 + ATmega128 TPK-128V2.4) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                02. 1:1 실물 점퍼 케이블 결선표 (아두이노 헬멧 · ATmega128 보드)
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                헬멧 센서부(Arduino Uno R3)와 관제 보드(TPK-128V2.4)의 실제 핀·헤더 결선을 탭으로 전환해 바로 따라 꽂을 수 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg shadow-xs"
                role="tablist"
                aria-label="결선표 보드 선택"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={harnessBoardTab === 'uno'}
                  onClick={() => setHarnessBoardTab('uno')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    harnessBoardTab === 'uno'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  헬멧 Arduino Uno R3 결선 ({visibleHarness.length}개)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={harnessBoardTab === 'tpk128'}
                  onClick={() => setHarnessBoardTab('tpk128')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    harnessBoardTab === 'tpk128'
                      ? 'bg-[#0f3b78] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  관제 ATmega128 TPK-128V2.4 결선 ({TPK128_COURSE_PINMAP.length}개)
                </button>
              </div>
            </div>
          </div>

          {harnessBoardTab === 'uno' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap items-center gap-1.5" role="tablist" aria-label="결선표 계통 필터">
                  {CIRCUIT_TABS.map((tab) => {
                    const active = activeGroup === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveGroup(tab.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-mono-tabular text-slate-600">
                  표시 중: <strong className="text-slate-900">{visibleHarness.length}개</strong> 배선
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 w-24">배선 색상</th>
                      <th className="py-3 px-4">신호명</th>
                      <th className="py-3 px-4">Arduino 핀</th>
                      <th className="py-3 px-4">연결 부품</th>
                      <th className="py-3 px-4">센서 단자</th>
                      <th className="py-3 px-4">권장 케이블</th>
                      <th className="py-3 px-4 w-16 text-right">길이</th>
                      <th className="py-3 px-4">헬멧 내부 배선 경로</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleHarness.map((row) => {
                      const installed = isOptionalInstalled(row.optionalKey);
                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors ${
                            installed ? 'hover:bg-slate-50/80' : 'bg-slate-50/60 opacity-60'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-slate-300 shrink-0"
                                style={{ backgroundColor: row.colorHex }}
                                aria-hidden="true"
                              />
                              {row.colorName}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-slate-900">
                            <span>{row.signal}</span>
                            {row.optionalKey && (
                              <span
                                className={`ml-2 inline-block px-1.5 py-0.5 text-[10px] rounded font-bold ${
                                  installed
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {installed ? '장착됨' : '미장착'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                            {row.arduinoPin}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-800 font-medium">{row.targetModule}</td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">{row.targetPin}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">{row.cableType}</td>
                          <td className="py-2.5 px-4 text-right font-mono-tabular text-xs text-slate-800">
                            {row.lengthCm}cm
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">{row.routingPath}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-28">수업 단원</th>
                    <th className="py-3 px-4">주변장치 (TPK-128V2.4)</th>
                    <th className="py-3 px-4">ATmega128 포트/핀</th>
                    <th className="py-3 px-4">보드 커넥터 결선</th>
                    <th className="py-3 px-4">동작 논리 / 레지스터 규격</th>
                    <th className="py-3 px-4">충돌 방지 및 설계 근거</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {TPK128_COURSE_PINMAP.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4">
                        <span className="inline-block px-2 py-0.5 text-[11px] font-mono-tabular font-bold rounded bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
                          {row.courseChapter}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-bold text-slate-900">{row.peripheralKo}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-[#0f3b78]">
                        {row.portLabel}
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                        {row.connectorPath}
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">{row.activeLogic}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 leading-relaxed">{row.noteKo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 03: Course PDF Reference Integration Guide (Ch 2~13) */}
        <section className="space-y-4" data-testid="course-pdf-reference-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight inline-flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0f3b78]" aria-hidden="true" />
                <span>03. 임베디드 시스템 수업 자료 (Ch 2~13) 프로젝트 설계 반영 가이드</span>
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                강의안(TPK-128 · Microchip Studio · GPIO/LCD/INT/Timer/ADC/USART/SPI/TWI/EEPROM)의 핵심 수식·레지스터·주의사항을 본 프로젝트 하드웨어와 펌웨어에 그대로 반영했습니다.
              </p>
            </div>
          </div>

          {/* Key Troubleshooting Banner from Ch 2 p.36 & Ch 4 p.10 */}
          <div className="bg-[#0f3b78] text-white rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 flex-1 min-w-[280px]">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Cpu className="w-4 h-4" aria-hidden="true" />
                <span>수업 자료 기반 핵심 트러블슈팅 반영 (Ch 2 p.36 · Ch 4 p.10 · Ch 6 tpk_lcd8.h)</span>
              </div>
              <p className="text-xs text-sky-50 leading-relaxed">
                선배 Term Project 포스터(Ch 2 p.36)에서 발생한 <strong>PORTA 공유(LCD vs FND) 글자 깨짐</strong>과
                Ch 4의 <strong>PF4~PF7 JTAG 핀 충돌</strong>을 사전에 차단하기 위해{' '}
                <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono">LCD=PORTA+PC0~2</code> ·{' '}
                <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono">LED=PORTD(Active Low)</code> ·{' '}
                <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono">FND=PORTB+PORTG</code>로 포트를 완전히 분리했습니다.
              </p>
            </div>
            <div className="text-right font-mono-tabular text-[11px] bg-white/10 border border-white/20 rounded-lg px-3 py-2 shrink-0 space-y-0.5">
              <div className="text-sky-200 font-semibold">ATmega128 Fuse &amp; Clock</div>
              <div>14.7456MHz · UBRR0=95 (0.0%)</div>
              <div>EXT=0xFF · HIGH=0x89 · LOW=0xFF</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {COURSE_REFERENCE_NOTES.map((note) => (
              <article
                key={note.id}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 text-[11px] font-mono-tabular font-bold rounded bg-[#0f3b78] text-white">
                    {note.chapter}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 flex-1 truncate">{note.topic}</h3>
                </div>
                <div className="bg-slate-900 text-sky-200 rounded-md px-3 py-2 font-mono text-[11px] overflow-x-auto whitespace-nowrap">
                  {note.keyFormulaOrReg}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{note.appliedToProjectKo}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 04: Engineering BOM & Weight/Power Budget Table */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              04. 부품 명세서 (BOM) 및 전력·중량 공학 검증
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono-tabular">
              <span>헬멧 추가 모듈: <strong className="text-slate-900">{weightMetrics.addonModuleG}g</strong> (권장 ≤150g)</span>
              <span aria-hidden="true">·</span>
              <span>총중량: <strong className="text-slate-900">{weightMetrics.totalG}g</strong></span>
              <span aria-hidden="true">·</span>
              <span>소비전력: <strong className="text-slate-900">{powerMetrics.totalPowerMw}mW</strong> ({powerMetrics.totalCurrentMa}mA)</span>
              <span aria-hidden="true">·</span>
              <span>배터리 예상: <strong className="text-slate-900">{powerMetrics.batteryHours}시간</strong></span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12">번호</th>
                  <th className="py-3 px-4">부품명 및 모델</th>
                  <th className="py-3 px-4 w-16 text-right">수량</th>
                  <th className="py-3 px-4">배치 구역</th>
                  <th className="py-3 px-4">핀 할당</th>
                  <th className="py-3 px-4 w-20 text-right">중량</th>
                  <th className="py-3 px-4 w-24 text-right">소비전력</th>
                  <th className="py-3 px-4">공학 설계 반영사항</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {helmetParts.map((part) => (
                  <tr key={part.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900">
                      {String(part.calloutNo).padStart(2, '0')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{part.nameKo}</div>
                      <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">{part.model}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">{part.qty}</td>
                    <td className="py-3 px-4 text-slate-700 text-xs">{part.zone}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-blue-700">{part.mcuPins}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">{part.weightG}g</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">
                      {part.powerMw > 0 ? `${part.powerMw}mW` : '-'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs leading-relaxed">
                      {part.engineeringNote}
                    </td>
                  </tr>
                ))}
                {/* Geodesic Polygon Finishing Cover Row */}
                <tr className="hover:bg-slate-50/70 transition-colors bg-amber-50/40">
                  <td className="py-3 px-4 font-mono-tabular font-semibold text-amber-800">12</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">폴리곤 마감 외피 케이스 (착탈식)</div>
                    <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">2V 지오데식 삼각면 골판지(크라프트) 돔</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">1</td>
                  <td className="py-3 px-4 text-slate-700 text-xs">최외곽 전체 덮개 (최종 마감)</td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-amber-800">비전기 착탈식 (센서 컷아웃)</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">42g</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">-</td>
                  <td className="py-3 px-4 text-xs text-slate-600 max-w-xs leading-relaxed">
                    전면 단일 적색 LED·상단 초음파 #1·부저만 개구부로 돌출시키고, 5방향 택트 스위치는 외피-모체 틈새에 배치해 충격 시 인접 스위치 연동 눌림을 유도합니다.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 05: Uploaded Reference Hardware Photos (Subpath-Safe for GitHub Pages) */}
        <section className="space-y-4 pb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              05. 실물 부품 참조 자료 (보유 부품 기준)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              실제 보유한 안전모 모체, 아두이노 우노 R3 키트, 초음파·택트·온습도·소음 센서의 실물 치수와 핀 배열을 3D/2D/배선도에 그대로 반영했습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {referencePhotos.map((item) => (
              <figure
                key={item.src}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-4/3 bg-slate-100 overflow-hidden">
                  <img
                    src={item.src}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <figcaption className="p-3.5 space-y-1">
                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <div className="text-xs text-slate-500">{item.meta}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
