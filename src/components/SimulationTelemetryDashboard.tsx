import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Activity, AlertTriangle, Droplets, Radar, Thermometer } from 'lucide-react';
import {
  computeInteriorHeatStress,
  type TelemetrySample,
} from '../engineering/telemetryStream';

interface SimulationTelemetryDashboardProps {
  samples: TelemetrySample[];
  includeDht11: boolean;
  fallingDetected: boolean;
}

interface HoverState {
  chart: 'dht' | 'falling';
  sample: TelemetrySample;
  xPx: number;
}

const CHART_HEIGHT = 122;

export function SimulationTelemetryDashboard({
  samples,
  includeDht11,
  fallingDetected,
}: SimulationTelemetryDashboardProps) {
  const dhtWrapRef = useRef<HTMLDivElement | null>(null);
  const dhtSvgRef = useRef<SVGSVGElement | null>(null);
  const fallingWrapRef = useRef<HTMLDivElement | null>(null);
  const fallingSvgRef = useRef<SVGSVGElement | null>(null);

  const [dhtWidth, setDhtWidth] = useState(390);
  const [fallingWidth, setFallingWidth] = useState(390);
  const [hover, setHover] = useState<HoverState | null>(null);

  const latest = samples[samples.length - 1];

  const heatStress = useMemo(
    () =>
      latest
        ? computeInteriorHeatStress(latest.innerTempC, latest.innerHumidityPct)
        : { heatIndexC: 27.2, level: 'NORMAL' as const, labelKo: '쾌적' },
    [latest],
  );

  // Track responsive container widths for crisp D3 SVG coordinate mapping
  useEffect(() => {
    const observers: ResizeObserver[] = [];
    const bindResize = (el: HTMLDivElement | null, setter: (w: number) => void) => {
      if (!el) return;
      const update = () => {
        const w = Math.floor(el.getBoundingClientRect().width);
        if (w >= 180) setter(w);
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      observers.push(ro);
    };

    bindResize(dhtWrapRef.current, setDhtWidth);
    bindResize(fallingWrapRef.current, setFallingWidth);

    return () => {
      for (const ro of observers) ro.disconnect();
    };
  }, []);

  // Chart 1: Helmet Interior Temperature & Humidity (DHT11) via D3.js
  useEffect(() => {
    const svgEl = dhtSvgRef.current;
    if (!svgEl || samples.length < 2) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const margin = { top: 10, right: 34, bottom: 20, left: 32 };
    const width = Math.max(200, dhtWidth);
    const innerW = width - margin.left - margin.right;
    const innerH = CHART_HEIGHT - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${CHART_HEIGHT}`);

    const defs = svg.append('defs');
    const tempGrad = defs
      .append('linearGradient')
      .attr('id', 'dht-temp-grad')
      .attr('x1', '0')
      .attr('y1', '0')
      .attr('x2', '0')
      .attr('y2', '1');
    tempGrad.append('stop').attr('offset', '0%').attr('stop-color', '#ea580c').attr('stop-opacity', 0.22);
    tempGrad.append('stop').attr('offset', '100%').attr('stop-color', '#ea580c').attr('stop-opacity', 0.01);

    const humGrad = defs
      .append('linearGradient')
      .attr('id', 'dht-hum-grad')
      .attr('x1', '0')
      .attr('y1', '0')
      .attr('x2', '0')
      .attr('y2', '1');
    humGrad.append('stop').attr('offset', '0%').attr('stop-color', '#0284c7').attr('stop-opacity', 0.16);
    humGrad.append('stop').attr('offset', '100%').attr('stop-color', '#0284c7').attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleLinear()
      .domain([0, samples.length - 1])
      .range([0, innerW]);

    const tempMin = Math.min(15, d3.min(samples, (d) => d.innerTempC) ?? 15) - 3;
    const tempMax = Math.max(40, d3.max(samples, (d) => d.innerTempC) ?? 40) + 2;
    const yTemp = d3.scaleLinear().domain([tempMin, tempMax]).range([innerH, 0]);
    const yHum = d3.scaleLinear().domain([20, 100]).range([innerH, 0]);

    // Horizontal grid lines
    const yTicks = yTemp.ticks(3);
    g.append('g')
      .selectAll('line')
      .data(yTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => yTemp(d))
      .attr('y2', (d) => yTemp(d))
      .attr('stroke', '#e2e8f0')
      .attr('stroke-dasharray', '2,3');

    // Thermal warning threshold reference (36°C)
    const warnY = yTemp(36);
    if (warnY >= 0 && warnY <= innerH) {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', warnY)
        .attr('y2', warnY)
        .attr('stroke', '#f97316')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '4,3')
        .attr('opacity', 0.75);

      g.append('text')
        .attr('x', innerW - 2)
        .attr('y', Math.max(9, warnY - 3))
        .attr('text-anchor', 'end')
        .attr('fill', '#c2410c')
        .attr('font-size', '9px')
        .attr('font-weight', '600')
        .text('경보 36°C');
    }

    // Humidity area + line
    const humArea = d3
      .area<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y0(innerH)
      .y1((d) => yHum(d.innerHumidityPct))
      .curve(d3.curveMonotoneX);

    const humLine = d3
      .line<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y((d) => yHum(d.innerHumidityPct))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(samples)
      .attr('fill', 'url(#dht-hum-grad)')
      .attr('d', humArea);

    g.append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 1.75)
      .attr('d', humLine);

    // Temperature area + line
    const tempArea = d3
      .area<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y0(innerH)
      .y1((d) => yTemp(d.innerTempC))
      .curve(d3.curveMonotoneX);

    const tempLine = d3
      .line<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y((d) => yTemp(d.innerTempC))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(samples)
      .attr('fill', 'url(#dht-temp-grad)')
      .attr('d', tempArea);

    g.append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', '#ea580c')
      .attr('stroke-width', 2)
      .attr('d', tempLine);

    // Latest point focus dots
    const lastIdx = samples.length - 1;
    const lastPt = samples[lastIdx];
    g.append('circle')
      .attr('cx', xScale(lastIdx))
      .attr('cy', yHum(lastPt.innerHumidityPct))
      .attr('r', 3)
      .attr('fill', '#0284c7')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.2);

    g.append('circle')
      .attr('cx', xScale(lastIdx))
      .attr('cy', yTemp(lastPt.innerTempC))
      .attr('r', 3.5)
      .attr('fill', '#ea580c')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    // Axes
    const leftAxis = d3
      .axisLeft(yTemp)
      .ticks(3)
      .tickSize(0)
      .tickFormat((d) => `${d}°`);
    g.append('g')
      .call(leftAxis)
      .call((ax) => ax.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#c2410c')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    const rightAxis = d3
      .axisRight(yHum)
      .ticks(3)
      .tickSize(0)
      .tickFormat((d) => `${d}%`);
    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(rightAxis)
      .call((ax) => ax.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#0369a1')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    const latestSec = lastPt.timeSec;
    const bottomAxis = d3
      .axisBottom(xScale)
      .tickValues([0, Math.floor(lastIdx / 2), lastIdx])
      .tickSize(0)
      .tickFormat((idx) => {
        const i = Number(idx);
        const dt = Math.round(samples[i].timeSec - latestSec);
        return dt === 0 ? '현재' : `${dt}초`;
      });
    g.append('g')
      .attr('transform', `translate(0,${innerH + 4})`)
      .call(bottomAxis)
      .call((ax) => ax.select('.domain').attr('stroke', '#cbd5e1'))
      .selectAll('text')
      .attr('fill', '#64748b')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    // Interactive hover guide overlay
    const guideLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#475569')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('pointermove', (event: PointerEvent) => {
        const [mx] = d3.pointer(event);
        const idx = Math.max(0, Math.min(samples.length - 1, Math.round(xScale.invert(mx))));
        const cx = xScale(idx);
        guideLine.attr('x1', cx).attr('x2', cx).style('opacity', 0.8);
        setHover({ chart: 'dht', sample: samples[idx], xPx: margin.left + cx });
      })
      .on('pointerleave', () => {
        guideLine.style('opacity', 0);
        setHover((prev) => (prev?.chart === 'dht' ? null : prev));
      });
  }, [samples, dhtWidth]);

  // Chart 2: Top Falling Object Ultrasonic Distance & Closing Speed (HC-SR04 #1) via D3.js
  useEffect(() => {
    const svgEl = fallingSvgRef.current;
    if (!svgEl || samples.length < 2) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const margin = { top: 10, right: 36, bottom: 20, left: 36 };
    const width = Math.max(200, fallingWidth);
    const innerW = width - margin.left - margin.right;
    const innerH = CHART_HEIGHT - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${CHART_HEIGHT}`);

    const defs = svg.append('defs');
    const strokeHex = fallingDetected ? '#dc2626' : '#2563eb';
    const distGrad = defs
      .append('linearGradient')
      .attr('id', 'falling-dist-grad')
      .attr('x1', '0')
      .attr('y1', '0')
      .attr('x2', '0')
      .attr('y2', '1');
    distGrad.append('stop').attr('offset', '0%').attr('stop-color', strokeHex).attr('stop-opacity', 0.18);
    distGrad.append('stop').attr('offset', '100%').attr('stop-color', strokeHex).attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleLinear()
      .domain([0, samples.length - 1])
      .range([0, innerW]);

    const yDist = d3.scaleLinear().domain([0, 320]).range([innerH, 0]);
    const ySpeed = d3.scaleLinear().domain([0, 360]).range([innerH, 0]);

    // Shaded falling-object active monitoring zone (0..260cm)
    const thresholdY = yDist(260);
    g.append('rect')
      .attr('x', 0)
      .attr('y', thresholdY)
      .attr('width', innerW)
      .attr('height', innerH - thresholdY)
      .attr('fill', fallingDetected ? '#fee2e2' : '#f1f5f9')
      .attr('opacity', fallingDetected ? 0.5 : 0.45);

    // Horizontal grid lines
    g.append('g')
      .selectAll('line')
      .data([0, 100, 200, 300])
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => yDist(d))
      .attr('y2', (d) => yDist(d))
      .attr('stroke', '#e2e8f0')
      .attr('stroke-dasharray', '2,3');

    // Detection threshold dashed line (260cm)
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', thresholdY)
      .attr('y2', thresholdY)
      .attr('stroke', '#ef4444')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '4,3')
      .attr('opacity', 0.72);

    g.append('text')
      .attr('x', innerW - 2)
      .attr('y', Math.max(9, thresholdY - 3))
      .attr('text-anchor', 'end')
      .attr('fill', '#b91c1c')
      .attr('font-size', '9px')
      .attr('font-weight', '600')
      .text('감지 임계 260cm');

    // Closing velocity impulse bars (cm/s)
    const barW = Math.max(3, innerW / samples.length - 2);
    g.append('g')
      .selectAll('rect')
      .data(samples)
      .join('rect')
      .attr('x', (_, i) => xScale(i) - barW / 2)
      .attr('y', (d) => ySpeed(Math.min(360, d.closingSpeedCmPerSec)))
      .attr('width', barW)
      .attr('height', (d) => Math.max(0, innerH - ySpeed(Math.min(360, d.closingSpeedCmPerSec))))
      .attr('rx', 1.5)
      .attr('fill', (d) => (d.fallingDetected ? '#ef4444' : '#f59e0b'))
      .attr('opacity', (d) => (d.closingSpeedCmPerSec > 5 ? 0.42 : 0));

    // Distance area + line
    const distArea = d3
      .area<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y0(innerH)
      .y1((d) => yDist(d.fallingDistanceCm))
      .curve(d3.curveMonotoneX);

    const distLine = d3
      .line<TelemetrySample>()
      .x((_, i) => xScale(i))
      .y((d) => yDist(d.fallingDistanceCm))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(samples)
      .attr('fill', 'url(#falling-dist-grad)')
      .attr('d', distArea);

    g.append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', strokeHex)
      .attr('stroke-width', 2)
      .attr('d', distLine);

    // Highlight points where fallingDetected === true
    g.append('g')
      .selectAll('circle')
      .data(samples.map((s, idx) => ({ s, idx })).filter((item) => item.s.fallingDetected))
      .join('circle')
      .attr('cx', (d) => xScale(d.idx))
      .attr('cy', (d) => yDist(d.s.fallingDistanceCm))
      .attr('r', 2.8)
      .attr('fill', '#dc2626')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1);

    // Latest live dot
    const lastIdx = samples.length - 1;
    const lastPt = samples[lastIdx];
    g.append('circle')
      .attr('cx', xScale(lastIdx))
      .attr('cy', yDist(lastPt.fallingDistanceCm))
      .attr('r', 3.8)
      .attr('fill', strokeHex)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    // Axes
    const leftAxis = d3
      .axisLeft(yDist)
      .tickValues([0, 150, 300])
      .tickSize(0)
      .tickFormat((d) => `${d}cm`);
    g.append('g')
      .call(leftAxis)
      .call((ax) => ax.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#1e40af')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    const rightAxis = d3
      .axisRight(ySpeed)
      .tickValues([0, 180, 360])
      .tickSize(0)
      .tickFormat((d) => `${(Number(d) / 100).toFixed(1)}m/s`);
    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(rightAxis)
      .call((ax) => ax.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#b91c1c')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    const latestSec = lastPt.timeSec;
    const bottomAxis = d3
      .axisBottom(xScale)
      .tickValues([0, Math.floor(lastIdx / 2), lastIdx])
      .tickSize(0)
      .tickFormat((idx) => {
        const i = Number(idx);
        const dt = Math.round(samples[i].timeSec - latestSec);
        return dt === 0 ? '현재' : `${dt}초`;
      });
    g.append('g')
      .attr('transform', `translate(0,${innerH + 4})`)
      .call(bottomAxis)
      .call((ax) => ax.select('.domain').attr('stroke', '#cbd5e1'))
      .selectAll('text')
      .attr('fill', '#64748b')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)');

    // Interactive hover guide overlay
    const guideLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#475569')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('pointermove', (event: PointerEvent) => {
        const [mx] = d3.pointer(event);
        const idx = Math.max(0, Math.min(samples.length - 1, Math.round(xScale.invert(mx))));
        const cx = xScale(idx);
        guideLine.attr('x1', cx).attr('x2', cx).style('opacity', 0.8);
        setHover({ chart: 'falling', sample: samples[idx], xPx: margin.left + cx });
      })
      .on('pointerleave', () => {
        guideLine.style('opacity', 0);
        setHover((prev) => (prev?.chart === 'falling' ? null : prev));
      });
  }, [samples, fallingWidth, fallingDetected]);

  const dhtHover = hover?.chart === 'dht' ? hover : null;
  const fallingHover = hover?.chart === 'falling' ? hover : null;

  return (
    <section
      aria-label="실시간 안전모 내부 온습도 및 낙하물 감지 D3 대시보드"
      data-testid="d3-telemetry-dashboard"
      className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100"
    >
      {/* Panel 1: Helmet Interior DHT11 Temperature & Humidity */}
      <div className="relative rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Activity className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-bold text-slate-800 truncate">
              내부 온습도 실시간 추이 (DHT22 / DHT11)
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-tabular shrink-0">
            <span className="inline-flex items-center gap-0.5 font-semibold text-orange-700">
              <Thermometer className="w-3 h-3" aria-hidden="true" />
              {latest ? `${latest.innerTempC.toFixed(1)}°C` : '--'}
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-sky-700">
              <Droplets className="w-3 h-3" aria-hidden="true" />
              {latest ? `${latest.innerHumidityPct.toFixed(0)}%` : '--'}
            </span>
            <span
              className={`text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded ${
                heatStress.level === 'DANGER'
                  ? 'bg-red-100 text-red-700'
                  : heatStress.level === 'CAUTION'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {heatStress.labelKo}
            </span>
          </div>
        </div>

        <div ref={dhtWrapRef} className="relative w-full h-[122px]">
          <svg
            ref={dhtSvgRef}
            className="w-full h-full block overflow-visible"
            role="img"
            aria-label="안전모 내부 온도 및 습도 실시간 D3 선 그래프"
          />

          {dhtHover && includeDht11 && (
            <div
              className="pointer-events-none absolute top-1 z-10 rounded-md bg-slate-900/95 text-white px-2 py-1 text-[10px] font-mono-tabular shadow-sm whitespace-nowrap"
              style={{
                left: `${Math.min(Math.max(8, dhtHover.xPx - 58), Math.max(8, dhtWidth - 148))}px`,
              }}
            >
              <div>
                온도 {dhtHover.sample.innerTempC.toFixed(1)}°C · 습도{' '}
                {dhtHover.sample.innerHumidityPct.toFixed(0)}%
              </div>
              <div className="text-slate-300">체감열지수 {dhtHover.sample.heatIndexC.toFixed(1)}°C</div>
            </div>
          )}

          {!includeDht11 && (
            <div className="absolute inset-0 bg-white/80 rounded flex items-center justify-center text-[11px] font-medium text-slate-600">
              DHT22/11 센서 비활성 · ‘모듈 및 공학 수치’ 탭에서 활성화
            </div>
          )}
        </div>
      </div>

      {/* Panel 2: Top Falling Object Detection (HC-SR04 #1) */}
      <div
        className={`relative rounded-lg border px-3 py-2 transition-colors ${
          fallingDetected
            ? 'border-red-300 bg-red-50/50'
            : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {fallingDetected ? (
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
            ) : (
              <Radar className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
            )}
            <span className="text-[11px] font-bold text-slate-800 truncate">
              상부 낙하물 감지 실시간 (HC-SR04 #1)
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-tabular shrink-0">
            <span className={fallingDetected ? 'font-bold text-red-700' : 'font-semibold text-blue-700'}>
              {latest ? `${Math.round(latest.fallingDistanceCm)}cm` : '--'}
            </span>
            <span className="text-slate-600">
              {latest ? `${(latest.closingSpeedCmPerSec / 100).toFixed(1)}m/s` : '0.0m/s'}
            </span>
            <span
              className={`text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded ${
                fallingDetected
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {fallingDetected ? '낙하물 경보' : '감시 정상'}
            </span>
          </div>
        </div>

        <div ref={fallingWrapRef} className="relative w-full h-[122px]">
          <svg
            ref={fallingSvgRef}
            className="w-full h-full block overflow-visible"
            role="img"
            aria-label="상부 초음파 낙하물 거리 및 접근속도 실시간 D3 그래프"
          />

          {fallingHover && (
            <div
              className="pointer-events-none absolute top-1 z-10 rounded-md bg-slate-900/95 text-white px-2 py-1 text-[10px] font-mono-tabular shadow-sm whitespace-nowrap"
              style={{
                left: `${Math.min(Math.max(8, fallingHover.xPx - 58), Math.max(8, fallingWidth - 152))}px`,
              }}
            >
              <div>
                거리 {Math.round(fallingHover.sample.fallingDistanceCm)}cm · 속도{' '}
                {(fallingHover.sample.closingSpeedCmPerSec / 100).toFixed(2)}m/s
              </div>
              <div className={fallingHover.sample.fallingDetected ? 'text-red-300' : 'text-slate-300'}>
                {fallingHover.sample.fallingDetected ? '임계 초과 (낙하 감지)' : '정상 범위'}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
