import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_REFERENCE_NOTES,
  evaluateAtmega128Display,
  FND_IDEAS,
  formatHd44780Line,
  TPK128_COURSE_PINMAP,
  TPK128_LED_MAP,
  type AtmegaScenarioId,
  type FndDisplayMode,
} from './atmega128Board';

const ASCII_16_REGEX = /^[\x20-\x7E]{16}$/;

test('formatHd44780Line always outputs strictly 16 printable ASCII characters', () => {
  assert.equal(formatHd44780Line('SAFE').length, 16);
  assert.equal(formatHd44780Line('0123456789ABCDEFGH').length, 16);
  assert.match(formatHd44780Line('한글테스트W01'), ASCII_16_REGEX);
});

test('all scenarios across workers 1..8 produce valid 16x2 HD44780 ASCII lines', () => {
  const scenarios: AtmegaScenarioId[] = ['safe', 'falling', 'impact', 'heat', 'uartErr', 'gas'];
  for (const scenario of scenarios) {
    for (let workerId = 1; workerId <= 8; workerId++) {
      const out = evaluateAtmega128Display({
        scenario,
        activeWorkerId: workerId,
        fndMode: 'worker_code',
      });
      assert.match(out.lcdLine1, ASCII_16_REGEX, `Line1 invalid for ${scenario} W${workerId}`);
      assert.match(out.lcdLine2, ASCII_16_REGEX, `Line2 invalid for ${scenario} W${workerId}`);
      if (scenario !== 'safe') {
        assert.ok(
          out.lcdLine1.startsWith(`W0${workerId}:`),
          `Expected worker prefix W0${workerId}: on LCD line 1`,
        );
      }
    }
  }
});

test('8x green LEDs map Y0..Y7 to workers 1..8 and blink only the faulted worker', () => {
  assert.equal(TPK128_LED_MAP.length, 8);

  const safeOut = evaluateAtmega128Display({
    scenario: 'safe',
    activeWorkerId: 3,
    fndMode: 'worker_code',
  });
  assert.equal(safeOut.workerLeds.every((l) => l.state === 'ON'), true);
  assert.equal(safeOut.boardBuzzerOn, false);

  const fallOut = evaluateAtmega128Display({
    scenario: 'falling',
    activeWorkerId: 5,
    fndMode: 'worker_code',
    offlineWorkers: [8],
  });
  assert.equal(fallOut.onlineCount, 7);
  assert.equal(fallOut.boardBuzzerOn, true);
  assert.equal(fallOut.workerLeds.find((l) => l.workerId === 5)?.state, 'BLINK_FAST');
  assert.equal(fallOut.workerLeds.find((l) => l.workerId === 5)?.pin, 'Y4');
  assert.equal(fallOut.workerLeds.find((l) => l.workerId === 8)?.state, 'OFF');
  assert.equal(fallOut.workerLeds.find((l) => l.workerId === 1)?.state, 'ON');

  const heatOut = evaluateAtmega128Display({
    scenario: 'heat',
    activeWorkerId: 2,
    fndMode: 'head_temp',
  });
  assert.equal(heatOut.workerLeds.find((l) => l.workerId === 2)?.state, 'BLINK_SLOW');
});

test('4-digit 7-Segment FND formats all 4 display modes accurately with decimal points', () => {
  assert.equal(FND_IDEAS.length, 4);

  const modes: FndDisplayMode[] = ['worker_code', 'distance', 'head_temp', 'golden_time'];
  for (const mode of modes) {
    const out = evaluateAtmega128Display({
      scenario: 'falling',
      activeWorkerId: 3,
      fndMode: mode,
      elapsedAlertSec: 75,
    });
    assert.equal(out.fnd.digits.length, 4);
    assert.equal(out.fnd.dots.length, 4);
  }

  assert.equal(
    evaluateAtmega128Display({ scenario: 'safe', activeWorkerId: 1, fndMode: 'worker_code' }).fnd
      .formatted,
    '08.00',
  );
  assert.equal(
    evaluateAtmega128Display({ scenario: 'falling', activeWorkerId: 3, fndMode: 'worker_code' }).fnd
      .formatted,
    '03.F1',
  );
  assert.equal(
    evaluateAtmega128Display({ scenario: 'falling', activeWorkerId: 3, fndMode: 'distance' }).fnd
      .formatted,
    '0038',
  );
  assert.equal(
    evaluateAtmega128Display({ scenario: 'heat', activeWorkerId: 4, fndMode: 'head_temp' }).fnd
      .formatted,
    '33.5C',
  );
  assert.equal(
    evaluateAtmega128Display({
      scenario: 'impact',
      activeWorkerId: 6,
      fndMode: 'golden_time',
      elapsedAlertSec: 75,
    }).fnd.formatted,
    '01.15',
  );
});

