export type AtmegaScenarioId = 'safe' | 'falling' | 'impact' | 'heat' | 'uartErr' | 'gas';

export type ImpactDirectionId = 1 | 2 | 3 | 4 | 5;

export type BuzzerToneMode = 'OFF' | 'SIREN_119' | 'FALLING_WARN' | 'HEAT_WARN' | 'GAS_WARN';

export type FndDisplayMode = 'worker_code' | 'distance' | 'head_temp' | 'golden_time';

export type WorkerLedState = 'ON' | 'BLINK_FAST' | 'BLINK_SLOW' | 'OFF';

export type LedRoleMode = 'channel_status' | 'worker_fleet';

export interface ChannelLedInfo {
  channelId: number; // 0..7 (PD0..PD7)
  shortCode: string; // N, S, E, W, TOP, FALL, HEAT, LINK
  labelKo: string;
  pin: string; // Y0..Y7
  ledRef: string; // D6..D13
  row: 0 | 1;
  col: 0 | 1 | 2 | 3;
  state: WorkerLedState;
  statusLabelKo: string;
}

export interface WorkerLedInfo {
  workerId: number; // 1..8
  pin: string; // Y0..Y7
  ledRef: string; // D6..D13 matching TPK-128V2.4 silkscreen
  row: 0 | 1; // 0 = upper row (Y4..Y7), 1 = lower row (Y0..Y3)
  col: 0 | 1 | 2 | 3;
  state: WorkerLedState;
  statusLabelKo: string;
}

export interface FndDisplayOutput {
  mode: FndDisplayMode;
  digits: [string, string, string, string];
  dots: [boolean, boolean, boolean, boolean];
  formatted: string;
  captionKo: string;
}

export interface Atmega128BoardOutput {
  scenario: AtmegaScenarioId;
  severity: 'SAFE' | 'WARNING' | 'CRITICAL';
  activeWorkerId: number;
  onlineCount: number;
  impactDirection: ImpactDirectionId | null;
  lcdLine1: string; // strictly 16 ASCII chars (DDRAM 0x80..0x8F)
  lcdLine2: string; // strictly 16 ASCII chars (DDRAM 0xC0..0xCF)
  uartPacket: string;
  ledRoleMode: LedRoleMode;
  workerLeds: WorkerLedInfo[];
  channelLeds: ChannelLedInfo[];
  fnd: FndDisplayOutput;
  boardBuzzerOn: boolean;
  buzzerToneMode: BuzzerToneMode;
  buzzerToneLabelKo: string;
  portBitmaskHex: string; // e.g. 0xFB when toggling Y2
  cCodeLines: [string, string, string];
}

export interface FndIdeaItem {
  id: FndDisplayMode;
  badge: string;
  title: string;
  exampleSafe: string;
  exampleAlert: string;
  summary: string;
  bestFor: string;
}

export interface Tpk128PortMappingItem {
  id: string;
  peripheralKo: string;
  portLabel: string;
  pins: string[];
  connectorPath: string;
  activeLogic: string;
  courseChapter: string;
  noteKo: string;
}

export interface CourseReferenceItem {
  id: string;
  chapter: string;
  topic: string;
  keyFormulaOrReg: string;
  appliedToProjectKo: string;
}

/**
 * Conflict-free TPK-128V2.4 port assignment verified against tpk_lcd8.h (PA0~7 + PC0~2),
 * physical board headers (IMG_7178), and course Ch 2~13 guidelines:
 * - Resolves Ch 2 p.36 PORTA collision (LCD vs FND) by keeping PORTA exclusively for LCD DB0~7.
 * - Preserves PF4~PF7 for JTAG debugging (Ch 4 p.10).
 * - Uses Active-Low logic for LEDs (PORTD) and CA 7-Segment FND (PORTB + PORTG).
 */
