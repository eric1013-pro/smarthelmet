import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendTelemetrySample,
  computeInteriorHeatStress,
  createInitialTelemetryHistory,
  generateNextTelemetrySample,
  MAX_TELEMETRY_SAMPLES,
} from './telemetryStream';

test('computeInteriorHeatStress classifies normal, caution, and danger microclimate bands', () => {
  const normal = computeInteriorHeatStress(27.0, 56);
  assert.equal(normal.level, 'NORMAL');
  assert.equal(normal.labelKo, '쾌적');

  const caution = computeInteriorHeatStress(33.2, 68);
  assert.equal(caution.level, 'CAUTION');
  assert.equal(caution.labelKo, '열스트레스 주의');

  const danger = computeInteriorHeatStress(37.2, 82);
  assert.equal(danger.level, 'DANGER');
  assert.equal(danger.labelKo, '열사병 위험');
});

test('createInitialTelemetryHistory seeds rolling baseline samples within valid physical bounds', () => {
  const history = createInitialTelemetryHistory(20, 24, 0.65);
  assert.equal(history.length, 24);
  for (const pt of history) {
    assert.ok(pt.innerTempC >= 25 && pt.innerTempC <= 30, `innerTempC out of range: ${pt.innerTempC}`);
    assert.ok(pt.innerHumidityPct >= 45 && pt.innerHumidityPct <= 68);
    assert.ok(pt.fallingDistanceCm >= 295 && pt.fallingDistanceCm <= 305);
    assert.equal(pt.fallingDetected, false);
  }
});

test('generateNextTelemetrySample captures falling object drop and appendTelemetrySample enforces rolling cap', () => {
  let buffer = createInitialTelemetryHistory(24, MAX_TELEMETRY_SAMPLES, 0.65);
  const last = buffer[buffer.length - 1];
  const dropSample = generateNextTelemetrySample(last.seq + 1, last.timeSec + 0.065, {
    ambientTempC: 24,
    includeDht11: true,
    fallingDistanceCm: 72,
    fallingSpeedCmPerSec: 280,
    fallingDetected: true,
  });

  buffer = appendTelemetrySample(buffer, dropSample, MAX_TELEMETRY_SAMPLES);
  assert.equal(buffer.length, MAX_TELEMETRY_SAMPLES);
  assert.equal(buffer[buffer.length - 1].fallingDistanceCm, 72);
  assert.equal(buffer[buffer.length - 1].closingSpeedCmPerSec, 280);
  assert.equal(buffer[buffer.length - 1].fallingDetected, true);
});
