import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  Circle,
  Cpu,
  Radio,
  RotateCcw,
  ShieldAlert,
  Thermometer,
} from 'lucide-react';
import type { ModularConfig } from '../engineering/helmetEngine';

interface BeginnerWiringGuideProps {
  modularConfig: ModularConfig;
}

type ZoneFilterId = 'all' | 'uno' | 'extension' | 'atmega128';
type CablePresetId = 'desk' | 'wearable' | 'long' | 'wireless';

interface PinRow {
  from: string;
  to: string;
  wireColor: string;
  colorHex: string;
  note?: string;
}

interface CablePresetMeta {
  id: CablePresetId;
  tabLabel: string;
  badgeText: string;
  distanceText: string;
  cableSpec: string;
  protectionText: string;
  noiseTip: string;
  baudNote: string;
}

const CABLE_PRESETS: Record<CablePresetId, CablePresetMeta> = {
  desk: {
    id: 'desk',
    tabLabel: '30cm 책상 테스트',
    badgeText: '기본 F-M / F-F 점퍼선 2~3가닥',
    distanceText: '약 20~30cm',
    cableSpec: '일반 듀폰 점퍼선 (TX + GND 필수)',
    protectionText: '330Ω 보호저항 권장 (필수 아님)',
    noiseTip: '보드를 나란히 놓고 업로드/동작 테스트 시 사용',
    baudNote: '9600bps TTL 직결 (오차 0.0%)',
  },
  wearable: {
    id: 'wearable',
    tabLabel: '1.5m 헬멧 시연 (추천)',
    badgeText: '헬멧 착용 ↔ 책상 관제보드 표준 연장선',
    distanceText: '1.0 ~ 1.5m (트위스트 페어)',
    cableSpec: 'TX+GND 2선 꼬임선(연선) + RX 선택 (총 2~3심)',
    protectionText: 'Uno D1(TX) 출구에 330Ω 직렬 저항 삽입',
    noiseTip: 'TX선과 GND선을 서로 꼬아 배선하면 외란 잡음 차단 + D1쪽 2핀 분리 커넥터로 업로드 간편',
    baudNote: '9600bps 안정 수신 (링버퍼 ISR)',
  },
  long: {
    id: 'long',
    tabLabel: '3m 장거리 연장',
    badgeText: '작업자 이동거리 확보용 저속 장거리 선로',
    distanceText: '2.0 ~ 3.0m (실드선 / UTP 1페어)',
    cableSpec: 'LAN선(Cat5/6) 1페어(예: 주황=TX, 주백=GND) 활용',
    protectionText: 'TX 330Ω 직렬 저항 + PE0↔GND 0.1μF(104) 소형 세라믹(선택)',
    noiseTip: '9600bps는 비트 폭(104μs)이 넓어 꼬임선·330Ω 저항만 지키면 3m도 안정 동작',
    baudNote: '9600bps 권장 (초고속 상향 불필요)',
  },
  wireless: {
    id: 'wireless',
    tabLabel: '5m+ 무선 / RS-485 확장',
    badgeText: '5m 초과 장거리 · 완전 무선화 옵션',
    distanceText: '5 ~ 100m+ (코드 무수정)',
    cableSpec: 'Bluetooth(HC-05/06) 쌍 또는 MAX485 2선 버스',
    protectionText: '같은 9600bps UART(@...) 프로토콜 그대로 1:1 대체',
    noiseTip: '펌웨어 수정 없이 D1/D0↔PE0/PE1 자리에 모듈만 끼우면 무선 관제 가능',
    baudNote: '9600-8N1 동일 패킷 호환',
  },
};

const ALL_STEP_IDS = [
  'uno-power',
  'uno-dht',
  'uno-sonic',
  'uno-tact',
  'uno-led',
  'uno-buzzer',
  'uno-opt',
  'ext-uart',
  'tpk-dht',
  'tpk-lcd',
  'tpk-led',
  'tpk-fnd-ctrl',
] as const;