export const TPK128_COURSE_PINMAP: readonly Tpk128PortMappingItem[] = [
  {
    id: 'clcd-data',
    peripheralKo: '16×2 블루 CLCD 데이터 (DB0~DB7)',
    portLabel: 'PORTA (PA0~PA7)',
    pins: ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7'],
    connectorPath: 'J18 (PA0~7) → J28 (LCD DB0~7)',
    activeLogic: '8비트 병렬 데이터 (tpk_lcd8.h 표준)',
    courseChapter: 'Ch 6',
    noteKo: 'tpk_lcd8.h의 PORTA 데이터 버스를 그대로 유지하기 위해 LCD 전용으로 고정 배정했습니다.',
  },
  {
    id: 'clcd-ctrl',
    peripheralKo: '16×2 블루 CLCD 제어 (RS · R/W · E)',
    portLabel: 'PORTC (PC0~PC2)',
    pins: ['PC0', 'PC1', 'PC2'],
    connectorPath: 'J19 (PC0~2) → J27 (RS/RW/E)',
    activeLogic: 'RS(PC0), R/W(PC1), E(PC2) 하강 래치 · 대비 VR5(10kΩ)',
    courseChapter: 'Ch 6',
    noteKo: 'tpk_lcd8.h가 PC3~7을 마스킹(0x0f)하므로 PC3~7은 미사용으로 두어 안전성을 확보했습니다.',
  },
  {
    id: 'worker-leds',
    peripheralKo: '작업자 녹색 LED ×8 (D6~D13 / Y0~Y7)',
    portLabel: 'PORTD (PD0~PD7)',
    pins: ['PD0', 'PD1', 'PD2', 'PD3', 'PD4', 'PD5', 'PD6', 'PD7'],
    connectorPath: 'J20 (PD0~7) → J29 (LED Y0~Y7)',
    activeLogic: 'Active Low (0=점등, 1=소등) · AR2 330Ω',
    courseChapter: 'Ch 2 · Ch 3 · Ch 5',
    noteKo: 'Ch 2 선배 프로젝트의 PORTA 충돌 문제를 피하기 위해 8개 LED를 PORTD로 분리했습니다.',
  },
  {
    id: 'fnd-seg',
    peripheralKo: '4자리 7-Seg 세그먼트 (a~g, dp · U6)',
    portLabel: 'PORTB (PB0~PB7)',
    pins: ['PB0', 'PB1', 'PB2', 'PB3', 'PB4', 'PB5', 'PB6', 'PB7'],
    connectorPath: 'J16 (PB0~7) → J31 (7-SEG a~p)',
    activeLogic: 'CA형 Active Low (SEG[] = 0xC0, 0xF9, ...)',
    courseChapter: 'Ch 5 · Ch 8',
    noteKo: 'LCD(PORTA)와 글자 깨짐 충돌을 막기 위해 FND 세그먼트 버스를 PORTB로 분리했습니다.',
  },
  {
    id: 'fnd-digit',
    peripheralKo: '4자리 7-Seg 자리 선택 (Q0~Q3 PNP TR)',
    portLabel: 'PORTG (PG0~PG3)',
    pins: ['PG0', 'PG1', 'PG2', 'PG3'],
    connectorPath: 'J17 (PG0~3) → J30 (TR0~TR3)',
    activeLogic: 'Active Low (0=PNP 도통 · 자리 ON)',
    courseChapter: 'Ch 2 · Ch 4 · Ch 5',
    noteKo: 'PF4~PF7(JTAG 핀)을 침범하지 않도록 확장 I/O 포트 DDRG/PORTG 하위 4비트에 배정했습니다.',
  },
  {
    id: 'uart0-bridge',
    peripheralKo: 'Arduino Uno R3 유선 UART0 브리지',
    portLabel: 'PE0 (RXD0) · PE1 (TXD0)',
    pins: ['PE0', 'PE1'],
    connectorPath: 'J15 (PE0/PE1) ↔ Uno D1(TX)/D0(RX) + J33 GND',
    activeLogic: '9600bps 8N1 TTL 교차 결선 (UBRR0 = 95, 오차 0.0%)',
    courseChapter: 'Ch 3 · Ch 10',
    noteKo: 'MAX232(±12V)를 거치지 않고 MCU TTL 핀 헤더 J15(PE0/PE1)에 직접 교차 결선합니다.',
  },
  {
    id: 'onboard-buzzer',
    peripheralKo: '온보드 피에조 부저 (TR5 구동)',
    portLabel: 'PE3 (OC3A)',
    pins: ['PE3'],
    connectorPath: 'J15 (PE3) → J32 (BUZZER)',
    activeLogic: 'High/PWM 구동 (경보 패턴 발생)',
    courseChapter: 'Ch 3 · Ch 8',
    noteKo: '위험 패킷 수신 시 타이머 인터럽트 기반으로 간헐/고속 경보음을 출력합니다.',
  },
  {
    id: 'tact-extint',
    peripheralKo: '관제 보드 택트 스위치 ×4 (X4~X7)',
    portLabel: 'PE4~PE7 (INT4~INT7)',
    pins: ['PE4', 'PE5', 'PE6', 'PE7'],
    connectorPath: 'J4 (X4~X7) → J15 (PE4~PE7)',
    activeLogic: '내부 풀업 + 하강 에지 (EICRB = 0xAA, EIMSK = 0xF0)',
    courseChapter: 'Ch 7',
    noteKo: 'X4=FND 모드 전환, X5=작업자 순환, X6=경보 확인/해제, X7=EEPROM 최근 로그 조회.',
  },
  {
    id: 'internal-eeprom',
    peripheralKo: '칩 내장 4KB EEPROM 위험 로그 (핀 미사용)',
    portLabel: '내부 버스 (0x000~0xFFF)',
    pins: [],
    connectorPath: '칩 내부 레지스터 (EEAR / EEDR / EECR)',
    activeLogic: 'cli() → EEMWE=1 → 4클럭 내 EEWE=1 → sei()',
    courseChapter: 'Ch 13',
    noteKo: '전원 차단 후에도 사고 작업자·코드 이력을 보존하며, 수명(10만 회) 보호를 위해 상태 변화 시만 기록합니다.',
  },
  {
    id: 'analog-pot',
    peripheralKo: '시연용 아날로그 임계값 입력 (선택 · V0)',
    portLabel: 'PF0 (ADC0)',
    pins: ['PF0'],
    connectorPath: 'J5 (V0) → J14 (PF0)',
    activeLogic: '10비트 단극성 · 128분주 (clkADC = 115.2kHz)',
    courseChapter: 'Ch 9',
    noteKo: 'JTAG 핀(PF4~PF7)을 피한 PF0만 사용하며 ADCL을 먼저 읽은 뒤 ADCH를 조합합니다.',
  },
  {
    id: 'ext-dht',
    peripheralKo: '외부 기준 온습도 센서 (DHT22/11 · Timer3)',
    portLabel: 'PF1 (J14 · 10kΩ 풀업)',
    pins: ['PF1'],
    connectorPath: '외부 DHT DATA → J14 (PF1) + 10kΩ → +5V',
    activeLogic: 'Timer3 clk/8 정밀 펄스 폭 해석 (50µs 기준)',
    courseChapter: 'Ch 8 · Ch 11',
    noteKo: '헬멧 내부(Arduino A0)와 비교할 외부 기준 체감온도(HI_out)를 측정합니다. JTAG 핀 PF4~7과 분리됩니다.',
  },
  {
    id: 'ext-red-led',
    peripheralKo: '관제 외부 적색 경보 LED (선택 · 330Ω)',
    portLabel: 'PF2 (J14 · Active High)',
    pins: ['PF2'],
    connectorPath: 'J14 (PF2) → 330Ω → 적색 LED → GND',
    activeLogic: 'Active High 점등 (경보 시 부저 PE3와 동시 구동)',
    courseChapter: 'Ch 5',
    noteKo: '온보드 8x 녹색 LED(PD0~7)와 별도로 관제자 시인성을 높이는 외부 적색 경고등 출력입니다.',
  },
];

