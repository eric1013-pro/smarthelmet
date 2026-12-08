/**
 * 16x16 PROGMEM Heat Index Lookup Table (scaled x10 in tenths of °C)
 * Identical to `heatIndexTable[16][16]` in firmware/SmartHelmet_ATmega128/main.c.
 *
 * Rows (0..15): Relative Humidity 25%..100% in 5% steps
 * Cols (0..15): Ambient/Internal Temperature 25°C..40°C in 1°C steps
 */

export const HEAT_INDEX_TEMPS = [
  25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
] as const;

export const HEAT_INDEX_HUMIDITIES = [
  25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100,
] as const;

export const HEAT_INDEX_TABLE_16X16: readonly (readonly number[])[] = [
  /* 25% */ [222, 231, 240, 249, 258, 267, 276, 285, 295, 304, 313, 322, 331, 340, 350, 359],
  /* 30% */ [228, 237, 246, 255, 265, 274, 283, 292, 302, 311, 320, 330, 339, 348, 358, 367],
  /* 35% */ [233, 242, 252, 261, 270, 280, 289, 299, 308, 318, 327, 337, 346, 356, 365, 375],
  /* 40% */ [238, 247, 257, 266, 276, 285, 295, 304, 314, 324, 333, 343, 353, 362, 372, 382],
  /* 45% */ [242, 252, 261, 271, 281, 290, 300, 310, 320, 329, 339, 349, 359, 369, 378, 388],
  /* 50% */ [246, 256, 266, 276, 286, 295, 305, 315, 325, 335, 345, 354, 364, 374, 384, 394],
  /* 55% */ [251, 260, 270, 280, 290, 300, 310, 320, 330, 340, 350, 360, 370, 380, 390, 400],
  /* 60% */ [255, 265, 275, 284, 294, 304, 314, 324, 335, 345, 355, 365, 375, 385, 395, 405],
  /* 65% */ [259, 269, 279, 289, 299, 309, 319, 329, 339, 349, 359, 369, 380, 390, 400, 410],
  /* 70% */ [262, 272, 282, 293, 303, 313, 323, 333, 343, 354, 364, 374, 384, 395, 405, 415],
  /* 75% */ [266, 276, 286, 297, 307, 317, 327, 337, 348, 358, 368, 378, 389, 399, 409, 420],
  /* 80% */ [270, 280, 290, 300, 311, 321, 331, 341, 352, 362, 372, 383, 393, 404, 414, 424],
  /* 85% */ [273, 284, 294, 304, 314, 325, 335, 345, 356, 366, 377, 387, 397, 408, 418, 429],
  /* 90% */ [277, 287, 297, 308, 318, 329, 339, 349, 360, 370, 381, 391, 402, 412, 423, 433],
  /* 95% */ [280, 291, 301, 311, 322, 332, 343, 353, 364, 374, 385, 395, 406, 416, 427, 437],
  /*100% */ [284, 294, 305, 315, 326, 336, 346, 357, 367, 378, 389, 399, 410, 420, 431, 441],
];

export interface HeatIndexLookupResult {
  heatIndex10: number; // 0 when out of strict 25~40C / 25~100% range
  row: number;
  col: number;
  inTableRange: boolean;
}

/**
 * Nearest-cell lookup matching `getHeatIndex(int16_t temperature, int16_t humidity)` in main.c.
 */
export function lookupHeatIndex10(
  tempC: number,
  humidityPct: number,
  strictRange = true,
): HeatIndexLookupResult {
  const temp10 = Math.round(tempC * 10);
  const hum10 = Math.round(humidityPct * 10);

  if (temp10 < 250 || temp10 > 400 || hum10 < 250 || hum10 > 1000) {
    if (!strictRange && temp10 < 250 && temp10 >= -400 && hum10 >= 0 && hum10 <= 1000) {
      return {
        heatIndex10: Math.max(0, temp10),
        row: -1,
        col: -1,
        inTableRange: false,
      };
    }
    return {
      heatIndex10: 0,
      row: -1,
      col: -1,
      inTableRange: false,
    };
  }

  const col = Math.floor((temp10 - 250 + 5) / 10);
  const row = Math.floor((hum10 - 250 + 25) / 50);

  return {
    heatIndex10: HEAT_INDEX_TABLE_16X16[row][col],
    row,
    col,
    inTableRange: true,
  };
}

export interface DualHeatIndexInput {
  tempOutC: number;
  humOutPct: number;
  tempInC: number;
  humInPct: number;
  thresholdDiffC?: number; // default +3.0 C (HEAT_THRESHOLD = 30)
  impactDetected?: boolean;
  internalSensorValid?: boolean;
  externalSensorValid?: boolean;
  uartConnected?: boolean;
  useAbsoluteLimit?: boolean;
  absoluteLimitC?: number; // default 38.0 C
  strictTableRange?: boolean; // default true in Heat Index Simulator
}

export type HeatAlarmReason =
  | 'SAFE'
  | 'IMPACT'
  | 'UART_ERROR'
  | 'SENSOR_ERROR'
  | 'RANGE_ERROR'
  | 'HEAT_DIFF'
  | 'HEAT_ABSOLUTE';

