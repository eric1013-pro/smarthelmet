import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Cpu,
  Lightbulb,
  Monitor,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Users,
  Volume2,
} from 'lucide-react';
import {
  FND_IDEAS,
  type Atmega128BoardOutput,
  type AtmegaScenarioId,
  type FndDisplayMode,
  type ImpactDirectionId,
  type LedRoleMode,
} from '../engineering/atmega128Board';

interface Atmega128ControlPanelProps {
  boardState: Atmega128BoardOutput;
  activeWorkerId: number;
  onSelectWorker: (workerId: number) => void;
  fndMode: FndDisplayMode;
  onSelectFndMode: (mode: FndDisplayMode) => void;
  scenario: AtmegaScenarioId;
  onSelectScenario: (scenario: AtmegaScenarioId) => void;
  impactDirection?: ImpactDirectionId;
  onSelectImpactDirection?: (dir: ImpactDirectionId) => void;
  ledRoleMode?: LedRoleMode;
  onChangeLedRoleMode?: (mode: LedRoleMode) => void;
  offlineWorkers: number[];
  onToggleOfflineWorker: (workerId: number) => void;
  onToggleSingleOrAllFleet?: () => void;
  blinkOn: boolean;
}

function playBuzzerPreviewSound(kind: 'siren119' | 'falling' | 'heat') {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const t0 = ctx.currentTime;

    if (kind === 'siren119') {
      // 119 Siren: 1950Hz <-> 1350Hz alternating 4 cycles
      [1950, 1350, 1950, 1350].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t0 + idx * 0.28);
        gain.gain.setValueAtTime(0.06, t0 + idx * 0.28);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + (idx + 1) * 0.28 - 0.01);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + idx * 0.28);
        osc.stop(t0 + (idx + 1) * 0.28);
      });
      window.setTimeout(() => void ctx.close(), 1400);
    } else if (kind === 'heat') {
      // Piercing heatstroke warning: 3650Hz <-> 4150Hz rapid 45ms shrill warble
      for (let i = 0; i < 18; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(i % 2 === 0 ? 4150 : 3650, t0 + i * 0.045);
        gain.gain.setValueAtTime(0.055, t0 + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + (i + 1) * 0.045 - 0.005);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + i * 0.045);
        osc.stop(t0 + (i + 1) * 0.045);
      }
      window.setTimeout(() => void ctx.close(), 1100);
    } else {
      // Falling warning: 2900Hz 3-pulse rapid staccato
      [0, 0.16, 0.32, 0.58, 0.74, 0.90].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2900, t0 + offset);
        gain.gain.setValueAtTime(0.06, t0 + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + offset + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + offset);
        osc.stop(t0 + offset + 0.09);
      });
      window.setTimeout(() => void ctx.close(), 1300);
    }
  } catch {
    // Ignore autoplay restriction errors in headless environments
  }
}

const QUICK_SCENARIOS: ReadonlyArray<{ id: AtmegaScenarioId; label: string; danger?: boolean }> = [
  { id: 'safe', label: '정상 (SAFE)' },
  { id: 'falling', label: '낙하물', danger: true },
  { id: 'impact', label: '충격', danger: true },
  { id: 'heat', label: '체감온도 +3°C' },
  { id: 'uartErr', label: 'UART 오류', danger: true },
  { id: 'gas', label: '유해가스 (MQ-2)' },
];

