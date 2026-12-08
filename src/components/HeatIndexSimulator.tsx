import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  RotateCcw,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  evaluateDualHeatIndexAlarm,
  HEAT_INDEX_HUMIDITIES,
  HEAT_INDEX_TABLE_16X16,
  HEAT_INDEX_TEMPS,
} from '../engineering/heatIndex';

export function HeatIndexSimulator() {
  const [tempOutC, setTempOutC] = useState(30);
  const [humOutPct, setHumOutPct] = useState(60);
  const [tempInC, setTempInC] = useState(33);
  const [humInPct, setHumInPct] = useState(60);
  const [thresholdDiffC, setThresholdDiffC] = useState(3.0);

  const [impactDetected, setImpactDetected] = useState(false);
  const [sensorFault, setSensorFault] = useState(false);
  const [uartConnected, setUartConnected] = useState(true);
  const [useAbsoluteLimit, setUseAbsoluteLimit] = useState(false);
  const [strictTableRange, setStrictTableRange] = useState(true);

  const evalResult = useMemo(
    () =>
      evaluateDualHeatIndexAlarm({
        tempOutC,
        humOutPct,
        tempInC,
        humInPct,
        thresholdDiffC,
        impactDetected,
        internalSensorValid: !sensorFault,
        externalSensorValid: true,
        uartConnected,
        useAbsoluteLimit,
        absoluteLimitC: 38.0,
        strictTableRange,
      }),
    [
      humInPct,
      humOutPct,
      impactDetected,
      sensorFault,
      strictTableRange,
      tempInC,
      tempOutC,
      thresholdDiffC,
      uartConnected,
      useAbsoluteLimit,
    ],
  );

  const resetDefaults = () => {
    setTempOutC(30);
    setHumOutPct(60);
    setTempInC(33);
    setHumInPct(60);
    setThresholdDiffC(3.0);
    setImpactDetected(false);
    setSensorFault(false);
    setUartConnected(true);
    setUseAbsoluteLimit(false);
    setStrictTableRange(true);
  };

  return (
    <section
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
      data-testid="heat-index-simulator"
    >
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 border border-orange-400/40 flex items-center justify-center">
            <Flame className="w-4 h-4 text-orange-300" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">
              Smart Helmet · 16×16 체감온도 비교 &amp; 통합 경보 시뮬레이터
            </h3>
            <p className="text-[11px] text-slate-300 font-mono-tabular">
              PROGMEM heatIndexTable[16][16] (512B) · HI_in ≥ HI_out + {thresholdDiffC.toFixed(1)}°C 판정
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTempOutC(30);
              setHumOutPct(60);
              setTempInC(31);
              setHumInPct(60);
              setImpactDetected(false);
              setSensorFault(false);
              setUartConnected(true);
            }}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600/25 border border-emerald-400/40 text-emerald-100 hover:bg-emerald-600/40 transition-colors"
          >
            정상 작동 (30.4 vs 31.4°C)
          </button>
          <button
            type="button"
            onClick={resetDefaults}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-amber-500/25 border border-amber-400/40 text-amber-100 hover:bg-amber-500/40 transition-colors"
          >
            온도 상승 (30 vs 33°C · 경보)
          </button>
          <button
            type="button"
            onClick={() => {
              setTempOutC(30);
              setHumOutPct(60);
              setTempInC(30);
              setHumInPct(100);
              setImpactDetected(false);
              setSensorFault(false);
              setUartConnected(true);
            }}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-orange-500/25 border border-orange-400/40 text-orange-100 hover:bg-orange-500/40 transition-colors"
          >
            습도 상승 (RH 100% · 33.6°C)
          </button>
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white/10 border border-white/20 text-slate-200 hover:bg-white/20 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            초기화
          </button>
        </div>
      </div>

      {/* Controls & Status Grid */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Dual Sensor Sliders & Threshold / Fault Toggles */}
        <div className="lg:col-span-5 space-y-4">
          {/* External Sensor Card */}
          <div className="border border-sky-200 bg-sky-50/50 rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-900 inline-flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                ATmega128 외부 기준 센서 (PF1)
              </span>
              <span className="font-mono-tabular text-xs font-bold text-sky-800">
                HI_out = {evalResult.heatIndexOutC.toFixed(1)}°C ({evalResult.heatIndexOut10})
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <label htmlFor="sim-temp-out" className="w-16 font-medium text-slate-700">
                  외부 온도
                </label>
                <input
                  id="sim-temp-out"
                  type="range"
                  min={20}
                  max={40}
                  value={tempOutC}
                  onChange={(e) => setTempOutC(Number(e.target.value))}
                  className="cad-slider flex-1"
                />
                <span className="font-mono-tabular font-semibold w-14 text-right">{tempOutC}°C</span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="sim-hum-out" className="w-16 font-medium text-slate-700">
                  외부 습도
                </label>
                <input
                  id="sim-hum-out"
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={humOutPct}
                  onChange={(e) => setHumOutPct(Number(e.target.value))}
                  className="cad-slider flex-1"
                />
                <span className="font-mono-tabular font-semibold w-14 text-right">{humOutPct}%</span>
              </div>
            </div>
          </div>

          {/* Internal Sensor Card */}
          <div className="border border-orange-200 bg-orange-50/50 rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-orange-900 inline-flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-orange-700" aria-hidden="true" />
                Arduino 내부 헬멧 센서 (A0)
              </span>
              <span className="font-mono-tabular text-xs font-bold text-orange-800">
                HI_in = {evalResult.heatIndexInC.toFixed(1)}°C ({evalResult.heatIndexIn10})
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <label htmlFor="sim-temp-in" className="w-16 font-medium text-slate-700">
                  내부 온도
                </label>
                <input
                  id="sim-temp-in"
                  type="range"
                  min={20}
                  max={40}
                  value={tempInC}
                  onChange={(e) => setTempInC(Number(e.target.value))}
                  className="cad-slider flex-1"
                />
                <span className="font-mono-tabular font-semibold w-14 text-right">{tempInC}°C</span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="sim-hum-in" className="w-16 font-medium text-slate-700">
                  내부 습도
                </label>
                <input
                  id="sim-hum-in"
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={humInPct}
                  onChange={(e) => setHumInPct(Number(e.target.value))}
                  className="cad-slider flex-1"
                />
                <span className="font-mono-tabular font-semibold w-14 text-right">{humInPct}%</span>
              </div>
            </div>
          </div>

          {/* Threshold & Fault Test Switches */}
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-3 bg-slate-50/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">HEAT_THRESHOLD 기준</span>
              <div className="inline-flex gap-1">
                {[1.0, 2.0, 3.0, 4.0, 5.0].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setThresholdDiffC(v)}
                    className={`px-2 py-0.5 text-[11px] font-mono-tabular font-semibold rounded border ${
                      thresholdDiffC === v
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    +{v.toFixed(1)}°
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={impactDetected}
                  onChange={(e) => setImpactDetected(e.target.checked)}
                  className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                />
                <span>TACT 스위치 충격 감지</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sensorFault}
                  onChange={(e) => setSensorFault(e.target.checked)}
                  className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                />
                <span>내부 온습도 센서 오류</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uartConnected}
                  onChange={(e) => setUartConnected(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="inline-flex items-center gap-1">
                  {uartConnected ? (
                    <Wifi className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                  )}
                  UART 통신 연결
                </span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAbsoluteLimit}
                  onChange={(e) => setUseAbsoluteLimit(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                />
                <span>38°C 절대 체감온도 경보</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer sm:col-span-2">
                <input
                  type="checkbox"
                  checked={strictTableRange}
                  onChange={(e) => setStrictTableRange(e.target.checked)}
                  className="rounded border-slate-300 text-slate-700 focus:ring-slate-700"
                />
                <span>엄격 표 범위 검사 (25°C 미만 시 범위 오류 경보)</span>
              </label>
            </div>
          </div>

          {/* Live Readout Banner */}
          <div
            data-testid="heat-index-alarm-banner"
            className={`rounded-lg border p-3.5 space-y-2 ${
              evalResult.alarmOn
                ? 'bg-red-50 border-red-300 text-red-950'
                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold">
                {evalResult.alarmOn ? (
                  <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                )}
                <span>{evalResult.alarmOn ? 'ALARM ON (LED · BUZZER)' : 'ALARM OFF (SAFE)'}</span>
              </div>
              <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-white/80 border border-current/20">
                {evalResult.uartPacket}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_1fr_1.75fr] gap-2 text-center font-mono-tabular text-xs bg-white/75 rounded p-2 border border-current/15">
              <div>
                <div className="text-[10px] opacity-70">경보 기준값</div>
                <div className="font-bold">
                  {evalResult.heatLimit10 > 0 ? `${evalResult.heatLimitC.toFixed(1)}°C` : '범위외'}
                </div>
              </div>
              <div>
                <div className="text-[10px] opacity-70">체감온도 차</div>
                <div className="font-bold">
                  {evalResult.diffC >= 0 ? `+${evalResult.diffC.toFixed(1)}` : evalResult.diffC.toFixed(1)}°C
                </div>
              </div>
              <div>
                <div className="text-[10px] opacity-70">ATmega128 조건식</div>
                <div className="font-bold text-[11px] whitespace-nowrap" title={evalResult.conditionExpr}>
                  {evalResult.conditionExpr.replace('if ', '')}
                </div>
              </div>
            </div>

            <p className="text-xs font-medium">{evalResult.reasonKo}</p>
          </div>
        </div>

        {/* Right: Complete 16x16 PROGMEM Table Matrix */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800">
              16×16 체감온도 데이터 배열 (Flash `heatIndexTable[16][16]` · 256개 · 값=실제°C×10)
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-sky-600 inline-block" aria-hidden="true" />
                외부(HI_out)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-orange-600 inline-block" aria-hidden="true" />
                내부(HI_in)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-purple-700 inline-block" aria-hidden="true" />
                동일 셀
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-x-auto bg-white">
            <table className="w-full border-collapse text-[10px] font-mono-tabular text-center">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-1.5 px-1.5 text-left font-bold sticky left-0 bg-slate-100 border-r border-slate-200">
                    RH\T
                  </th>
                  {HEAT_INDEX_TEMPS.map((t) => (
                    <th key={t} className="py-1.5 px-1 font-bold min-w-[30px]">
                      {t}°
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {HEAT_INDEX_HUMIDITIES.map((rh, rIdx) => (
                  <tr key={rh} className="hover:bg-slate-50/60">
                    <th className="py-1 px-1.5 text-left font-bold text-slate-700 bg-slate-50 sticky left-0 border-r border-slate-200">
                      {rh}%
                    </th>
                    {HEAT_INDEX_TABLE_16X16[rIdx].map((val10, cIdx) => {
                      const isOut = evalResult.outLookup.row === rIdx && evalResult.outLookup.col === cIdx;
                      const isIn = evalResult.inLookup.row === rIdx && evalResult.inLookup.col === cIdx;
                      const isBoth = isOut && isIn;
                      const cellClass = isBoth
                        ? 'bg-purple-700 text-white font-bold ring-1 ring-purple-900'
                        : isIn
                          ? 'bg-orange-600 text-white font-bold ring-1 ring-orange-800'
                          : isOut
                            ? 'bg-sky-600 text-white font-bold ring-1 ring-sky-800'
                            : val10 >= 380
                              ? 'text-red-700 bg-red-50/40'
                              : val10 >= 330
                                ? 'text-amber-800 bg-amber-50/30'
                                : 'text-slate-600';
                      return (
                        <td
                          key={`${rIdx}-${cIdx}`}
                          title={`T=${HEAT_INDEX_TEMPS[cIdx]}°C, RH=${rh}% → ${(val10 / 10).toFixed(1)}°C`}
                          className={`py-1 px-0.5 border-l border-slate-100 ${cellClass}`}
                        >
                          {(val10 / 10).toFixed(1)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