export interface DualHeatIndexEvaluation {
  alarmOn: boolean;
  reason: HeatAlarmReason;
  reasonKo: string;
  heatIndexOut10: number;
  heatIndexIn10: number;
  heatLimit10: number;
  heatIndexOutC: number;
  heatIndexInC: number;
  heatLimitC: number;
  diffC: number;
  outLookup: HeatIndexLookupResult;
  inLookup: HeatIndexLookupResult;
  uartPacket: string;
  conditionExpr: string;
}

export function evaluateDualHeatIndexAlarm(input: DualHeatIndexInput): DualHeatIndexEvaluation {
  const threshold10 = Math.round((input.thresholdDiffC ?? 3.0) * 10);
  const absLimit10 = Math.round((input.absoluteLimitC ?? 38.0) * 10);
  const strict = input.strictTableRange ?? true;
  const intValid = input.internalSensorValid ?? true;
  const extValid = input.externalSensorValid ?? true;
  const uartOk = input.uartConnected ?? true;
  const impact = input.impactDetected ?? false;
  const useAbs = input.useAbsoluteLimit ?? false;

  const tempIn10 = Math.round(input.tempInC * 10);
  const humIn10 = Math.round(input.humInPct * 10);
  const uartPacket = `@${tempIn10},${humIn10},${impact ? 1 : 0},${intValid ? 1 : 0}`;

  const outLookup = lookupHeatIndex10(input.tempOutC, input.humOutPct, strict);
  const inLookup = lookupHeatIndex10(input.tempInC, input.humInPct, strict);

  const heatIndexOut10 = outLookup.heatIndex10;
  const heatIndexIn10 = inLookup.heatIndex10;
  const heatLimit10 = heatIndexOut10 > 0 ? heatIndexOut10 + threshold10 : 0;
  const diffC =
    heatIndexOut10 > 0 && heatIndexIn10 > 0
      ? Number(((heatIndexIn10 - heatIndexOut10) / 10).toFixed(1))
      : 0;

  let alarmOn = false;
  let reason: HeatAlarmReason = 'SAFE';
  let reasonKo = '정상 상태 (내부 열 축적 및 충격 없음)';
  let conditionExpr = `if (${heatIndexIn10} >= ${heatLimit10}) -> FALSE`;

  if (impact) {
    alarmOn = true;
    reason = 'IMPACT';
    reasonKo = 'TACT 스위치 충격 감지 경보 (온습도 무관 즉시 작동)';
    conditionExpr = 'if (impact != 0) -> TRUE';
  } else if (!uartOk) {
    alarmOn = true;
    reason = 'UART_ERROR';
    reasonKo = 'UART 통신 끊김 경보 (Arduino TX → ATmega128 PE0 타임아웃)';
    conditionExpr = 'if (!receivedPacket || elapsed >= 1000ms) -> TRUE';
  } else if (!intValid || !extValid) {
    alarmOn = true;
    reason = 'SENSOR_ERROR';
    reasonKo = !intValid
      ? '내부 DHT22/11 센서 오류 (Arduino A0)'
      : '외부 DHT22/11 센서 오류 (ATmega128 PF1)';
    conditionExpr = 'if (!internalValid || !externalValid) -> TRUE';
  } else if (heatIndexOut10 === 0 || heatIndexIn10 === 0) {
    alarmOn = true;
    reason = 'RANGE_ERROR';
    reasonKo = '16×16 체감온도 표 범위(25~40°C, 25~100%) 초과 오류 경보';
    conditionExpr = 'if (heatIndexOut == 0 || heatIndexIn == 0) -> TRUE';
  } else if (heatIndexIn10 >= heatLimit10) {
    alarmOn = true;
    reason = 'HEAT_DIFF';
    reasonKo = `내부 열 축적 경보 (체감온도 차 ${diffC >= 0 ? `+${diffC.toFixed(1)}` : diffC.toFixed(1)}°C ≥ 기준 +${(threshold10 / 10).toFixed(1)}°C)`;
    conditionExpr = `if (${heatIndexIn10} >= ${heatLimit10}) -> TRUE`;
  } else if (useAbs && heatIndexIn10 >= absLimit10) {
    alarmOn = true;
    reason = 'HEAT_ABSOLUTE';
    reasonKo = `절대 체감온도 임계 경보 (HI_in ${(heatIndexIn10 / 10).toFixed(1)}°C ≥ ${(absLimit10 / 10).toFixed(1)}°C)`;
    conditionExpr = `if (heatIndexIn >= ${absLimit10}) -> TRUE`;
  }

  return {
    alarmOn,
    reason,
    reasonKo,
    heatIndexOut10,
    heatIndexIn10,
    heatLimit10,
    heatIndexOutC: Number((heatIndexOut10 / 10).toFixed(1)),
    heatIndexInC: Number((heatIndexIn10 / 10).toFixed(1)),
    heatLimitC: Number((heatLimit10 / 10).toFixed(1)),
    diffC,
    outLookup,
    inLookup,
    uartPacket,
    conditionExpr,
  };
}