export function Atmega128ControlPanel({
  boardState,
  activeWorkerId,
  onSelectWorker,
  fndMode,
  onSelectFndMode,
  scenario,
  onSelectScenario,
  impactDirection = 1,
  onSelectImpactDirection,
  ledRoleMode = boardState.ledRoleMode ?? 'worker_fleet',
  onChangeLedRoleMode,
  offlineWorkers,
  onToggleOfflineWorker,
  onToggleSingleOrAllFleet,
  blinkOn,
}: Atmega128ControlPanelProps) {
  const topRowLeds = boardState.workerLeds.filter((l) => l.row === 0);
  const bottomRowLeds = boardState.workerLeds.filter((l) => l.row === 1);
  const topRowChannels = boardState.channelLeds.filter((c) => c.row === 0);
  const bottomRowChannels = boardState.channelLeds.filter((c) => c.row === 1);
  const isSingleHelmetMode = offlineWorkers.length > 0;
  const [autoDemo, setAutoDemo] = useState(false);

  const activeChannel = boardState.channelLeds.find(
    (c) => c.state === 'BLINK_FAST' || c.state === 'BLINK_SLOW',
  ) ?? boardState.channelLeds.find((c) => c.channelId === 7);

  useEffect(() => {
    if (!autoDemo) return;
    const steps: Array<{
      scenario: AtmegaScenarioId;
      worker: number;
      fndMode: FndDisplayMode;
      dir?: ImpactDirectionId;
    }> = [
      { scenario: 'safe', worker: 3, fndMode: 'worker_code' },
      { scenario: 'falling', worker: 3, fndMode: 'distance' },
      { scenario: 'impact', worker: 3, fndMode: 'worker_code', dir: 3 },
      { scenario: 'impact', worker: 3, fndMode: 'golden_time', dir: 1 },
      { scenario: 'heat', worker: 3, fndMode: 'head_temp' },
      { scenario: 'gas', worker: 3, fndMode: 'worker_code' },
    ];
    let idx = 0;
    const id = window.setInterval(() => {
      idx = (idx + 1) % steps.length;
      const st = steps[idx];
      if (st.dir && onSelectImpactDirection) {
        onSelectImpactDirection(st.dir);
      } else {
        onSelectScenario(st.scenario);
      }
      onSelectWorker(st.worker);
      onSelectFndMode(st.fndMode);
    }, 2600);
    return () => window.clearInterval(id);
  }, [autoDemo, onSelectScenario, onSelectWorker, onSelectFndMode, onSelectImpactDirection]);

  const handleCycleFndButtonX4 = () => {
    const idx = FND_IDEAS.findIndex((i) => i.id === fndMode);
    const next = FND_IDEAS[(idx + 1) % FND_IDEAS.length];
    onSelectFndMode(next.id);
  };

  const w2 = String(activeWorkerId).padStart(2, '0');
  const activeBit = activeWorkerId - 1;

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
      data-testid="atmega128-control-panel"
    >
      {/* Header Strip matching TPK-128V2.4 Royal Blue PCB */}
      <div className="bg-[#0f3b78] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4 text-sky-200" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">
              ATmega128 (TPK-128V2.4) 중앙 관제 보드 실물 동작 시뮬레이터
            </h3>
            <p className="text-[11px] text-sky-200 font-mono-tabular">
              X1 14.7456MHz (UART 0.0% 오차) · 1602A 블루 LCD · 4-Digit 7-Seg (U6) · 녹색 LED 8개 (D6~D13 / Y0~Y7)
            </p>
          </div>
        </div>

        {/* Quick Scenario Triggers + Auto Demo Cycle */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="관제 보드 테스트 시나리오">
          <button
            type="button"
            onClick={() => setAutoDemo((v) => !v)}
            aria-pressed={autoDemo}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              autoDemo
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-sky-500/30 text-white border-sky-300/40 hover:bg-sky-500/45'
            }`}
          >
            {autoDemo ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3" aria-hidden="true" />
            )}
            {autoDemo ? '시연 정지' : '자동 작동 시연'}
          </button>
          <span className="text-white/30">|</span>
          {QUICK_SCENARIOS.map((item) => {
            const active = scenario === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAutoDemo(false);
                  onSelectScenario(item.id);
                }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? item.id === 'safe'
                      ? 'bg-emerald-500 text-white border-emerald-400'
                      : item.danger
                        ? 'bg-red-500 text-white border-red-400'
                        : 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white/10 text-sky-100 border-white/20 hover:bg-white/20'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live 5-Stage End-to-End Working Process Pipeline */}
      <div
        className="bg-slate-900 text-slate-100 px-5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]"
        data-testid="atmega128-process-pipeline"
      >
        <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular">
          <span className="px-2 py-0.5 rounded bg-teal-900/80 border border-teal-600/50 text-teal-200 font-semibold">
            ① Uno(W{w2}) 송신
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="px-2 py-0.5 rounded bg-violet-950 border border-violet-600/60 text-violet-200 font-semibold">
            ② UART0(PE0): {boardState.uartPacket}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span
            className={`px-2 py-0.5 rounded border font-bold ${
              boardState.severity === 'CRITICAL'
                ? 'bg-red-950 border-red-500 text-red-200'
                : boardState.severity === 'WARNING'
                  ? 'bg-amber-950 border-amber-500 text-amber-200'
                  : 'bg-emerald-950 border-emerald-500 text-emerald-200'
            }`}
          >
            ③ ATmega 판정: {boardState.severity}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="px-2 py-0.5 rounded bg-blue-950 border border-blue-600/50 text-sky-200">
            ④ LCD({boardState.lcdLine1.trim()}) · ⑤ LED {ledRoleMode === 'channel_status' ? (activeChannel ? `${activeChannel.pin}:${activeChannel.shortCode}` : 'Y7:LINK') : `Y${activeBit}:W${w2}`} · ⑥ FND {boardState.fnd.formatted}
          </span>
        </div>
        <span className="text-[10.5px] text-slate-400">
          실제 보드 X4(FND모드) · X5(LED 8채널↔W1~8) · X6(음소거) 버튼 반영
        </span>
      </div>

      {/* 3-Display Hardware Role Summary Bar */}
      <div className="px-5 pt-4 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2">
          <div className="font-bold text-blue-900">① 16×2 블루 LCD = W{w2} 번호 + 거리/방향</div>
          <div className="text-slate-600 mt-0.5">작업자 번호(W{w2})와 초음파 거리(cm) 또는 5방향 충격(N/S/E/W/TOP) 즉시 표시</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
          <div className="font-bold text-emerald-900">② 초록 LED ×8 = W{w2} 작업자 실물 연동</div>
          <div className="text-slate-600 mt-0.5">기본 3번(Y2·D7)만 점등·점멸! 미접속 7명은 소등 (X5로 8채널 전환)</div>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2">
          <div className="font-bold text-red-900">③ 빨간 4자리 FND = 작업자 {w2}번·위험코드</div>
          <div className="text-slate-600 mt-0.5">평소 03.00 ↔ C185, 낙하 03.F1 ↔ F.038, 충격 03.E1 ↔ n.119 자동 표시</div>
        </div>
      </div>

      {/* Main 3-Column Interactive Breakdown */}
      <div className="p-5 pt-3 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ============================================================ */}
        {/* COL 1: 16x2 BLUE BACKLIT HD44780 CHARACTER LCD               */}
        {/* ============================================================ */}
        <div className="lg:col-span-5 space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Monitor className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>1. 16×2 블루 CLCD (HD44780 · 1602A) 실제 표시</span>
            </div>
            <span className="text-[10px] font-mono-tabular font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
              영문·숫자 16칸×2줄
            </span>
          </div>

          {/* Authentic Blue Backlit 16x2 Character Cell Frame */}
          <div className="bg-[#1b5e20] p-2 rounded-lg border-2 border-[#14532d] shadow-inner">
            {/* Top 16-pin solder pads silkscreen */}
            <div className="flex items-center justify-between px-1 pb-1 text-[8px] font-mono text-emerald-100/80 select-none">
              <span>GND VDD V0 RS RW E D0 D1 D2 D3 D4 D5 D6 D7 BLA BLK</span>
              <span>1602A</span>
            </div>
            {/* Black Bezel + Cobalt Blue Glass */}
            <div className="bg-[#0b1120] p-2 rounded border border-slate-700">
              <div
                className="bg-gradient-to-b from-[#0b44b8] to-[#083496] rounded-sm p-2.5 border border-[#1d4ed8] shadow-inner space-y-1.5"
                data-testid="hd44780-lcd-preview"
              >
                {/* Line 1: DDRAM 0x80..0x8F */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-mono text-sky-300/80 w-7 shrink-0">0x80</span>
                  <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[2px] flex-1">
                    {Array.from(boardState.lcdLine1).map((ch, idx) => (
                      <div
                        key={`l1-${idx}`}
                        className="h-6 bg-[#072b7d]/70 border border-[#1e40af]/60 rounded-[1px] flex items-center justify-center font-mono text-[13px] font-bold text-white leading-none"
                      >
                        {ch === ' ' ? '\u00A0' : ch}
                      </div>
                    ))}
                  </div>
                </div>
                {/* Line 2: DDRAM 0xC0..0xCF */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-mono text-sky-300/80 w-7 shrink-0">0xC0</span>
                  <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[2px] flex-1">
                    {Array.from(boardState.lcdLine2).map((ch, idx) => (
                      <div
                        key={`l2-${idx}`}
                        className="h-6 bg-[#072b7d]/70 border border-[#1e40af]/60 rounded-[1px] flex items-center justify-center font-mono text-[13px] font-bold text-white leading-none"
                      >
                        {ch === ' ' ? '\u00A0' : ch}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 5-Way Direction Compass + Overhead Ultrasonic Threat Controller & Tone Preview */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-900">
                5방향 충격(동·서·남·북·위) &amp; 상단 초음파 위협 직관 테스트
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  boardState.buzzerToneMode === 'SIREN_119'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : boardState.buzzerToneMode === 'FALLING_WARN'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
                data-testid="buzzer-tone-badge"
              >
                부저음: {boardState.buzzerToneLabelKo}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              {/* 5-Way Compass Cross Pad */}
              <div className="sm:col-span-7 grid grid-cols-3 gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1.5">
                <div />
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectImpactDirection?.(1);
                  }}
                  className={`py-1 px-1.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                    scenario === 'impact' && impactDirection === 1
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  북(N·D6)
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectImpactDirection?.(4);
                  }}
                  className={`py-1 px-1.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                    scenario === 'impact' && impactDirection === 4
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  서(W·D9)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectImpactDirection?.(5);
                  }}
                  className={`py-1 px-1.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                    scenario === 'impact' && impactDirection === 5
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  위(TOP·D10)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectImpactDirection?.(3);
                  }}
                  className={`py-1 px-1.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                    scenario === 'impact' && impactDirection === 3
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  동(E·D8)
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectImpactDirection?.(2);
                  }}
                  className={`py-1 px-1.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                    scenario === 'impact' && impactDirection === 2
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  남(S·D7)
                </button>
                <div />
              </div>

              {/* Right: Ultrasonic Threat Trigger + 119 / Falling Sound Previews */}
              <div className="sm:col-span-5 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAutoDemo(false);
                    onSelectScenario('falling');
                  }}
                  className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    scenario === 'falling'
                      ? 'bg-amber-600 text-white border-amber-500'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Radar className="w-3.5 h-3.5" aria-hidden="true" />
                  상단 초음파 낙하물 (HC-SR04)
                </button>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => playBuzzerPreviewSound('siren119')}
                    className="py-1 px-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-[9.5px] font-bold text-red-800 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    119
                  </button>
                  <button
                    type="button"
                    onClick={() => playBuzzerPreviewSound('falling')}
                    className="py-1 px-1 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-[9.5px] font-bold text-amber-900 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    낙하
                  </button>
                  <button
                    type="button"
                    onClick={() => playBuzzerPreviewSound('heat')}
                    className="py-1 px-1 rounded border border-orange-300 bg-orange-50 hover:bg-orange-100 text-[9.5px] font-bold text-orange-900 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    열사병
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Real HD44780 Hardware Rules + AVR-GCC Code Preview */}
          <div className="space-y-2 text-[11px] text-slate-700 leading-relaxed">
            <ul className="space-y-1 list-disc pl-4">
              <li>
                <strong className="text-slate-900">한글 미지원 (ASCII 전용):</strong> 실물 1602A LCD의
                HD44780 ROM은 영문·숫자·기호만 지원하므로 <code className="font-mono text-blue-800">W03:FALL! 038cm</code>{' '}
                처럼 <strong>16글자 고정 영문</strong>으로 작성해야 깨지지 않습니다.
              </li>
              <li>
                <strong className="text-slate-900">실물 핀 및 대비 조절 (Ch 6):</strong> 데이터핀{' '}
                <code className="font-mono">PA0~PA7(J18→J28)</code>, 제어핀{' '}
                <code className="font-mono">PC0~PC2(J19→J27)</code> (<code className="font-mono">tpk_lcd8.h</code> 표준) 연결 후, 글자가 안 보이면 보드
                파란색 <strong className="text-blue-800">VR5 (10kΩ)</strong> 가변저항을 돌려 대비를 맞춥니다.
              </li>
            </ul>

            <div className="bg-slate-900 text-sky-200 rounded-md p-2.5 font-mono text-[10.5px] space-y-0.5 overflow-x-auto">
              <div className="text-slate-400 text-[9.5px]">{`// ATmega128 (14.7456MHz · tpk_lcd8.h · PORTD Active Low)`}</div>
              {boardState.cCodeLines.map((line, idx) => (
                <div key={idx} className="whitespace-nowrap">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* COL 2: 8x ALL-GREEN LEDs (8-CH ANNUNCIATOR OR WORKER W1..8) */}
        {/* ============================================================ */}
        <div className="lg:col-span-3 space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Users className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>
                {ledRoleMode === 'worker_fleet'
                  ? `2. 초록 LED 8개 (W${w2} 기본)`
                  : '2. 초록 LED 8개 (직관 8채널)'}
              </span>
            </div>
            <span className="text-[10px] font-mono-tabular font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
              J20→J29 · PD0~PD7
            </span>
          </div>

          {/* Toggle between Worker Fleet (W3 Single Helmet Default) and Intuitive 8-Channel Role (X5) */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/80 rounded-lg text-[10.5px] font-bold">
            <button
              type="button"
              onClick={() => onChangeLedRoleMode?.('worker_fleet')}
              className={`py-1 rounded-md transition-colors cursor-pointer ${
                ledRoleMode === 'worker_fleet'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              작업자 W1~8 (W3 기본)
            </button>
            <button
              type="button"
              onClick={() => onChangeLedRoleMode?.('channel_status')}
              className={`py-1 rounded-md transition-colors cursor-pointer ${
                ledRoleMode === 'channel_status'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              직관 8채널 (X5)
            </button>
          </div>

          <p className="text-[11px] text-slate-600 leading-snug">
            {ledRoleMode === 'channel_status' ? (
              <>
                LED 하나를 누르면 해당 위험이 즉시 작동합니다. 평소엔 <strong className="text-emerald-700">Y7(LINK)</strong>만 켜지고 위험 채널만 점멸합니다.
              </>
            ) : (
              <>
                현재 연결된 실물 헬멧 <strong className="text-emerald-700">W{w2}(Y{activeBit}·{boardState.workerLeds[activeBit]?.ledRef})</strong>만 점등·점멸하고, 미연결 7개는 소등됩니다.
              </>
            )}
          </p>

          {/* Physical 2x4 TPK-128V2.4 Royal Blue PCB LED Matrix */}
          <div className="bg-[#0f3b78] rounded-lg p-3 border border-[#1d4ed8] space-y-2.5">
            <div className="flex items-center justify-between text-[9.5px] font-mono text-sky-200">
              <span>LED (AR2 330Ω)</span>
              <span>PORTD = {boardState.portBitmaskHex} (Active Low)</span>
            </div>

            {ledRoleMode === 'channel_status' ? (
              [topRowChannels, bottomRowChannels].map((rowCh, rIdx) => (
                <div key={`ch-row-${rIdx}`} className="grid grid-cols-4 gap-2">
                  {rowCh.map((ch) => {
                    const isBlinking = ch.state === 'BLINK_FAST' || ch.state === 'BLINK_SLOW';
                    const isLit = ch.state === 'ON' || (isBlinking && blinkOn);
                    const isHighlighted = isBlinking || (ch.channelId === 7 && ch.state === 'ON');

                    const handleTriggerChannel = () => {
                      setAutoDemo(false);
                      if (ch.channelId >= 0 && ch.channelId <= 4) {
                        onSelectImpactDirection?.((ch.channelId + 1) as ImpactDirectionId);
                      } else if (ch.channelId === 5) {
                        onSelectScenario('falling');
                      } else if (ch.channelId === 6) {
                        onSelectScenario('heat');
                      } else {
                        onSelectScenario(scenario === 'uartErr' ? 'safe' : 'uartErr');
                      }
                    };

                    return (
                      <button
                        key={ch.channelId}
                        type="button"
                        onClick={handleTriggerChannel}
                        aria-label={`LED ${ch.pin} ${ch.labelKo} - ${ch.statusLabelKo}`}
                        className={`flex flex-col items-center p-1.5 rounded-md border transition-all cursor-pointer ${
                          isBlinking
                            ? 'bg-amber-400/25 border-amber-300 ring-2 ring-amber-300/70'
                            : isHighlighted
                              ? 'bg-white/15 border-emerald-300'
                              : 'bg-slate-950/30 border-white/15 hover:bg-white/10'
                        }`}
                      >
                        <span className="text-[8.5px] font-mono text-sky-200/80 leading-none mb-1">
                          {ch.pin}·{ch.ledRef}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full border-2 transition-all duration-75 flex items-center justify-center ${
                            ch.state === 'OFF'
                              ? 'bg-[#0b2a19] border-[#14532d] opacity-45'
                              : isLit
                                ? 'bg-[#22c55e] border-[#bbf7d0] shadow-[0_0_12px_rgba(34,197,94,0.95)]'
                                : 'bg-[#14532d] border-[#22c55e]/60'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isLit ? 'bg-[#dcfce7]' : 'bg-transparent'
                            }`}
                          />
                        </span>
                        <span className="text-[10px] font-mono font-bold text-white mt-1 leading-none">
                          {ch.shortCode}
                        </span>
                        <span className="text-[8px] text-sky-200 leading-none mt-0.5 truncate max-w-full">
                          {ch.labelKo.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            ) : (
              [topRowLeds, bottomRowLeds].map((rowLeds, rIdx) => (
                <div key={rIdx} className="grid grid-cols-4 gap-2">
                  {rowLeds.map((led) => {
                    const isSelected = led.workerId === activeWorkerId;
                    const isBlinking = led.state === 'BLINK_FAST' || led.state === 'BLINK_SLOW';
                    const isLit = led.state === 'ON' || (isBlinking && blinkOn);

                    return (
                      <button
                        key={led.workerId}
                        type="button"
                        onClick={() => onSelectWorker(led.workerId)}
                        aria-pressed={isSelected}
                        aria-label={`작업자 ${led.workerId}번 (${led.pin}, ${led.ledRef}) 선택 - ${led.statusLabelKo}`}
                        className={`flex flex-col items-center p-1.5 rounded-md border transition-all cursor-pointer ${
                          isSelected
                            ? isBlinking
                              ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/70'
                              : 'bg-white/15 border-sky-300'
                            : 'bg-slate-950/30 border-white/15 hover:bg-white/10'
                        }`}
                      >
                        <span className="text-[9px] font-mono text-sky-200/80 leading-none mb-1">
                          {led.ledRef}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full border-2 transition-all duration-75 flex items-center justify-center ${
                            led.state === 'OFF'
                              ? 'bg-[#0b2a19] border-[#14532d] opacity-45'
                              : isLit
                                ? 'bg-[#22c55e] border-[#bbf7d0] shadow-[0_0_12px_rgba(34,197,94,0.95)]'
                                : 'bg-[#14532d] border-[#22c55e]/60'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isLit ? 'bg-[#dcfce7]' : 'bg-transparent'
                            }`}
                          />
                        </span>
                        <span className="text-[10px] font-mono font-bold text-white mt-1 leading-none">
                          W{led.workerId}
                        </span>
                        <span className="text-[8.5px] font-mono text-sky-300 leading-none mt-0.5">
                          {led.pin}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}

            {/* 8-bit Active-Low PORTD Register Bit Strip (Y7..Y0) */}
            <div className="bg-slate-950/60 rounded px-2 py-1.5 border border-white/10">
              <div className="flex items-center justify-between text-[9px] font-mono text-sky-200 mb-1">
                <span>PORTD 레지스터 (0=점등, 1=소등)</span>
                <span className="text-emerald-300 font-bold">
                  {ledRoleMode === 'channel_status'
                    ? activeChannel?.shortCode ?? 'LINK'
                    : `W${w2} (PD${activeBit})`}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1 text-center font-mono text-[9.5px]">
                {ledRoleMode === 'channel_status'
                  ? [...boardState.channelLeds].reverse().map((ch) => {
                      const bitVal = ch.state === 'OFF' ? 1 : 0;
                      const isBlinking = ch.state === 'BLINK_FAST' || ch.state === 'BLINK_SLOW';
                      return (
                        <div
                          key={`cbit-${ch.channelId}`}
                          className={`rounded py-0.5 border ${
                            isBlinking
                              ? 'border-amber-300 bg-amber-400/20 text-amber-200 font-bold'
                              : bitVal === 0
                                ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                                : 'border-slate-700 bg-slate-900 text-slate-500'
                          }`}
                        >
                          <div>{ch.shortCode.slice(0, 3)}</div>
                          <div>{bitVal}</div>
                        </div>
                      );
                    })
                  : [...boardState.workerLeds].reverse().map((led) => {
                      const bitVal = led.state === 'OFF' ? 1 : 0;
                      const isSel = led.workerId === activeWorkerId;
                      return (
                        <div
                          key={`bit-${led.workerId}`}
                          className={`rounded py-0.5 border ${
                            isSel
                              ? 'border-amber-300 bg-amber-400/20 text-amber-200 font-bold'
                              : bitVal === 0
                                ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                                : 'border-slate-700 bg-slate-900 text-slate-500'
                          }`}
                        >
                          <div>PD{led.workerId - 1}</div>
                          <div>{bitVal}</div>
                        </div>
                      );
                    })}
              </div>
            </div>

            {/* Onboard Buzzer Status */}
            <div className="flex items-center justify-between pt-1.5 border-t border-white/15 text-[10px] font-mono text-sky-100">
              <span className="inline-flex items-center gap-1">
                <BellRing
                  className={`w-3.5 h-3.5 ${
                    boardState.boardBuzzerOn ? 'text-amber-300' : 'text-sky-400/60'
                  }`}
                  aria-hidden="true"
                />
                J32 BUZZER (PE3 / TR5)
              </span>
              <span className={boardState.boardBuzzerOn ? 'text-amber-300 font-bold' : 'text-sky-300'}>
                {boardState.boardBuzzerOn ? '경보음 울림!' : '대기 (OFF)'}
              </span>
            </div>
          </div>

          {/* Legend for Single-Color Green LED Distinction */}
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                상시 점등 (ON)
              </span>
              <span className="text-slate-500">정상 착용 · 통신 중</span>
            </div>
            <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-950">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-amber-400 inline-block" />
                고속/주의 점멸
              </span>
              <span className="text-amber-900 font-semibold">이상 발생 작업자!</span>
            </div>
            <div className="flex items-center justify-between bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800 inline-block" />
                소등 (OFF)
              </span>
              <button
                type="button"
                onClick={() =>
                  onToggleSingleOrAllFleet
                    ? onToggleSingleOrAllFleet()
                    : onToggleOfflineWorker(8)
                }
                className="text-[10.5px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {isSingleHelmetMode ? '전체 8명 온라인 시뮬' : `실물 1대(W${w2})만 연결`}
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* COL 3: 4-DIGIT 7-SEGMENT FND (U6, 8.8.8.8.) DISPLAY IDEAS    */}
        {/* ============================================================ */}
        <div className="lg:col-span-4 space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Lightbulb className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>3. 숫자 표시부 (7-Seg U6) 활용 아이디어</span>
            </div>
            <span className="text-[10px] font-mono-tabular font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
              PB0~7(J31) · PG0~3(J30) CA
            </span>
          </div>

          <p className="text-[10.5px] text-slate-600 leading-snug">
            CA형 Active Low (<code className="font-mono">SEG[]=0xC0..</code> · Ch 5). <code className="font-mono">PF4~7</code> JTAG 핀을 피하기 위해 <code className="font-mono">PORTB/PORTG</code>로 분리했습니다.
          </p>

          {/* Live 4-Digit Red 7-Segment Readout Preview */}
          <div className="bg-[#180606] border-2 border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
            <div
              className="flex items-end gap-1.5 font-mono"
              data-testid="fnd-7seg-preview"
              aria-label={`7-Segment 현재 표시: ${boardState.fnd.formatted}`}
            >
              {boardState.fnd.digits.map((digit, idx) => (
                <div
                  key={idx}
                  className="relative w-10 h-12 bg-[#260909] border border-red-950/80 rounded flex items-center justify-center"
                >
                  <span className="text-[30px] font-extrabold text-[#ff3b30] leading-none tracking-tight drop-shadow-[0_0_8px_rgba(255,59,48,0.8)]">
                    {digit}
                  </span>
                  {boardState.fnd.dots[idx] && (
                    <span
                      className="absolute right-0.5 bottom-1 w-2 h-2 rounded-full bg-[#ff3b30] shadow-[0_0_6px_#ff3b30]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="text-right space-y-1">
              <div className="text-[10px] font-mono text-red-300/80">
                U6 · 4-DIGIT FND
              </div>
              <div className="text-xs font-bold text-white leading-snug">
                {boardState.fnd.captionKo}
              </div>
              <button
                type="button"
                onClick={handleCycleFndButtonX4}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-semibold text-amber-200 cursor-pointer"
              >
                <RefreshCw className="w-2.5 h-2.5" aria-hidden="true" />
                X4 버튼으로 모드 순환
              </button>
            </div>
          </div>

          {/* 4 Interactive FND Display Idea Cards */}
          <div className="space-y-1.5" role="radiogroup" aria-label="7-Segment 표시 모드 아이디어 선택">
            {FND_IDEAS.map((idea) => {
              const selected = fndMode === idea.id;
              return (
                <button
                  key={idea.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectFndMode(idea.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-400'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {idea.badge}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {idea.title}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-mono font-bold text-red-600 shrink-0">
                      {idea.exampleSafe} → {idea.exampleAlert}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-600 mt-1 leading-snug">
                    {idea.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Course PDF Key Register Specs Footer Strip */}
      <div className="bg-slate-900 text-slate-300 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular border-t border-slate-800">
        <span className="text-sky-300 font-semibold">수업 자료(Ch 2~13) 핵심 레지스터 규격 반영:</span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-200">
          <span>F_CPU 14.7456MHz</span>
          <span className="text-slate-500">·</span>
          <span>UBRR0=95 (0.0% 오차)</span>
          <span className="text-slate-500">·</span>
          <span>T/C0 CTC OCR0=224×64=1s</span>
          <span className="text-slate-500">·</span>
          <span>INT4~7 EICRB=0xAA</span>
          <span className="text-slate-500">·</span>
          <span>EEPROM 4클럭 보호</span>
          <span className="text-slate-500">·</span>
          <span>Fuses FF/89/FF</span>
        </div>
      </div>
    </div>
  );
}