export const COURSE_REFERENCE_NOTES: readonly CourseReferenceItem[] = [
  {
    id: 'ch2-3-hw',
    chapter: 'Ch 2 · Ch 3',
    topic: '14.7456MHz 클럭 · Active Low · PORTA 충돌 예방',
    keyFormulaOrReg: 'R = (Vcc − Vf) / I = (5−2.2)/0.015 ≈ 187Ω (보드 330Ω) · R5 10kΩ PEN 풀업',
    appliedToProjectKo:
      'Ch 2 Term Project 포스터의 PORTA(LCD+FND) 글자 깨짐 사례를 반영해 LCD(PORTA)·LED(PORTD)·FND(PORTB/G) 포트를 완전 분리했습니다.',
  },
  {
    id: 'ch4-studio',
    chapter: 'Ch 4',
    topic: 'Microchip Studio 퓨즈 비트 · 부동소수점 printf',
    keyFormulaOrReg: 'EXTENDED 0xFF (M103C 해제) · HIGH 0x89 (CKOPT) · LOW 0xFF · -Wl,-u,vfprintf -lprintf_flt',
    appliedToProjectKo:
      'M103C 호환 모드를 끄고 CKOPT 풀 스윙을 활성화하며, JTAG(PF4~PF7) 디버깅 핀과 충돌하지 않도록 PF4~7을 일반 I/O에서 제외했습니다.',
  },
  {
    id: 'ch5-gpio',
    chapter: 'Ch 5',
    topic: 'GPIO 비트 제어 · Active Low LED & CA형 FND',
    keyFormulaOrReg: 'DDRx=0xFF · PORTD &= ~(1<<n) 점등 · CA FND "0"=0xC0 · 미사용 핀 레벨 확정',
    appliedToProjectKo:
      'TPK-128V2.4의 녹색 LED(Y0~Y7)와 4자리 FND(U6)는 모두 0(Low)일 때 켜지는 Active Low 회로이므로 0xC0 세그먼트 테이블과 비트 반전을 적용합니다.',
  },
  {
    id: 'ch6-lcd',
    chapter: 'Ch 6',
    topic: 'HD44780 16×2 CLCD 드라이버 (tpk_lcd8.h)',
    keyFormulaOrReg: 'DB0~7=PORTA, RS/RW/E=PC0~2 · 1행 0x80 / 2행 0xC0 · VR5 대비 조절',
    appliedToProjectKo:
      '수업 표준 tpk_lcd8.h를 수정 없이 그대로 재사용하며, DD RAM 16칸 영문/숫자 고정 포맷(formatHd44780Line)으로 깨짐을 방지합니다.',
  },
  {
    id: 'ch7-extint',
    chapter: 'Ch 7',
    topic: '외부 인터럽트(INT4~7) · 짧은 ISR & 디바운싱',
    keyFormulaOrReg: 'EICRB = 0xAA (하강 에지) · EIMSK = 0xF0 · sei() · volatile 플래그',
    appliedToProjectKo:
      '관제 보드 택트 스위치(X4~X7)와 헬멧 5방향 택트 스위치(D6~D10) 모두 풀업+하강 에지 감지, ISR 내 플래그만 세우고 main에서 처리하는 원칙을 따릅니다.',
  },
  {
    id: 'ch8-timer',
    chapter: 'Ch 8',
    topic: '타이머/카운터 CTC 모드 · 정확히 1초 & PWM',
    keyFormulaOrReg: '14,745,600 = 2¹⁶ × 225 → T/C0 CTC: TCCR0=0b00001111, OCR0=224, M=64 → 1.000s',
    appliedToProjectKo:
      'FND 멀티플렉싱 스캔(T/C2 1~2ms)과 골든타임 카운터/LED 점멸(T/C0 CTC 1024분주 OCR0=224×64)을 _delay_ms() 블로킹 없이 정밀 구동합니다.',
  },
  {
    id: 'ch9-adc',
    chapter: 'Ch 9',
    topic: '10비트 ADC 분주 · ADCL 먼저 읽기 · 오차 보정',
    keyFormulaOrReg: 'clkADC = 14.7456MHz / 128 = 115.2kHz (ADPS=111) · ADval = ADCL; ADval |= (ADCH<<8);',
    appliedToProjectKo:
      '50~200kHz 권장 대역을 만족하는 유일한 분주비 128을 적용하고, 헬멧 MQ-2/KY-037 및 보드 가변저항(V0) 아날로그 전압을 변환합니다.',
  },
  {
    id: 'ch10-usart',
    chapter: 'Ch 10',
    topic: 'USART0 비동기 직렬 통신 (오차 0.0%)',
    keyFormulaOrReg: 'UBRR0 = 14,745,600/(16×9600)−1 = 95 (0.0% 오차) · UCSR0C=0x06(8N1) · TX↔RX 교차',
    appliedToProjectKo:
      'Arduino Uno D1(TX)↔ATmega128 PE0(RXD0) 직결 교차 결선 및 ISR(USART0_RX_vect) 링 버퍼 수신으로 프레임 유실 없이 경보 패킷을 파싱합니다.',
  },
  {
    id: 'ch11-12-ext',
    chapter: 'Ch 11 · Ch 12',
    topic: '16×16 PROGMEM 체감온도 표 · SPI/I²C 확장',
    keyFormulaOrReg: 'const uint16_t heatIndexTable[16][16] PROGMEM (512B) · HI_in >= HI_out + 30',
    appliedToProjectKo:
      '256개 체감온도 데이터를 Flash PROGMEM에 저장해 SRAM을 절약하며, 외부 DHT(PF1·Timer3)와 내부 UART 값을 정수로 고속 비교합니다.',
  },
  {
    id: 'ch13-eeprom',
    chapter: 'Ch 13',
    topic: '내부 4KB EEPROM 안전 쓰기 & 비교기 저전압 감지',
    keyFormulaOrReg: 'EEWE 대기 → EEAR/EEDR → cli() → EEMWE=1 → 4클럭 내 EEWE=1 → sei() · ACBG=1(VBG 1.23V)',
    appliedToProjectKo:
      '위험 발생 이벤트(작업자·위험코드)를 전원 차단 후에도 보존하며, 쓰기 수명(10만 회) 보호를 위해 상태 변경 시 1회만 기록합니다.',
  },
];