function PinTable({ rows }: { rows: PinRow[] }) {
  return (
    <div className="mt-2.5 border border-slate-200 rounded-lg overflow-hidden bg-slate-50/70">
      <table className="w-full text-[11.5px]">
        <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
          <tr>
            <th className="py-1.5 px-2.5 text-left font-semibold">센서/부품 핀</th>
            <th className="py-1.5 px-2 text-left font-semibold">연결할 곳</th>
            <th className="py-1.5 px-2.5 text-left font-semibold">선 색상</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 bg-white">
          {rows.map((r) => (
            <tr key={`${r.from}-${r.to}`}>
              <td className="py-1.5 px-2.5 font-mono-tabular font-semibold text-slate-900">
                {r.from}
              </td>
              <td className="py-1.5 px-2 font-mono-tabular font-bold text-blue-700">
                {r.to}
                {r.note && (
                  <span className="block font-sans font-normal text-[10.5px] text-slate-500">
                    {r.note}
                  </span>
                )}
              </td>
              <td className="py-1.5 px-2.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: r.colorHex }}
                    aria-hidden="true"
                  />
                  {r.wireColor}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BeginnerWiringGuide({ modularConfig }: BeginnerWiringGuideProps) {
  const [zoneFilter, setZoneFilter] = useState<ZoneFilterId>('all');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [cablePreset, setCablePreset] = useState<CablePresetId>('wearable');

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checkedCount = useMemo(
    () => ALL_STEP_IDS.filter((id) => Boolean(checkedIds[id])).length,
    [checkedIds],
  );

  const activePreset = CABLE_PRESETS[cablePreset];

  const showUno = zoneFilter === 'all' || zoneFilter === 'uno';
  const showExtension = zoneFilter === 'all' || zoneFilter === 'extension';
  const showAtmega = zoneFilter === 'all' || zoneFilter === 'atmega128';

  const cardShellClass = (id: string, accentClass = 'border-slate-200') =>
    `rounded-xl border p-4 transition-colors shadow-xs bg-white ${
      checkedIds[id] ? 'border-emerald-400 bg-emerald-50/30' : accentClass
    }`;

  const renderCheckHeader = (
    id: string,
    stepBadge: string,
    title: string,
    badgeBg = 'bg-slate-900 text-white',
    extraBadge?: string,
  ) => {
    const done = Boolean(checkedIds[id]);
    return (
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
              {stepBadge}
            </span>
            {extraBadge && (
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                {extraBadge}
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-slate-900 leading-snug">{title}</h4>
        </div>
        <button
          type="button"
          onClick={() => toggleChecked(id)}
          aria-pressed={done}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 cursor-pointer ${
            done
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          {done ? (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Circle className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {done ? '연결 완료' : '체크'}
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Progress + Filter + Safety Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Cable className="w-4 h-4 text-blue-600" aria-hidden="true" />
              초보자용 1:1 쉬운 배선 가이드 (모듈별 단독 그림 + 연장 케이블 + 체크리스트)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              복잡한 전체 선을 한 번에 보지 말고, 아래 카드 <strong>하나씩 핀 표와 실물 그림을 보며</strong> 차례대로 연결 후 체크하세요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold font-mono-tabular"
              data-testid="beginner-progress-badge"
            >
              {checkedCount} / {ALL_STEP_IDS.length} 연결 완료
            </span>
            <button
              type="button"
              onClick={() => setCheckedIds({})}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              체크 초기화
            </button>
          </div>
        </div>

        {/* 3 Golden Safety Rules */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-950">
            <strong className="flex items-center gap-1 text-amber-800 mb-0.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              원칙 1. 전원 빼고 배선하기
            </strong>
            USB 케이블과 보드 5V 전원을 모두 뽑은 상태에서 점퍼선을 꽂고, 마지막에 전원을 켜세요.
          </div>
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11.5px] text-rose-950">
            <strong className="flex items-center gap-1 text-rose-800 mb-0.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              원칙 2. +5V끼리는 연결 금지 (GND만 공통!)
            </strong>
            Uno와 ATmega128에 각각 전원을 넣을 때 <strong>GND끼리만 묶고</strong>, 두 보드의 5V 핀끼리는 절대 연결하지 마세요.
          </div>
          <div className="rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-[11.5px] text-sky-950">
            <strong className="flex items-center gap-1 text-sky-800 mb-0.5">
              <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              원칙 3. 업로드선 · ISP 케이블 분리
            </strong>
            Uno 코드 업로드 중엔 <strong>D1(TX)</strong> 선을 잠깐 빼고, ATmega128 통신 중엔 <strong>AVRISP mkII</strong> 케이블을 분리하세요.
          </div>
        </div>

        {/* Zone Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1" role="tablist" aria-label="배선 구역 필터">
          {(
            [
              { id: 'all', label: '전체 보기 (12단계)' },
              { id: 'uno', label: 'A. 헬멧 Arduino Uno (7단계)' },
              { id: 'extension', label: 'B. Uno ↔ ATmega128 연장선 (핵심)' },
              { id: 'atmega128', label: 'C. 관제 ATmega128 + 외부 DHT11 (4단계)' },
            ] as const
          ).map((tab) => {
            const active = zoneFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setZoneFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* ZONE A: ARDUINO UNO R3 HELMET SENSORS (1:1 BEGINNER CARDS)          */}
      {/* =================================================================== */}
      {showUno && (
        <section className="space-y-3" aria-label="A. 헬멧 측 Arduino Uno R3 쉬운 연결">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center">
                A
              </span>
              헬멧 측 Arduino Uno R3 — 부품별 1:1 단독 배선 카드
            </h4>
            <span className="text-[11px] text-slate-500 font-medium">
              녹색 LED(D12) · 후방 초음파 #2(D4/D5) 제거 반영
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* A1: Power Rail */}
            <div className={cardShellClass('uno-power')}>
              {renderCheckHeader('uno-power', 'UNO STEP 1', '브레드보드 전원 레일 (+5V / GND)', 'bg-teal-700 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                센서 여러 개가 5V와 GND를 같이 써야 하므로 브레드보드 양옆 줄(빨강 `+`, 파랑/검정 `-`)을 먼저 만듭니다.
              </p>
              <svg viewBox="0 0 320 78" className="w-full h-20 mt-2 rounded-lg bg-slate-900" role="img" aria-label="브레드보드 5V 및 GND 전원 레일 연결도">
                <rect x="12" y="14" width="96" height="50" rx="6" fill="#0f766e" stroke="#2dd4bf" strokeWidth="1.3" />
                <text x="60" y="34" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">Arduino Uno</text>
                <text x="60" y="51" textAnchor="middle" fill="#ccfbf1" fontSize="9.5" fontFamily="monospace">5V  /  GND</text>
                <line x1="108" y1="27" x2="188" y2="27" stroke="#ef4444" strokeWidth="3" />
                <line x1="108" y1="51" x2="188" y2="51" stroke="#94a3b8" strokeWidth="3" />
                <rect x="188" y="14" width="120" height="50" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
                <line x1="198" y1="27" x2="298" y2="27" stroke="#ef4444" strokeWidth="2.5" />
                <text x="248" y="23" textAnchor="middle" fill="#fca5a5" fontSize="8.8" fontWeight="700">+5V 전원 줄 (빨강)</text>
                <line x1="198" y1="51" x2="298" y2="51" stroke="#60a5fa" strokeWidth="2.5" />
                <text x="248" y="61" textAnchor="middle" fill="#bae6fd" fontSize="8.8" fontWeight="700">GND 접지 줄 (검정)</text>
              </svg>
              <PinTable
                rows={[
                  { from: 'Uno POWER 5V', to: '브레드보드 + 줄', wireColor: '적색', colorHex: '#dc2626' },
                  { from: 'Uno POWER GND', to: '브레드보드 - 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A2: Internal DHT11 (A0) */}
            <div className={cardShellClass('uno-dht', 'border-sky-300')}>
              {renderCheckHeader('uno-dht', 'UNO STEP 2', '헬멧 내부 온습도 — 파란색 DHT11 (A0)', 'bg-sky-700 text-white', 'DHT11 업로드 반영')}
              <p className="text-xs text-slate-600 mt-1.5">
                <strong>D2가 아니라 아날로그 핀 `A0`</strong>에 꽂아야 합니다! (3핀 모듈은 풀업 내장, 4핀 단품만 10kΩ 연결)
              </p>
              <svg viewBox="0 0 320 96" className="w-full h-24 mt-2 rounded-lg bg-slate-900" role="img" aria-label="파란색 DHT11 3핀 및 4핀 핀배열 연결도">
                {/* 3-pin blue PCB DHT11 */}
                <rect x="14" y="12" width="136" height="72" rx="6" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.2" />
                <rect x="24" y="20" width="42" height="36" rx="4" fill="#0284c7" stroke="#bae6fd" />
                <text x="45" y="41" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">DHT11</text>
                <text x="108" y="25" textAnchor="middle" fill="#e0f2fe" fontSize="8.5" fontWeight="700">3핀 모듈일 때</text>
                <text x="76" y="42" fill="#fca5a5" fontSize="8.6" fontFamily="monospace">+ (VCC)→5V</text>
                <text x="76" y="56" fill="#86efac" fontSize="8.6" fontFamily="monospace">OUT(S) →A0</text>
                <text x="76" y="70" fill="#cbd5e1" fontSize="8.6" fontFamily="monospace">- (GND)→GND</text>

                {/* 4-pin bare DHT11 */}
                <rect x="164" y="12" width="142" height="72" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
                <text x="235" y="25" textAnchor="middle" fill="#fde68a" fontSize="8.5" fontWeight="700">4핀 단품(앞면 격자 기준)</text>
                <text x="174" y="40" fill="#fca5a5" fontSize="8.5" fontFamily="monospace">1번(왼): VCC → +5V</text>
                <text x="174" y="53" fill="#86efac" fontSize="8.5" fontFamily="monospace">2번: DATA → A0 (+10kΩ→5V)</text>
                <text x="174" y="66" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">3번: NC (연결 안 함)</text>
                <text x="174" y="79" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">4번(오): GND → GND</text>
              </svg>
              <PinTable
                rows={[
                  { from: 'DHT11 VCC(+)', to: '+5V 전원 줄', wireColor: '적색', colorHex: '#dc2626' },
                  { from: 'DHT11 DATA', to: 'Uno A0', wireColor: '녹색', colorHex: '#16a34a', note: '4핀 단품이면 DATA↔5V 10kΩ 추가' },
                  { from: 'DHT11 GND(-)', to: 'GND 접지 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A3: HC-SR04 #1 */}
            <div className={cardShellClass('uno-sonic')}>
              {renderCheckHeader('uno-sonic', 'UNO STEP 3', '상단 낙하물 초음파 HC-SR04 #1', 'bg-blue-700 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                정수리에 1개만 장착합니다. (`D4/D5` 후방 초음파 #2는 제거되어 연결하지 않습니다.)
              </p>
              <svg viewBox="0 0 320 86" className="w-full h-22 mt-2 rounded-lg bg-slate-900" role="img" aria-label="HC-SR04 초음파 센서 정면 4핀 배열">
                <rect x="18" y="12" width="128" height="58" rx="6" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1.2" />
                <circle cx="52" cy="36" r="16" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
                <circle cx="52" cy="36" r="8" fill="#0f172a" />
                <circle cx="112" cy="36" r="16" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
                <circle cx="112" cy="36" r="8" fill="#0f172a" />
                <text x="82" y="64" textAnchor="middle" fill="#ffffff" fontSize="8.3" fontWeight="700">HC-SR04 앞면 (1~4핀)</text>
                <text x="160" y="25" fill="#fca5a5" fontSize="9.3" fontFamily="monospace">1. VCC  ──→ +5V</text>
                <text x="160" y="42" fill="#fde047" fontSize="9.3" fontFamily="monospace">2. TRIG ──→ Uno D2</text>
                <text x="160" y="59" fill="#93c5fd" fontSize="9.3" fontFamily="monospace">3. ECHO ──→ Uno D3</text>
                <text x="160" y="76" fill="#cbd5e1" fontSize="9.3" fontFamily="monospace">4. GND  ──→ GND</text>
              </svg>
              <PinTable
                rows={[
                  { from: 'HC-SR04 VCC', to: '+5V 전원 줄', wireColor: '적색', colorHex: '#dc2626' },
                  { from: 'HC-SR04 TRIG', to: 'Uno D2', wireColor: '황색', colorHex: '#ca8a04' },
                  { from: 'HC-SR04 ECHO', to: 'Uno D3', wireColor: '청색', colorHex: '#2563eb' },
                  { from: 'HC-SR04 GND', to: 'GND 접지 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A4: 5-Way Tactile Switches with Anti-Mistake Diagonal Diagram */}
            <div className={cardShellClass('uno-tact', 'border-rose-300')}>
              {renderCheckHeader('uno-tact', 'UNO STEP 4 ★중요', '5방향 충격 택트 스위치 (D6~D10)', 'bg-rose-700 text-white', '오결선 주의!')}
              <p className="text-xs text-slate-600 mt-1.5">
                4핀 택트 스위치는 <strong>반드시 대각선 2다리</strong>에 꽂으세요! 붙어 있는 2다리에 꽂으면 안 눌러도 계속 눌린 상태가 됩니다.
              </p>
              <svg viewBox="0 0 320 96" className="w-full h-24 mt-2 rounded-lg bg-slate-900" role="img" aria-label="4핀 택트 스위치 대각선 올바른 결선과 쇼트 오결선 비교">
                {/* Correct Diagonal */}
                <rect x="12" y="10" width="142" height="76" rx="6" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
                <text x="83" y="25" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="700">O 올바름 (대각선 2다리)</text>
                <rect x="58" y="34" width="48" height="34" rx="4" fill="#1e293b" stroke="#94a3b8" />
                <circle cx="82" cy="51" r="9" fill="#3b82f6" />
                {/* Internal bridge line */}
                <line x1="50" y1="40" x2="114" y2="40" stroke="#64748b" strokeWidth="1.2" strokeDasharray="2 2" />
                <line x1="50" y1="62" x2="114" y2="62" stroke="#64748b" strokeWidth="1.2" strokeDasharray="2 2" />
                <circle cx="48" cy="40" r="4.5" fill="#fde047" />
                <circle cx="116" cy="62" r="4.5" fill="#94a3b8" />
                <text x="32" y="44" textAnchor="end" fill="#fde047" fontSize="8.5" fontWeight="700">D6~10</text>
                <text x="124" y="65" fill="#e2e8f0" fontSize="8.5" fontWeight="700">GND</text>
                <text x="83" y="81" textAnchor="middle" fill="#a7f3d0" fontSize="8">누를 때만 LOW 연결!</text>

                {/* Wrong Same-Side */}
                <rect x="166" y="10" width="142" height="76" rx="6" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.3" />
                <text x="237" y="25" textAnchor="middle" fill="#fecaca" fontSize="9" fontWeight="700">X 잘못됨 (항상 눌림!)</text>
                <rect x="213" y="34" width="48" height="34" rx="4" fill="#1e293b" stroke="#94a3b8" />
                <circle cx="237" cy="51" r="9" fill="#f59e0b" />
                <line x1="205" y1="40" x2="269" y2="40" stroke="#f87171" strokeWidth="2.4" />
                <circle cx="203" cy="40" r="4.5" fill="#fca5a5" />
                <circle cx="271" cy="40" r="4.5" fill="#fca5a5" />
                <text x="195" y="43" textAnchor="end" fill="#fecaca" fontSize="8.3">D7</text>
                <text x="278" y="43" fill="#fecaca" fontSize="8.3">GND</text>
                <text x="237" y="81" textAnchor="middle" fill="#fecaca" fontSize="8">내부 직결 → LED 계속 깜빡</text>
              </svg>
              <PinTable
                rows={[
                  { from: 'SW1~SW5 한쪽', to: 'D6(앞) · D7(뒤) · D8(우) · D9(좌) · D10(상)', wireColor: '청색', colorHex: '#2563eb' },
                  { from: 'SW1~SW5 대각선 반대편', to: '모두 GND 접지 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A5: Single Front Red LED (D11) */}
            <div className={cardShellClass('uno-led')}>
              {renderCheckHeader('uno-led', 'UNO STEP 5', '전면 단일 적색 경고 LED (D11)', 'bg-red-700 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                기존 녹색 LED(D12)는 제거했습니다. 빨간 LED 1개만 <strong>220Ω 저항</strong>과 직렬로 `D11`에 꽂으세요.
              </p>
              <svg viewBox="0 0 320 78" className="w-full h-20 mt-2 rounded-lg bg-slate-900" role="img" aria-label="빨간색 LED 긴다리 저항 연결 극성도">
                <rect x="14" y="24" width="52" height="30" rx="5" fill="#1e293b" stroke="#64748b" />
                <text x="40" y="43" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">D11</text>
                <line x1="66" y1="39" x2="98" y2="39" stroke="#ef4444" strokeWidth="2.5" />
                <rect x="98" y="29" width="54" height="20" rx="4" fill="#d97706" stroke="#fde68a" />
                <text x="125" y="43" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">220Ω</text>
                <line x1="152" y1="39" x2="188" y2="39" stroke="#ef4444" strokeWidth="2.5" />
                <circle cx="204" cy="39" r="13" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.5" />
                <text x="204" y="43" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">LED</text>
                <text x="176" y="22" textAnchor="middle" fill="#fca5a5" fontSize="8.5" fontWeight="700">긴다리(+)</text>
                <text x="238" y="22" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="700">짧은다리(-)</text>
                <line x1="217" y1="39" x2="262" y2="39" stroke="#94a3b8" strokeWidth="2.5" />
                <rect x="262" y="24" width="44" height="30" rx="5" fill="#1e293b" stroke="#64748b" />
                <text x="284" y="43" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">GND</text>
              </svg>
              <PinTable
                rows={[
                  { from: 'LED 긴 다리(+)', to: '220Ω 저항 → Uno D11', wireColor: '적색', colorHex: '#dc2626' },
                  { from: 'LED 짧은 다리(-)', to: 'GND 접지 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A6: Buzzer (D13) */}
            <div className={cardShellClass('uno-buzzer')}>
              {renderCheckHeader('uno-buzzer', 'UNO STEP 6', '경보 부저 (D13)', 'bg-amber-700 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                윗면 <strong>`+` 표시(긴 다리)</strong>를 `D13`에 꽂으세요. <em>"탁탁탁" 소리만 작게 나면 극성 반전·큰 저항·수동 부저인지 확인하세요!</em>
              </p>
              <svg viewBox="0 0 320 78" className="w-full h-20 mt-2 rounded-lg bg-slate-900" role="img" aria-label="능동 부저 D13 및 GND 연결 극성도">
                <rect x="14" y="24" width="54" height="30" rx="5" fill="#1e293b" stroke="#64748b" />
                <text x="41" y="43" textAnchor="middle" fill="#fde047" fontSize="10" fontWeight="700">D13</text>
                <line x1="68" y1="39" x2="122" y2="39" stroke="#eab308" strokeWidth="2.8" />
                <text x="95" y="29" textAnchor="middle" fill="#fde047" fontSize="8.8" fontWeight="700">긴다리(+)</text>
                <circle cx="158" cy="39" r="22" fill="#0f172a" stroke="#eab308" strokeWidth="2" />
                <circle cx="158" cy="39" r="5" fill="#475569" />
                <text x="143" y="43" fill="#fde047" fontSize="11" fontWeight="800">+</text>
                <text x="169" y="43" fill="#cbd5e1" fontSize="11" fontWeight="800">-</text>
                <line x1="180" y1="39" x2="254" y2="39" stroke="#94a3b8" strokeWidth="2.8" />
                <text x="217" y="29" textAnchor="middle" fill="#cbd5e1" fontSize="8.8" fontWeight="700">짧은다리(-)</text>
                <rect x="254" y="24" width="52" height="30" rx="5" fill="#1e293b" stroke="#64748b" />
                <text x="280" y="43" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">GND</text>
              </svg>
              <PinTable
                rows={[
                  { from: '부저 (+) 긴 다리', to: 'Uno D13', wireColor: '황색', colorHex: '#ca8a04', note: '큰 저항 직렬 연결 시 소리 약해짐' },
                  { from: '부저 (-) 짧은 다리', to: 'GND 접지 줄', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* A7: Optional MQ-2 & KY-037 */}
            <div className={`${cardShellClass('uno-opt')} md:col-span-2 xl:col-span-3`}>
              {renderCheckHeader(
                'uno-opt',
                'UNO STEP 7 (선택)',
                '확장 센서 슬롯 — MQ-2 유해가스 (A1) · KY-037 소음 (A2)',
                'bg-slate-700 text-white',
                modularConfig.includeMq2 || modularConfig.includeKy037 ? '현재 활성화됨' : '미사용 시 건너뛰기 가능',
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                <div className={`rounded-lg border p-2.5 ${modularConfig.includeMq2 ? 'border-orange-300 bg-orange-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>MQ-2 가스 센서 (A1)</span>
                    <span className={modularConfig.includeMq2 ? 'text-orange-700' : 'text-slate-500'}>
                      {modularConfig.includeMq2 ? '장착 선택됨' : '미선택'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 font-mono-tabular">
                    VCC → +5V | GND → GND | <strong>A0 → Uno A1</strong> (펌웨어 상단 ENABLE_MQ2 1로 전환)
                  </p>
                </div>
                <div className={`rounded-lg border p-2.5 ${modularConfig.includeKy037 ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>KY-037 소음 센서 (A2)</span>
                    <span className={modularConfig.includeKy037 ? 'text-teal-700' : 'text-slate-500'}>
                      {modularConfig.includeKy037 ? '장착 선택됨' : '미선택'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 font-mono-tabular">
                    + → +5V | G → GND | <strong>A0 → Uno A2</strong> (LM393 비교기 감도 가변저항)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* ZONE B: UNO R3 <-> ATMEGA128 EXTENSION CABLE DIAGRAM                */}
      {/* =================================================================== */}
      {showExtension && (
        <section
          className="bg-white border-2 border-violet-300 rounded-xl p-5 shadow-xs space-y-4"
          aria-label="B. Arduino Uno R3와 ATmega128 통신선 연장 회로도"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-violet-700 text-white">
                  B. 보드 간 연장 통신선 (핵심)
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-900">
                  {activePreset.badgeText}
                </span>
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Arduino Uno R3 ↔ ATmega128 (TPK-128V2.4) 유선 연장 연결도
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                헬멧과 관제 보드 사이를 <strong>2가닥(TX + GND)</strong> 또는 <strong>3가닥(TX + RX + GND)</strong>으로 연장해 실시간 통신합니다. 거리 버튼을 눌러 권장 배선을 확인하세요.
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleChecked('ext-uart')}
              aria-pressed={Boolean(checkedIds['ext-uart'])}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                checkedIds['ext-uart']
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100'
              }`}
            >
              {checkedIds['ext-uart'] ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Circle className="w-4 h-4" aria-hidden="true" />
              )}
              {checkedIds['ext-uart'] ? '연장선 연결 완료' : '연장선 연결 체크'}
            </button>
          </div>

          {/* Distance / Cable Preset Selector */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="통신선 연장 거리 선택">
            {(Object.keys(CABLE_PRESETS) as CablePresetId[]).map((presetKey) => {
              const p = CABLE_PRESETS[presetKey];
              const active = cablePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCablePreset(presetKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-700 text-white border-violet-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p.tabLabel}
                </button>
              );
            })}
          </div>

          {/* Full-Width Extension Cable SVG */}
          <div className="rounded-xl border border-slate-200 bg-slate-950 p-3 overflow-x-auto">
            <svg
              viewBox="0 0 1160 330"
              className="w-full min-w-[780px] h-auto select-none"
              role="img"
              aria-label="Arduino Uno R3와 ATmega128 TPK-128V2.4 사이 UART0 연장 케이블 결선도"
            >
              <rect x="0" y="0" width="1160" height="330" rx="10" fill="#020617" />

              {/* Left Box: Arduino Uno R3 */}
              <rect x="24" y="28" width="265" height="274" rx="10" fill="#0f766e" stroke="#2dd4bf" strokeWidth="2" />
              <text x="156" y="54" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="800">
                헬멧 Arduino Uno R3
              </text>
              <text x="156" y="72" textAnchor="middle" fill="#99f6e4" fontSize="10.5" fontFamily="monospace">
                USB 또는 5V 배터리 단독 전원
              </text>

              {/* Uno pins */}
              <rect x="44" y="96" width="225" height="34" rx="6" fill="#134e4a" stroke="#a78bfa" strokeWidth="1.5" />
              <text x="56" y="117" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="monospace">
                D1 (TX → 송신 필수)
              </text>
              <circle cx="289" cy="113" r="6" fill="#a855f7" stroke="#ffffff" strokeWidth="1.5" />

              <rect x="44" y="144" width="225" height="34" rx="6" fill="#134e4a" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x="56" y="165" fill="#cffafe" fontSize="11.5" fontWeight="700" fontFamily="monospace">
                D0 (RX ← 선택 확장)
              </text>
              <circle cx="289" cy="161" r="6" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

              <rect x="44" y="192" width="225" height="34" rx="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
              <text x="56" y="213" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="monospace">
                GND (공통 기준 접지 필수!)
              </text>
              <circle cx="289" cy="209" r="6" fill="#475569" stroke="#ffffff" strokeWidth="1.5" />

              <rect x="44" y="242" width="225" height="36" rx="6" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
              <text x="56" y="264" fill="#fecaca" fontSize="11" fontWeight="700" fontFamily="monospace">
                5V 전원핀 (연결 금지!)
              </text>
              <circle cx="289" cy="260" r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="1.5" />

              {/* Middle Zone: Extension Cable Harness */}
              <rect x="338" y="34" width="484" height="262" rx="10" fill="#0f172a" stroke="#6366f1" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x="580" y="58" textAnchor="middle" fill="#c4b5fd" fontSize="13" fontWeight="800">
                연장 통신 하네스 · {activePreset.distanceText} ({activePreset.baudNote})
              </text>
              <text x="580" y="77" textAnchor="middle" fill="#94a3b8" fontSize="10.5">
                {activePreset.cableSpec}
              </text>

              {/* Wire 1: TX -> 330ohm -> Connector -> PE0 */}
              <line x1="295" y1="113" x2="380" y2="113" stroke="#a855f7" strokeWidth="3.5" />
              {/* 330 ohm inline safety resistor */}
              <rect x="380" y="99" width="76" height="28" rx="5" fill="#b45309" stroke="#fde68a" strokeWidth="1.4" />
              <text x="418" y="117" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="800">
                330Ω 보호
              </text>
              <line x1="456" y1="113" x2="544" y2="113" stroke="#a855f7" strokeWidth="3.5" />
              {/* Detachable 2-pin/3-pin Connector Block */}
              <rect x="544" y="92" width="122" height="136" rx="8" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.8" />
              <text x="605" y="132" textAnchor="middle" fill="#fde047" fontSize="10.5" fontWeight="800">
                착탈 커넥터
              </text>
              <text x="605" y="148" textAnchor="middle" fill="#e2e8f0" fontSize="9.2">
                (업로드 시 분리)
              </text>
              <text x="605" y="178" textAnchor="middle" fill="#bae6fd" fontSize="9.5" fontFamily="monospace">
                TX ↔ GND 꼬임선
              </text>
              <text x="605" y="198" textAnchor="middle" fill="#94a3b8" fontSize="8.8">
                노이즈 억제 연선
              </text>

              <line x1="666" y1="113" x2="865" y2="113" stroke="#a855f7" strokeWidth="3.5" />
              <text x="765" y="102" textAnchor="middle" fill="#e9d5ff" fontSize="10" fontWeight="700" fontFamily="monospace">
                보라선: D1(TX) → PE0(RXD0)
              </text>

              {/* Wire 2: Optional RX */}
              <line x1="295" y1="161" x2="544" y2="161" stroke="#06b6d4" strokeWidth="2.4" strokeDasharray="6 4" />
              <line x1="666" y1="161" x2="865" y2="161" stroke="#06b6d4" strokeWidth="2.4" strokeDasharray="6 4" />
              <text x="765" y="152" textAnchor="middle" fill="#a5f3fc" fontSize="9.5" fontFamily="monospace">
                청록선(선택): D0 ← PE1(TXD0)
              </text>

              {/* Wire 3: Mandatory Common GND */}
              <line x1="295" y1="209" x2="544" y2="209" stroke="#cbd5e1" strokeWidth="4" />
              <line x1="666" y1="209" x2="865" y2="209" stroke="#cbd5e1" strokeWidth="4" />
              <text x="420" y="200" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700" fontFamily="monospace">
                검정선: GND ↔ J33 GND (필수!)
              </text>

              {/* Wire 4: 5V DO NOT CONNECT Warning */}
              <line x1="295" y1="260" x2="865" y2="260" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 6" />
              <rect x="408" y="246" width="344" height="28" rx="6" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
              <text x="580" y="264" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="800">
                ✕ 각자 전원(USB/어댑터) 사용 시 +5V끼리 연결 금지!
              </text>

              {/* Right Box: ATmega128 TPK-128V2.4 */}
              <rect x="871" y="28" width="265" height="274" rx="10" fill="#0b3b82" stroke="#60a5fa" strokeWidth="2" />
              <text x="1003" y="54" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="800">
                관제 보드 ATmega128
              </text>
              <text x="1003" y="72" textAnchor="middle" fill="#bae6fd" fontSize="10.5" fontFamily="monospace">
                TPK-128V2.4 · 14.7456MHz (J15)
              </text>

              <circle cx="871" cy="113" r="6" fill="#a855f7" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="888" y="96" width="232" height="34" rx="6" fill="#172554" stroke="#a78bfa" strokeWidth="1.5" />
              <text x="900" y="117" fill="#ffffff" fontSize="11.2" fontWeight="700" fontFamily="monospace">
                J15 → PE0 (RXD0 · 맨 왼쪽)
              </text>

              <circle cx="871" cy="161" r="6" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="888" y="144" width="232" height="34" rx="6" fill="#172554" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x="900" y="165" fill="#cffafe" fontSize="11.2" fontWeight="700" fontFamily="monospace">
                J15 → PE1 (TXD0 · 선택)
              </text>

              <circle cx="871" cy="209" r="6" fill="#475569" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="888" y="192" width="232" height="34" rx="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
              <text x="900" y="213" fill="#ffffff" fontSize="11.2" fontWeight="700" fontFamily="monospace">
                J33 또는 J17 상단 GND
              </text>

              <circle cx="871" cy="260" r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="888" y="242" width="232" height="36" rx="6" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
              <text x="900" y="264" fill="#fecaca" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                5V OUT (별도 어댑터/USB)
              </text>
            </svg>
          </div>

          {/* Practical Extension Wiring Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <h5 className="text-xs font-bold text-slate-900 mb-1">
                연장 케이블 1:1 핀 연결표 (이 2~3가닥만 연장하면 됩니다!)
              </h5>
              <PinTable
                rows={[
                  {
                    from: 'Uno D1 (TX)',
                    to: '→ (330Ω 저항) → J15 PE0',
                    wireColor: '보라색',
                    colorHex: '#7c3aed',
                    note: '필수! J21(MAX232)이 아닌 중앙 MCU 아래 J15 PE0에 직결',
                  },
                  {
                    from: 'Uno GND',
                    to: '↔ TPK-128V2.4 J33 GND',
                    wireColor: '흑색',
                    colorHex: '#0f172a',
                    note: '필수! TX선과 서로 꼬아(트위스트) 배선하면 노이즈에 매우 강함',
                  },
                  {
                    from: 'Uno D0 (RX)',
                    to: '← J15 PE1 (TXD0)',
                    wireColor: '청록색',
                    colorHex: '#0891b2',
                    note: '선택(향후 양방향 제어용). 현재 단방향 경보 전송엔 2선만으로 충분',
                  },
                ]}
              />
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 space-y-2 text-xs text-slate-700">
              <h5 className="font-bold text-violet-950 flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-violet-700" aria-hidden="true" />
                실제 1~3m 연장선 만들 때 실전 팁 ({activePreset.tabLabel})
              </h5>
              <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
                <li>
                  <strong>케이블 재료</strong>: 못 쓰는 LAN선(Cat5/6) 속의 <strong>꼬인 1쌍(주황+주황흰색)</strong>을 잘라 쓰면 이미 촘촘히 꼬여 있어 2~3m도 신호가 아주 깨끗합니다.
                </li>
                <li>
                  <strong>보호 설정</strong>: {activePreset.protectionText}. {activePreset.noiseTip}.
                </li>
                <li>
                  <strong>주의 (ISP 분리)</strong>: ATmega128은 <strong>AVRISP mkII의 PDI 핀이 `PE0`과 겹칩니다</strong>. 통신 테스트 시에는 ISP 케이블을 보드에서 꼭 뽑아 주세요!
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* ZONE C: ATMEGA128 TPK-128V2.4 BOARD & EXTERNAL DHT11                */}
      {/* =================================================================== */}
      {showAtmega && (
        <section className="space-y-3" aria-label="C. 중앙 관제 보드 ATmega128 및 외부 온습도 센서 연결">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-[#0f3b78] text-white text-xs font-bold inline-flex items-center justify-center">
                C
              </span>
              중앙 관제 보드 ATmega128 (TPK-128V2.4) — 외부 온습도 & 보드 점퍼 1:1 연결
            </h4>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              ✓ 외부 기준 온습도(PF1) 펌웨어 + 회로도 반영 완료
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* C1: Highlighted External DHT11 (J14 PF1) */}
            <div className={cardShellClass('tpk-dht', 'border-2 border-emerald-400')}>
              {renderCheckHeader(
                'tpk-dht',
                'ATMEGA STEP 1 ★추가완료',
                '외부 기준 온습도 — 파란색 DHT11 (J14 PF1)',
                'bg-emerald-700 text-white',
                '열사병 비교 기준(HI_out)',
              )}
              <p className="text-xs text-slate-700 mt-1.5 flex items-start gap-1.5">
                <Thermometer className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>네, ATmega128 보드에도 온습도 센서가 추가되어 있습니다!</strong> 방금 업로드한 <code>main.c</code>가 <strong><code>J14</code> 헤더의 <code>PF1</code> 핀(Timer3)</strong>으로 외부 현장 온습도(<code>HI_out</code>)를 읽어 헬멧 내부와 비교합니다.
                </span>
              </p>

              <svg viewBox="0 0 380 100" className="w-full h-24 mt-2.5 rounded-lg bg-slate-900" role="img" aria-label="ATmega128 TPK-128V2.4 J14 PF1 외부 DHT11 연결도">
                <rect x="12" y="14" width="128" height="72" rx="6" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.4" />
                <rect x="22" y="24" width="38" height="36" rx="4" fill="#0284c7" stroke="#bae6fd" />
                <text x="41" y="45" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700">DHT11</text>
                <text x="100" y="34" fill="#fca5a5" fontSize="9.2" fontFamily="monospace">VCC(+)</text>
                <text x="100" y="54" fill="#86efac" fontSize="9.2" fontFamily="monospace">DATA</text>
                <text x="100" y="74" fill="#cbd5e1" fontSize="9.2" fontFamily="monospace">GND(-)</text>

                <line x1="140" y1="30" x2="212" y2="30" stroke="#ef4444" strokeWidth="2.6" />
                <line x1="140" y1="50" x2="212" y2="50" stroke="#22c55e" strokeWidth="3" />
                <line x1="140" y1="70" x2="212" y2="70" stroke="#94a3b8" strokeWidth="2.6" />

                <rect x="212" y="14" width="156" height="72" rx="6" fill="#0b3b82" stroke="#60a5fa" strokeWidth="1.4" />
                <text x="290" y="28" textAnchor="middle" fill="#bae6fd" fontSize="8.8" fontWeight="700">TPK-128V2.4 실물 헤더</text>
                <text x="224" y="44" fill="#fca5a5" fontSize="9.2" fontFamily="monospace">J11 · J15 5V OUT</text>
                <text x="224" y="59" fill="#86efac" fontSize="9.6" fontWeight="800" fontFamily="monospace">J14 → PF1 (2번째 핀!)</text>
                <text x="224" y="74" fill="#cbd5e1" fontSize="9.2" fontFamily="monospace">J33 GND (접지)</text>
              </svg>

              <PinTable
                rows={[
                  { from: '외부 DHT11 VCC', to: 'TPK 보드 5V OUT (J11 등)', wireColor: '적색', colorHex: '#dc2626' },
                  {
                    from: '외부 DHT11 DATA',
                    to: 'J14 헤더 PF1 (두 번째 핀)',
                    wireColor: '녹색',
                    colorHex: '#16a34a',
                    note: '4핀 단품이면 DATA↔5V 10kΩ 연결 · PF4~7 JTAG는 미사용',
                  },
                  { from: '외부 DHT11 GND', to: 'J33 GND', wireColor: '흑색', colorHex: '#0f172a' },
                ]}
              />
            </div>

            {/* C2: 16x2 Blue LCD */}
            <div className={cardShellClass('tpk-lcd')}>
              {renderCheckHeader('tpk-lcd', 'ATMEGA STEP 2', '16×2 블루 LCD (J18 · J19 → J28 · J27)', 'bg-[#0f3b78] text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                TPK-128V2.4 보드 상단 LCD용 포트 점퍼 2묶음을 그대로 1:1 연결합니다. 글자가 흐리면 파란 사각 <strong>`VR5`</strong> 가변저항을 돌리세요.
              </p>
              <PinTable
                rows={[
                  { from: 'J18 (PA0~PA7 · 8핀)', to: 'J28 (LCD DB0~DB7)', wireColor: '청색', colorHex: '#2563eb', note: '8비트 병렬 데이터 버스' },
                  { from: 'J19 (PC0, PC1, PC2)', to: 'J27 (RS, R/W, E)', wireColor: '청색', colorHex: '#2563eb', note: 'PC0=RS, PC1=RW, PC2=E' },
                ]}
              />
            </div>

            {/* C3: 8x Green Worker LEDs */}
            <div className={cardShellClass('tpk-led')}>
              {renderCheckHeader('tpk-led', 'ATMEGA STEP 3', '작업자 8명 녹색 LED (J20 → J29)', 'bg-emerald-800 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                LCD와 포트 충돌을 막기 위해 `PORTD`로 분리된 8개 작업자 상태 LED입니다. (정상 점등, 위험 시 해당 작업자 LED 점멸)
              </p>
              <PinTable
                rows={[
                  { from: 'J20 (PD0~PD7 · 8핀)', to: 'J29 (Y0~Y7 · D6~D13 LED)', wireColor: '녹색', colorHex: '#16a34a', note: '0(LOW)일 때 LED가 켜지는 Active Low 회로' },
                ]}
              />
            </div>

            {/* C4: 4-Digit FND + Buzzer + Buttons + Optional Red LED */}
            <div className={cardShellClass('tpk-fnd-ctrl')}>
              {renderCheckHeader('tpk-fnd-ctrl', 'ATMEGA STEP 4', '4자리 FND · 온보드 부저 · 버튼 X4~X7', 'bg-slate-800 text-white')}
              <p className="text-xs text-slate-600 mt-1.5">
                4자리 숫자표시기(FND), 온보드 부저(`J32`), 인터럽트 버튼(`X4~X7`)을 연결합니다.
              </p>
              <PinTable
                rows={[
                  { from: 'J16 (PB0~PB7 · 8핀)', to: 'J31 (7-SEG a~p)', wireColor: '적색', colorHex: '#dc2626' },
                  { from: 'J17 (PG0~PG3 · 4핀)', to: 'J30 (TR0~TR3 자리 선택)', wireColor: '주황', colorHex: '#ea580c' },
                  { from: 'J15 (PE3)', to: 'J32 (BUZZER)', wireColor: '황색', colorHex: '#ca8a04', note: '온보드 부저 출력' },
                  { from: 'J4 (X4~X7 · 4핀)', to: 'J15 (PE4~PE7 · INT4~7)', wireColor: '황색', colorHex: '#ca8a04', note: 'X4:FND모드, X5:작업자, X6:음소거, X7:로그' },
                  { from: '(선택) J14 PF2', to: '330Ω → 외부 적색 LED(+) → GND', wireColor: '적색', colorHex: '#dc2626', note: '관제실 대형 적색 경보등 확장 시' },
                ]}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
