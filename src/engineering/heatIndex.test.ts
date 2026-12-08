import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDualHeatIndexAlarm,
  HEAT_INDEX_HUMIDITIES,
  HEAT_INDEX_TABLE_16X16,
  HEAT_INDEX_TEMPS,
  lookupHeatIndex10,
} from './heatIndex';

test('16x16 Heat Index table dimensions and known cell values match PROGMEM table', () => {
  assert.equal(HEAT_INDEX_TEMPS.length, 16);
  assert.equal(HEAT_INDEX_HUMIDITIES.length, 16);
  assert.equal(HEAT_INDEX_TABLE_16X16.length, 16);
  for (const row of HEAT_INDEX_TABLE_16X16) {
    assert.equal(row.length, 16);
  }

  // 25C, 25% -> 22.2C (222)
  assert.equal(lookupHeatIndex10(25, 25).heatIndex10, 222);
  // 30C, 60% -> 30.4C (304)
  assert.equal(lookupHeatIndex10(30, 60).heatIndex10, 304);
  // 33C, 60% -> 33.5C (335)
  assert.equal(lookupHeatIndex10(33, 60).heatIndex10, 335);
  // 40C, 100% -> 44.1C (441)
  assert.equal(lookupHeatIndex10(40, 100).heatIndex10, 441);
});

test('all functional scenarios from dual-DHT alarm spec evaluate deterministically', () => {
  // 1. Normal (+1.0C diff < +3.0C) -> OFF
  const normal = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 31,
    humInPct: 60,
  });
  assert.equal(normal.alarmOn, false);
  assert.equal(normal.reason, 'SAFE');
  assert.equal(normal.heatIndexOut10, 304);
  assert.equal(normal.heatIndexIn10, 314);
  assert.equal(normal.uartPacket, '@310,600,0,1');

  // 2. Temp rise (30C/60% -> 304 vs 33C/60% -> 335 >= 334) -> ON
  const tempRise = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 33,
    humInPct: 60,
  });
  assert.equal(tempRise.alarmOn, true);
  assert.equal(tempRise.reason, 'HEAT_DIFF');
  assert.equal(tempRise.heatIndexOut10, 304);
  assert.equal(tempRise.heatIndexIn10, 335);
  assert.equal(tempRise.heatLimit10, 334);
  assert.equal(tempRise.uartPacket, '@330,600,0,1');

  // 3. Pure humidity rise (30C/60% -> 304 vs 30C/100% -> 336 >= 334, matching spec table row 3)
  const humRise = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 30,
    humInPct: 100,
  });
  assert.equal(humRise.heatIndexIn10, 336);
  assert.equal(humRise.alarmOn, true);
  assert.equal(humRise.reason, 'HEAT_DIFF');

  // 4. Tact impact with equal temps -> ON
  const impact = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 30,
    humInPct: 60,
    impactDetected: true,
  });
  assert.equal(impact.alarmOn, true);
  assert.equal(impact.reason, 'IMPACT');

  // 5. Sensor error -> ON
  const sensorErr = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 30,
    humInPct: 60,
    internalSensorValid: false,
  });
  assert.equal(sensorErr.alarmOn, true);
  assert.equal(sensorErr.reason, 'SENSOR_ERROR');

  // 6. UART disconnected -> ON
  const uartErr = evaluateDualHeatIndexAlarm({
    tempOutC: 30,
    humOutPct: 60,
    tempInC: 30,
    humInPct: 60,
    uartConnected: false,
  });
  assert.equal(uartErr.alarmOn, true);
  assert.equal(uartErr.reason, 'UART_ERROR');

  // 7. Strict out-of-range (< 25C) triggers RANGE_ERROR; relaxed indoor fallback stays SAFE
  const strictRange = evaluateDualHeatIndexAlarm({
    tempOutC: 20,
    humOutPct: 50,
    tempInC: 21,
    humInPct: 50,
    strictTableRange: true,
  });
  assert.equal(strictRange.alarmOn, true);
  assert.equal(strictRange.reason, 'RANGE_ERROR');

  const relaxedIndoor = evaluateDualHeatIndexAlarm({
    tempOutC: 20,
    humOutPct: 50,
    tempInC: 21,
    humInPct: 50,
    strictTableRange: false,
  });
  assert.equal(relaxedIndoor.alarmOn, false);
  assert.equal(relaxedIndoor.reason, 'SAFE');
});