/**
 * Physical 2x4 green LED silkscreen mapping verified directly from the TPK-128V2.4 board photo:
 * Upper row (next to AR2 330ohm): D8(Y4), D12(Y5), D9(Y6), D13(Y7)
 * Lower row (above J29 header):   D6(Y0), D10(Y1), D7(Y2), D11(Y3)
 */
export const TPK128_LED_MAP: ReadonlyArray<{
  workerId: number;
  pin: string;
  ledRef: string;
  row: 0 | 1;
  col: 0 | 1 | 2 | 3;
}> = [
  { workerId: 1, pin: 'Y0', ledRef: 'D6', row: 1, col: 0 },
  { workerId: 2, pin: 'Y1', ledRef: 'D10', row: 1, col: 1 },
  { workerId: 3, pin: 'Y2', ledRef: 'D7', row: 1, col: 2 },
  { workerId: 4, pin: 'Y3', ledRef: 'D11', row: 1, col: 3 },
  { workerId: 5, pin: 'Y4', ledRef: 'D8', row: 0, col: 0 },
  { workerId: 6, pin: 'Y5', ledRef: 'D12', row: 0, col: 1 },
  { workerId: 7, pin: 'Y6', ledRef: 'D9', row: 0, col: 2 },
  { workerId: 8, pin: 'Y7', ledRef: 'D13', row: 0, col: 3 },
];