test('Active-Low PORTD bitmask and tpk_lcd8.h C code preview match TPK-128V2.4 hardware', () => {
  const allOn = evaluateAtmega128Display({
    scenario: 'safe',
    activeWorkerId: 1,
    fndMode: 'worker_code',
  });
  assert.equal(allOn.portBitmaskHex, '0x00');
  assert.ok(allOn.cCodeLines[0].startsWith('lcd_display_position(1, 1);'));
  assert.ok(allOn.cCodeLines[2].startsWith('PORTD = 0x00;'));

  const w8Off = evaluateAtmega128Display({
    scenario: 'safe',
    activeWorkerId: 1,
    fndMode: 'worker_code',
    offlineWorkers: [8],
  });
  assert.equal(w8Off.portBitmaskHex, '0x80');

  const fault = evaluateAtmega128Display({
    scenario: 'falling',
    activeWorkerId: 3,
    fndMode: 'worker_code',
  });
  assert.ok(fault.cCodeLines[2].startsWith('PORTD ^= (1 << 2);'));
});

test('TPK128_COURSE_PINMAP has zero duplicate ATmega128 pins and preserves JTAG PF4~PF7', () => {
  const seen = new Set<string>();
  const jtagPins = new Set(['PF4', 'PF5', 'PF6', 'PF7']);
  for (const item of TPK128_COURSE_PINMAP) {
    for (const pin of item.pins) {
      assert.equal(seen.has(pin), false, `Duplicate pin detected: ${pin}`);
      assert.equal(jtagPins.has(pin), false, `JTAG pin collision: ${pin}`);
      seen.add(pin);
    }
  }
  assert.ok(seen.has('PA0'));
  assert.ok(seen.has('PD0'));
  assert.ok(seen.has('PB0'));
  assert.ok(seen.has('PG0'));
  assert.ok(seen.has('PE0'));
});

test('COURSE_REFERENCE_NOTES covers key course chapters (Ch 2..13)', () => {
  assert.ok(COURSE_REFERENCE_NOTES.length >= 8);
  const allChapters = COURSE_REFERENCE_NOTES.map((n) => n.chapter).join(' ');
  for (const ch of ['Ch 2', 'Ch 4', 'Ch 5', 'Ch 6', 'Ch 7', 'Ch 8', 'Ch 10', 'Ch 13']) {
    assert.ok(allChapters.includes(ch), `Missing reference note for ${ch}`);
  }
});

test('5-way impact directions (1..5) and falling threat produce intuitive LCD, UART, and buzzer modes', () => {
  const dirs = [
    { dir: 1 as const, hdr: 'DIR:N', line2: 'NORTH(D6)' },
    { dir: 2 as const, hdr: 'DIR:S', line2: 'SOUTH(D7)' },
    { dir: 3 as const, hdr: 'DIR:E', line2: 'EAST(D8)' },
    { dir: 4 as const, hdr: 'DIR:W', line2: 'WEST(D9)' },
    { dir: 5 as const, hdr: 'DIR:TOP', line2: 'CROWN(D10)' },
  ];
  for (const d of dirs) {
    const out = evaluateAtmega128Display({
      scenario: 'impact',
      activeWorkerId: 2,
      fndMode: 'worker_code',
      impactDirection: d.dir,
    });
    assert.equal(out.impactDirection, d.dir);
    assert.equal(out.buzzerToneMode, 'SIREN_119');
    assert.ok(out.lcdLine1.includes(d.hdr), `Expected ${d.hdr} in ${out.lcdLine1}`);
    assert.ok(out.lcdLine2.includes(d.line2), `Expected ${d.line2} in ${out.lcdLine2}`);
    assert.equal(out.uartPacket, `@300,600,${d.dir},1,0,280,45`);
  }

  const fall = evaluateAtmega128Display({
    scenario: 'falling',
    activeWorkerId: 1,
    fndMode: 'distance',
  });
  assert.equal(fall.impactDirection, null);
  assert.equal(fall.buzzerToneMode, 'FALLING_WARN');
  assert.ok(fall.lcdLine1.includes('FALL!  038cm'));
});

