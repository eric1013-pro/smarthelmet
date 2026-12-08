export interface TelemetrySample {
  seq: number;
  timeSec: number;
  innerTempC: number;
  innerHumidityPct: number;
  heatIndexC: number;
  fallingDistanceCm: number;
  closingSpeedCmPerSec: number;
  fallingDetected: boolean;
}

export interface TelemetryInputState {
  ambientTempC: number;
  includeDht11: boolean;
  fallingDistanceCm: number;
  fallingSpeedCmPerSec: number;
  fallingDetected: boolean;
}

export type HeatStressLevel = 'NORMAL' | 'CAUTION' | 'DANGER';

export const MAX_TELEMETRY_SAMPLES = 36;

/**
 * Computes helmet-interior apparent temperature (heat stress proxy) in °C
 * combining interior air temperature and relative humidity inside the helmet dome.
 */
export function computeInteriorHeatStress(innerTempC: number, humidityPct: number): {
  heatIndexC: number;
  level: HeatStressLevel;
  labelKo: string;
} {
  const clampedRh = Math.max(10, Math.min(100, humidityPct));
  // Simplified Steadman-style interior apparent temperature for enclosed helmet microclimate
  const heatIndexC = Number(
    (innerTempC + 0.055 * Math.max(0, clampedRh - 45) * Math.max(0.4, (innerTempC - 18) / 14)).toFixed(1),
  );

  if (heatIndexC >= 37.5 || innerTempC >= 36.5) {
    return { heatIndexC, level: 'DANGER', labelKo: '열사병 위험' };
  }
  if (heatIndexC >= 32.5 || innerTempC >= 32.0) {
    return { heatIndexC, level: 'CAUTION', labelKo: '열스트레스 주의' };
  }
  return { heatIndexC, level: 'NORMAL', labelKo: '쾌적' };
}

/**
 * Produces the next deterministic telemetry point for the D3.js real-time dashboard.
 * Models enclosed KCs helmet dome head-heat accumulation (+7.2°C above ambient) and
 * subtle respiration/ventilation humidity cycles alongside live HC-SR04 #1 falling readings.
 */
export function generateNextTelemetrySample(
  seq: number,
  timeSec: number,
  input: TelemetryInputState,
): TelemetrySample {
  const waveTemp = Math.sin(seq * 0.42) * 0.45 + Math.cos(seq * 0.19) * 0.25;
  const waveHum = Math.sin(seq * 0.35 + 0.9) * 2.6 + Math.cos(seq * 0.14) * 1.4;

  // Enclosed helmet interior dome runs ~6.5–8.5°C warmer than ambient air due to worker head heat
  const baseInnerTemp = input.ambientTempC + 7.2 + Math.max(0, (input.ambientTempC - 22) * 0.15);
  const innerTempC = Number(Math.max(5, Math.min(48, baseInnerTemp + waveTemp)).toFixed(1));

  // Relative humidity inside safety helmet rises with perspiration in warmer environments
  const baseHum = 56 + (input.ambientTempC - 20) * 0.75;
  const innerHumidityPct = Number(Math.max(25, Math.min(95, baseHum + waveHum)).toFixed(1));

  const { heatIndexC } = computeInteriorHeatStress(innerTempC, innerHumidityPct);

  // Add realistic ±1.5cm ultrasonic ToF jitter only when idle (safe clear sky)
  const rawDist = input.fallingDistanceCm;
  const idleJitter =
    !input.fallingDetected && rawDist >= 290 ? Math.sin(seq * 0.9) * 1.6 : 0;
  const fallingDistanceCm = Number(Math.max(0, Math.min(320, rawDist + idleJitter)).toFixed(1));

  return {
    seq,
    timeSec: Number(timeSec.toFixed(2)),
    innerTempC,
    innerHumidityPct,
    heatIndexC,
    fallingDistanceCm,
    closingSpeedCmPerSec: Number(Math.max(0, input.fallingSpeedCmPerSec).toFixed(1)),
    fallingDetected: input.fallingDetected,
  };
}

/**
 * Immutably appends a telemetry sample while capping buffer length to maxSamples.
 */
export function appendTelemetrySample(
  samples: TelemetrySample[],
  next: TelemetrySample,
  maxSamples = MAX_TELEMETRY_SAMPLES,
): TelemetrySample[] {
  const merged = [...samples, next];
  if (merged.length <= maxSamples) return merged;
  return merged.slice(merged.length - maxSamples);
}

/**
 * Generates an initial rolling history so D3.js charts render immediately with smooth baseline curves.
 */
export function createInitialTelemetryHistory(
  ambientTempC: number,
  count = 24,
  stepSec = 0.65,
): TelemetrySample[] {
  const result: TelemetrySample[] = [];
  for (let i = 0; i < count; i++) {
    result.push(
      generateNextTelemetrySample(i, i * stepSec, {
        ambientTempC,
        includeDht11: true,
        fallingDistanceCm: 300,
        fallingSpeedCmPerSec: 0,
        fallingDetected: false,
      }),
    );
  }
  return result;
}