export const TPK128_CHANNEL_LED_MAP: ReadonlyArray<{
  channelId: number;
  shortCode: string;
  labelKo: string;
  pin: string;
  ledRef: string;
  row: 0 | 1;
  col: 0 | 1 | 2 | 3;
}> = [
  { channelId: 0, shortCode: 'N', labelKo: '북(앞) 충격', pin: 'Y0', ledRef: 'D6', row: 1, col: 0 },
  { channelId: 1, shortCode: 'S', labelKo: '남(뒤) 충격', pin: 'Y1', ledRef: 'D10', row: 1, col: 1 },
  { channelId: 2, shortCode: 'E', labelKo: '동(우) 충격', pin: 'Y2', ledRef: 'D7', row: 1, col: 2 },
  { channelId: 3, shortCode: 'W', labelKo: '서(좌) 충격', pin: 'Y3', ledRef: 'D11', row: 1, col: 3 },
  { channelId: 4, shortCode: 'TOP', labelKo: '정수리 충격', pin: 'Y4', ledRef: 'D8', row: 0, col: 0 },
  { channelId: 5, shortCode: 'FALL', labelKo: '낙하물 감지', pin: 'Y5', ledRef: 'D12', row: 0, col: 1 },
  { channelId: 6, shortCode: 'HEAT', labelKo: '고온·가스', pin: 'Y6', ledRef: 'D9', row: 0, col: 2 },
  { channelId: 7, shortCode: 'LINK', labelKo: 'UART 통신', pin: 'Y7', ledRef: 'D13', row: 0, col: 3 },
];

export const FND_IDEAS: readonly FndIdeaItem[] = [
  {
    id: 'worker_code',
    badge: '추천 1순위',
    title: '작업자 번호 + 위험코드',
    exampleSafe: '03.00',
    exampleAlert: '03.F1',
    summary:
      '평소엔 실물 1대 연결 [03.00](8대 전체 시 [08.00]), 사고 시 [03.F1=3번 낙하물, 03.E1=충격, 03.H1=열사병]를 표시합니다.',
    bestFor: '멀리서도 빨간 7-Seg만 보고 "몇 번 작업자에게 무슨 위험인지" 0.5초 만에 식별',
  },
  {
    id: 'distance',
    badge: '센서 수치 직관',
    title: '실시간 초음파 거리 (cm)',
    exampleSafe: '0185',
    exampleAlert: '0038',
    summary:
      'HC-SR04 #1 상단 초음파 거리(cm) 또는 MQ-2 가스 농도(ppm)를 4자리 숫자로 실시간 표시합니다.',
    bestFor: '시연 발표 시 손이나 물체를 가까이 댈 때마다 숫자가 즉시 변해 시각적 효과가 탁월',
  },
  {
    id: 'head_temp',
    badge: '폭염·열사병',
    title: '헬멧 내부 두부 온도 (°C)',
    exampleSafe: '28.5',
    exampleAlert: '39.2',
    summary:
      '헬멧 내부 DHT22/11 센서가 측정한 작업자 머리 주변 온도를 소수점 1자리(예: 39.2°C)로 표시합니다.',
    bestFor: '여름철 건설현장 온열질환(열사병) 예방 모니터링 어필에 최적',
  },
  {
    id: 'golden_time',
    badge: '구조 골든타임',
    title: '위험 발생 경과시간 (분.초)',
    exampleSafe: '00.00',
    exampleAlert: '00.14',
    summary:
      '위험 경보가 울린 순간부터 경과 시간(MM.SS)을 자동 카운트업해 관제사가 구조 골든타임을 체크합니다.',
    bestFor: '낙상·충격 후 무응답 경과 시간 추적 등 현장 안전관리 시나리오에 매우 설득력 높음',
  },
];

export interface Atmega128Input {
  scenario: AtmegaScenarioId;
  activeWorkerId: number; // 1..8 (faulted or inspected worker)
  fndMode: FndDisplayMode;
  ledRoleMode?: LedRoleMode; // 'channel_status' (8-ch annunciator) or 'worker_fleet' (W1~W8)
  impactDirection?: ImpactDirectionId; // 1=N(앞), 2=S(뒤), 3=E(우), 4=W(좌), 5=TOP(상)
  elapsedAlertSec?: number;
  offlineWorkers?: number[]; // optional list of 1..8 offline workers
}