test('channel_status LED role maps Y0..Y7 cleanly to N/S/E/W/TOP/FALL/HEAT/LINK', () => {
  const safeCh = evaluateAtmega128Display({
    scenario: 'safe',
    activeWorkerId: 1,
    fndMode: 'distance',
    ledRoleMode: 'channel_status',
  });
  assert.equal(safeCh.ledRoleMode, 'channel_status');
  assert.equal(safeCh.portBitmaskHex, '0x7F'); // Only Y7 (LINK) ON (bit 7 = 0)
  assert.equal(safeCh.channelLeds.find((c) => c.shortCode === 'LINK')?.state, 'ON');

  const eastHit = evaluateAtmega128Display({
    scenario: 'impact',
    activeWorkerId: 1,
    fndMode: 'worker_code',
    ledRoleMode: 'channel_status',
    impactDirection: 3,
  });
  assert.equal(eastHit.channelLeds.find((c) => c.shortCode === 'E')?.state, 'BLINK_FAST');
  assert.equal(eastHit.channelLeds.find((c) => c.shortCode === 'LINK')?.state, 'ON');

  const fallCh = evaluateAtmega128Display({
    scenario: 'falling',
    activeWorkerId: 1,
    fndMode: 'distance',
    ledRoleMode: 'channel_status',
  });
  assert.equal(fallCh.channelLeds.find((c) => c.shortCode === 'FALL')?.state, 'BLINK_FAST');
});

test('single-connected Worker #3 (W03, PD2/Y2/D7) lights only W3 LED, displays 03.xx FND, and prefixes W03 on LCD', () => {
  const offlineExcept3 = [1, 2, 4, 5, 6, 7, 8];
  const safeW3 = evaluateAtmega128Display({
    scenario: 'safe',
    activeWorkerId: 3,
    fndMode: 'worker_code',
    ledRoleMode: 'worker_fleet',
    offlineWorkers: offlineExcept3,
  });
  assert.equal(safeW3.onlineCount, 1);
  assert.equal(safeW3.portBitmaskHex, '0xFB');
  assert.equal(safeW3.workerLeds.find((l) => l.workerId === 3)?.state, 'ON');
  assert.equal(safeW3.workerLeds.filter((l) => l.workerId !== 3).every((l) => l.state === 'OFF'), true);
  assert.equal(safeW3.fnd.formatted, '03.00');
  assert.equal(safeW3.lcdLine1, 'W03:SAFE D:280cm');

  const fallW3 = evaluateAtmega128Display({
    scenario: 'falling',
    activeWorkerId: 3,
    fndMode: 'worker_code',
    ledRoleMode: 'worker_fleet',
    offlineWorkers: offlineExcept3,
  });
  assert.equal(fallW3.fnd.formatted, '03.F1');
  assert.equal(fallW3.lcdLine1, 'W03:FALL!  038cm');
  assert.equal(fallW3.workerLeds.find((l) => l.workerId === 3)?.state, 'BLINK_FAST');

  const eastW3 = evaluateAtmega128Display({
    scenario: 'impact',
    activeWorkerId: 3,
    fndMode: 'worker_code',
    ledRoleMode: 'worker_fleet',
    impactDirection: 3,
    offlineWorkers: offlineExcept3,
  });
  assert.equal(eastW3.fnd.formatted, '03.E1');
  assert.equal(eastW3.lcdLine1, 'W03:119! DIR:E  ');
  assert.equal(eastW3.lcdLine2, 'EAST(D8)  SIREN!');
  assert.equal(eastW3.workerLeds.find((l) => l.workerId === 3)?.state, 'BLINK_FAST');
});
