import { useState } from 'react';
import { Check, Code2, Copy, Cpu, Download, Terminal, Wrench } from 'lucide-react';
import { FIRMWARE_SOURCES, type FirmwareFileId } from '../engineering/firmwareSources';
import { HeatIndexSimulator } from './HeatIndexSimulator';

export function FirmwareCodeView() {
  const [activeFileId, setActiveFileId] = useState<FirmwareFileId>('arduino');
  const [copiedId, setCopiedId] = useState<FirmwareFileId | null>(null);

  const activeDoc = FIRMWARE_SOURCES.find((f) => f.id === activeFileId) ?? FIRMWARE_SOURCES[0];

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeDoc.code);
      setCopiedId(activeDoc.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([activeDoc.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeDoc.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-auto bg-slate-50" data-testid="firmware-code-view">
      <div className="max-w-[1380px] mx-auto px-6 py-7 space-y-8">
        {/* Section 01: Installed IDE/Toolchain Verification & Consolidation Banner */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                01. Arduino UNO · ATmega128 통합 펌웨어 &amp; 개발환경 안내
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                전면 녹색 LED(D12)·후방 초음파 #2(D4/D5)를 제거하고, 상단 낙하물 초음파 + 5방향 택트 + 내·외부 16×16 체감온도 비교 경보를 통합한 컴파일 검증 코드입니다.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800">
                <Wrench className="w-4 h-4 text-teal-600" aria-hidden="true" />
                <span>Arduino 개발환경 · 빌드 검증</span>
              </div>
              <div className="text-xs font-mono-tabular text-slate-800 font-semibold">
                Arduino IDE 2.3.11 + arduino-cli 1.6.0
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                <code className="bg-slate-100 px-1 rounded font-mono">arduino:avr 1.8.8</code>,{' '}
                <code className="bg-slate-100 px-1 rounded font-mono">DHT sensor library 1.4.7</code> 설치 및{' '}
                <strong>Uno R3 컴파일 완료 (6,356B / 19%)</strong>.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f3b78]">
                <Cpu className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>Microchip Studio 7.0 · AVR-GCC</span>
              </div>
              <div className="text-xs font-mono-tabular text-slate-800 font-semibold">
                Atmel Studio 7.0 + avr-gcc 5.4.0 (ATmega128)
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                <strong>TPK-128V2.4 (14.7456MHz, UBRR0=95)</strong> 기준 솔루션{' '}
                <code className="bg-slate-100 px-1 rounded font-mono">SmartHelmet_ATmega128.atsln</code> 생성 및{' '}
                <strong>경고 0건 컴파일 완료 (5,994B)</strong>.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Terminal className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>DHT22 ↔ DHT11 1줄 전환 &amp; 제거 반영</span>
              </div>
              <div className="text-xs font-mono-tabular bg-slate-900 text-emerald-300 px-2.5 py-1 rounded">
                #define DHT_SENSOR_TYPE 22 // 11=키트 DHT11
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                두 펌웨어 모두 기본 <strong>DHT22</strong>이며 숫자 <code>11</code>로 바꾸면 보유 키트 DHT11으로 즉시 동작합니다. (D12 녹색 LED·D4/D5 후방 초음파 제거)
              </p>
            </div>
          </div>
        </section>

        {/* Section 02: Interactive 16x16 Heat Index Comparison Simulator */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            02. 실시간 16×16 체감온도 비교 시뮬레이터
          </h2>
          <HeatIndexSimulator />
        </section>

        {/* Section 03: Full Firmware Source Viewer (Uno .ino + ATmega128 main.c + tpk_lcd8.h) */}
        <section className="space-y-4 pb-8" data-testid="firmware-source-viewer">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight inline-flex items-center gap-2">
                <Code2 className="w-5 h-5 text-blue-600" aria-hidden="true" />
                <span>03. 전체 통합 소스 코드 (.ino · Microchip Studio .c · tpk_lcd8.h)</span>
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                실제 워크스페이스 <code className="bg-slate-200/70 px-1.5 py-0.5 rounded font-mono text-xs">firmware/</code> 폴더에 저장된 원본 파일과 동기화되어 표시됩니다.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors"
              >
                {copiedId === activeDoc.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    복사됨
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    코드 복사
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {activeDoc.fileName} 저장
              </button>
            </div>
          </div>

          {/* Tabs + Code Viewer Container */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-100 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="펌웨어 소스 파일 선택">
                {FIRMWARE_SOURCES.map((doc) => {
                  const active = doc.id === activeFileId;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveFileId(doc.id)}
                      className={`px-3 py-1.5 text-xs font-mono-tabular font-semibold rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                    >
                      {doc.fileName}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-600">
                {activeDoc.targetMcu} · {activeDoc.clockSpec}
              </span>
            </div>

            <div className="px-4 py-2.5 bg-blue-50/70 border-b border-blue-100 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
              <span>{activeDoc.summaryKo}</span>
              <span className="font-mono-tabular text-[11px] text-blue-800">{activeDoc.relPath}</span>
            </div>

            <div className="bg-slate-950 text-slate-100 p-4 overflow-x-auto max-h-[640px]">
              <pre className="text-xs leading-relaxed font-mono">
                <code>{activeDoc.code}</code>
              </pre>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