/**
 * Enforces authentic HD44780 16x2 CLCD constraint:
 * exactly 16 printable ASCII characters (0x20..0x7E) per row.
 */
export function formatHd44780Line(text: string): string {
  const asciiOnly = text.replace(/[^\x20-\x7E]/g, ' ');
  if (asciiOnly.length >= 16) {
    return asciiOnly.slice(0, 16);
  }
  return asciiOnly.padEnd(16, ' ');
}

function clampWorkerId(id: number): number {
  if (!Number.isFinite(id)) return 1;
  return Math.max(1, Math.min(8, Math.round(id)));
}

function pad2(n: number): string {
  return String(Math.max(0, Math.min(99, Math.floor(n)))).padStart(2, '0');
}

function formatFndDigits(
  mode: FndDisplayMode,
  scenario: AtmegaScenarioId,
  workerId: number,
  onlineCount: number,
  elapsedSec: number,
): FndDisplayOutput {
  const w2 = pad2(workerId);

  if (mode === 'worker_code') {
    if (scenario === 'safe') {
      if (onlineCount === 1) {
        return {
          mode,
          digits: [w2[0], w2[1], '0', '0'],
          dots: [false, true, false, false],
          formatted: `${w2}.00`,
          captionKo: `W${w2} 단독 연결 · 경보 0건`,
        };
      }
      const on2 = pad2(onlineCount);
      return {
        mode,
        digits: [on2[0], on2[1], '0', '0'],
        dots: [false, true, false, false],
        formatted: `${on2}.00`,
        captionKo: `접속 ${onlineCount}명 · 경보 0건`,
      };
    }
    const codeMap: Record<Exclude<AtmegaScenarioId, 'safe'>, [string, string, string]> = {
      falling: ['F', '1', `W${w2} 낙하물 코드(F1)`],
      impact: ['E', '1', `W${w2} 충격 코드(E1)`],
      heat: ['H', '1', `W${w2} 체감온도 +3.1°C 경보(H1)`],
      uartErr: ['U', '1', `W${w2} UART/센서 통신 오류(U1)`],
      gas: ['g', '1', `W${w2} 유해가스 코드(g1)`],
    };
    const [c0, c1, label] = codeMap[scenario];
    return {
      mode,
      digits: [w2[0], w2[1], c0, c1],
      dots: [false, true, false, false],
      formatted: `${w2}.${c0}${c1}`,
      captionKo: label,
    };
  }

  if (mode === 'distance') {
    const valMap: Record<AtmegaScenarioId, { str: string; caption: string }> = {
      safe: { str: '0280', caption: '상단 낙하물 감시 거리 280cm (정상)' },
      falling: { str: '0038', caption: '상단 낙하물 거리 38cm!' },
      impact: { str: '0000', caption: '외피 직접 접촉 충격 (0cm)' },
      heat: { str: '0280', caption: '상단 거리 280cm (체감온도 경보)' },
      uartErr: { str: '9999', caption: 'UART 링크 끊김 (신호 대기)' },
      gas: { str: '0360', caption: 'MQ-2 가스 농도 360ppm' },
    };
    const v = valMap[scenario];
    return {
      mode,
      digits: [v.str[0], v.str[1], v.str[2], v.str[3]],
      dots: [false, false, false, false],
      formatted: v.str,
      captionKo: v.caption,
    };
  }

  if (mode === 'head_temp') {
    const isHeat = scenario === 'heat';
    const tempStr = isHeat ? '335C' : '304C';
    return {
      mode,
      digits: [tempStr[0], tempStr[1], tempStr[2], tempStr[3]],
      dots: [false, true, false, false],
      formatted: isHeat ? '33.5C' : '30.4C',
      captionKo: isHeat
        ? `W${w2} 내부 체감 33.5°C (외부 30.4°C 대비 +3.1°C 초과!)`
        : '헬멧 내부 체감온도 30.4°C (정상)',
    };
  }

  // golden_time
  if (scenario === 'safe') {
    return {
      mode,
      digits: ['0', '0', '0', '0'],
      dots: [false, true, false, false],
      formatted: '00.00',
      captionKo: '경보 대기 (골든타임 타이머 정지)',
    };
  }
  const safeSec = Math.max(0, Math.floor(elapsedSec));
  const mm = pad2(Math.floor(safeSec / 60));
  const ss = pad2(safeSec % 60);
  return {
    mode,
    digits: [mm[0], mm[1], ss[0], ss[1]],
    dots: [false, true, false, false],
    formatted: `${mm}.${ss}`,
    captionKo: `W${w2} 사고 발생 후 ${mm}분 ${ss}초 경과`,
  };
}

/**
 * Pure state machine for the ATmega128 (TPK-128V2.4) Central Control Station.
 * Matches real 16x2 HD44780 CLCD, 4-digit FND, and 8x all-green worker LEDs (Y0..Y7).
 */
export function evaluateAtmega128Display(input: Atmega128Input): Atmega128BoardOutput {
  const activeWorkerId = clampWorkerId(input.activeWorkerId);
  const offlineSet = new Set(
    (input.offlineWorkers ?? []).filter((id) => id >= 1 && id <= 8 && id !== activeWorkerId),
  );
  const onlineCount = 8 - offlineSet.size;
  const w2 = pad2(activeWorkerId);
  const impactDir: ImpactDirectionId = input.impactDirection ?? 1;

  const impactMeta: Record<ImpactDirectionId, { hdr: string; line2: string; dirKo: string }> = {
    1: { hdr: 'DIR:N', line2: 'NORTH(D6) SIREN!', dirKo: '북(앞 · D6)' },
    2: { hdr: 'DIR:S', line2: 'SOUTH(D7) SIREN!', dirKo: '남(뒤 · D7)' },
    3: { hdr: 'DIR:E', line2: 'EAST(D8)  SIREN!', dirKo: '동(우 · D8)' },
    4: { hdr: 'DIR:W', line2: 'WEST(D9)  SIREN!', dirKo: '서(좌 · D9)' },
    5: { hdr: 'DIR:TOP', line2: 'CROWN(D10) SIREN', dirKo: '위(정수리 · D10)' },
  };

  let severity: 'SAFE' | 'WARNING' | 'CRITICAL' = 'SAFE';
  let rawLine1 = onlineCount === 1 ? `W${w2}:SAFE D:280cm` : `W${w2} SAFE ${onlineCount}/8 OK`;
  let rawLine2 = onlineCount === 1 ? 'IN:30.4 OUT:30.4' : 'TOP:280cm HI30.4';
  let uartPacket = '@300,600,0,1,0,280,45';
  let buzzerToneMode: BuzzerToneMode = 'OFF';
  let buzzerToneLabelKo = '대기 (무음)';

  switch (input.scenario) {
    case 'falling':
      severity = 'CRITICAL';
      rawLine1 = `W${w2}:FALL!  038cm`;
      rawLine2 = 'TOP RADAR ALARM!';
      uartPacket = '@300,600,0,1,1,038,45';
      buzzerToneMode = 'FALLING_WARN';
      buzzerToneLabelKo = '낙하 경고음 (2900Hz 3단 고속 비프)';
      break;
    case 'impact': {
      const m = impactMeta[impactDir];
      severity = 'CRITICAL';
      rawLine1 = `W${w2}:119! ${m.hdr}`;
      rawLine2 = m.line2;
      uartPacket = `@300,600,${impactDir},1,0,280,45`;
      buzzerToneMode = 'SIREN_119';
      buzzerToneLabelKo = `119 사이렌 (${m.dirKo} · 1950↔1350Hz 교대)`;
      break;
    }
    case 'heat':
      severity = 'WARNING';
      rawLine1 = `W${w2}:HEAT! IN33.5C`;
      rawLine2 = 'OUT30.4  LIM+3.0';
      uartPacket = '@330,600,0,1,0,280,45';
      buzzerToneMode = 'HEAT_WARN';
      buzzerToneLabelKo = '열사병 고주파 경보음 (3650↔4150Hz 초고속 트릴)';
      break;
    case 'uartErr':
      severity = 'CRITICAL';
      rawLine1 = `W${w2}:ERR UART LINK`;
      rawLine2 = 'CHECK TX1 -> PE0';
      uartPacket = 'NO PACKET (>1000ms)';
      buzzerToneMode = 'OFF';
      buzzerToneLabelKo = '통신 진단 상태 (부저 무음)';
      break;
    case 'gas':
      severity = 'WARNING';
      rawLine1 = `W${w2}:GAS!  360ppm`;
      rawLine2 = 'VENTILATE NOW!  ';
      uartPacket = '@300,600,0,1,0,280,360';
      buzzerToneMode = 'GAS_WARN';
      buzzerToneLabelKo = '유해가스 경보음 (2600Hz 단속)';
      break;
    case 'safe':
    default:
      severity = 'SAFE';
      break;
  }

  const lcdLine1 = formatHd44780Line(rawLine1);
  const lcdLine2 = formatHd44780Line(rawLine2);

  const workerLeds: WorkerLedInfo[] = TPK128_LED_MAP.map((entry) => {
    if (offlineSet.has(entry.workerId)) {
      return {
        ...entry,
        state: 'OFF',
        statusLabelKo: '미착용/오프라인 (소등)',
      };
    }
    if (entry.workerId === activeWorkerId && severity === 'CRITICAL') {
      return {
        ...entry,
        state: 'BLINK_FAST',
        statusLabelKo: '위험 발생! (녹색 4Hz 고속 점멸)',
      };
    }
    if (entry.workerId === activeWorkerId && severity === 'WARNING') {
      return {
        ...entry,
        state: 'BLINK_SLOW',
        statusLabelKo: '주의 경보 (녹색 1.5Hz 점멸)',
      };
    }
    return {
      ...entry,
      state: 'ON',
      statusLabelKo: '정상 착용·통신 중 (녹색 점등)',
    };
  });

  const ledRoleMode: LedRoleMode = input.ledRoleMode ?? 'worker_fleet';

  const channelLeds: ChannelLedInfo[] = TPK128_CHANNEL_LED_MAP.map((entry) => {
    let state: WorkerLedState = 'OFF';
    let statusLabelKo = '대기 (소등)';

    if (entry.channelId === 7) {
      if (input.scenario === 'uartErr') {
        state = 'BLINK_SLOW';
        statusLabelKo = 'UART0 통신 끊김 (대기 점멸)';
      } else {
        state = 'ON';
        statusLabelKo = 'Uno↔ATmega UART0 정상 (점등)';
      }
    } else if (
      entry.channelId >= 0 &&
      entry.channelId <= 4 &&
      input.scenario === 'impact' &&
      impactDir === entry.channelId + 1
    ) {
      state = 'BLINK_FAST';
      statusLabelKo = `${entry.labelKo} 119 경보! (4Hz 점멸)`;
    } else if (entry.channelId === 5 && input.scenario === 'falling') {
      state = 'BLINK_FAST';
      statusLabelKo = '상단 초음파 낙하 위험! (4Hz 점멸)';
    } else if (entry.channelId === 6 && (input.scenario === 'heat' || input.scenario === 'gas')) {
      state = 'BLINK_SLOW';
      statusLabelKo = input.scenario === 'heat' ? '체감온도 +3°C 주의 (1.5Hz)' : '유해가스 경보 (1.5Hz)';
    }

    return {
      ...entry,
      state,
      statusLabelKo,
    };
  });

  // Compute PORTD 8-bit Active-Low LED output mask (bit 0 = Y0 .. bit 7 = Y7; 0=ON, 1=OFF)
  let bitmask = 0xff;
  if (ledRoleMode === 'channel_status') {
    for (const ch of channelLeds) {
      if (ch.state !== 'OFF') {
        bitmask &= ~(1 << ch.channelId);
      }
    }
  } else {
    for (const led of workerLeds) {
      if (led.state !== 'OFF') {
        bitmask &= ~(1 << (led.workerId - 1));
      }
    }
  }
  const portBitmaskHex = `0x${bitmask.toString(16).toUpperCase().padStart(2, '0')}`;

  const fnd = formatFndDigits(
    input.fndMode,
    input.scenario,
    activeWorkerId,
    onlineCount,
    input.elapsedAlertSec ?? 0,
  );

  const workerBit = activeWorkerId - 1;
  const ledCodeLine =
    ledRoleMode === 'channel_status'
      ? `PORTD = ${portBitmaskHex}; // 8ch직관(Y0~4:NSEWT Y5:FALL Y6:HEAT Y7:LINK)`
      : severity === 'SAFE'
        ? onlineCount === 1
          ? `PORTD = ${portBitmaskHex}; // W${w2}(Y${workerBit})만 점등 (Active Low)`
          : `PORTD = ${portBitmaskHex}; // Active Low(0=점등) Y0~Y7 정상`
        : `PORTD ^= (1 << ${workerBit}); // Y${workerBit}(W${w2}) ${
            severity === 'CRITICAL' ? '4Hz 고속' : '1.5Hz 주의'
          } 점멸 (Active Low)`;

  return {
    scenario: input.scenario,
    severity,
    activeWorkerId,
    onlineCount,
    impactDirection: input.scenario === 'impact' ? impactDir : null,
    lcdLine1,
    lcdLine2,
    uartPacket,
    ledRoleMode,
    workerLeds,
    channelLeds,
    fnd,
    boardBuzzerOn: buzzerToneMode !== 'OFF',
    buzzerToneMode,
    buzzerToneLabelKo,
    portBitmaskHex,
    cCodeLines: [
      `lcd_display_position(1, 1); lcd_string("${lcdLine1}");`,
      `lcd_display_position(2, 1); lcd_string("${lcdLine2}");`,
      ledCodeLine,
    ],
  };
}
