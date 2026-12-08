import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = 'C:/Users/SUNGWOO/.gemini/antigravity/brain/23f0edbb-9392-41ca-824b-e12cf0e074d7/scratch/drive_inspect';
const OUT_HTML = path.join(__dirname, '4팀_포스터.html');

// ============================================================================
// 1. Minimal Pure-JS QR Code Generator (Byte Mode, Version 4, ECC-L, 33x33)
//    Capacity: Version 4-L Byte = 78 bytes (URL is 41 bytes)
// ============================================================================
function generateQrSvg(text, sizePx = 76) {
  const bytes = Array.from(Buffer.from(text, 'utf8'));
  const ver = 4; // 33x33
  const size = 17 + 4 * ver; // 33
  const totalCodewords = 100; // V4 total codewords
  const dataCodewords = 80;   // V4-L data codewords (1 block of 80 data + 20 EC)
  const ecCount = 20;

  // Build bitstream: mode 0100 (4b), count (8b), bytes, terminator, pad
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < dataCodewords * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (bits.length < dataCodewords * 8) {
    pushBits(padBytes[pi % 2], 8);
    pi++;
  }
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    data.push(v);
  }

  // GF(256) log/exp tables (0x11D)
  const gfExp = new Uint8Array(512);
  const gfLog = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    gfExp[i] = x;
    gfLog[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

  // Generator polynomial for ecCount=20
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const root = gfExp[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], root);
    }
    gen = next;
  }
  const msg = [...data, ...new Array(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  const allCodewords = [...data, ...msg.slice(data.length)];
  const streamBits = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) streamBits.push((cw >> i) & 1);
  }
  // V4 remainder bits = 7
  for (let i = 0; i < 7; i++) streamBits.push(0);

  // Matrix init (-1 = empty, 0 = light, 1 = dark)
  const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mat[r][c] = v;
      isFunc[r][c] = 1;
    }
  };
  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr, c = tc + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const in7 = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, in7 && (onOuter || inInner) ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment pattern for V4 at (26, 26)
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      setFunc(26 + dr, 26 + dc, dark ? 1 : 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const v = i % 2 === 0 ? 1 : 0;
    if (!isFunc[6][i]) setFunc(6, i, v);
    if (!isFunc[i][6]) setFunc(i, 6, v);
  }
  // Dark module
  setFunc(size - 8, 8, 1);

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, 0);
    if (i < 7) setFunc(size - 1 - i, 8, 0);
  }

  // Place data bits in zig-zag
  let bi = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (!isFunc[r][c]) {
          mat[r][c] = bi < streamBits.length ? streamBits[bi++] : 0;
        }
      }
    }
    up = !up;
  }

  // Try mask 0..7 and pick lowest penalty
  const masks = [
    (r, c) => (r + c) % 2 === 0,
    (r, c) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
    (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
    (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0,
  ];
  // Format string for ECC-L (01) + mask m: BCH(15,5) + mask 101010000010010
  const getFormatBits = (maskIdx) => {
    const data5 = (0b01 << 3) | maskIdx;
    let rem = data5 << 10;
    const genPoly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= genPoly << (i - 10);
    }
    return ((data5 << 10) | rem) ^ 0b101010000010010;
  };
  const applyFormat = (grid, maskIdx) => {
    const fmt = getFormatBits(maskIdx);
    const b = (k) => (fmt >> k) & 1;
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      grid[coords1[i][0]][coords1[i][1]] = b(14 - i);
    }
    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = b(i);
    for (let i = 0; i < 8; i++) grid[8][size - 8 + i] = b(7 + i);
  };

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;
  for (let m = 0; m < 8; m++) {
    const g = mat.map((row, r) => row.map((v, c) => (isFunc[r][c] ? v : v ^ (masks[m](r, c) ? 1 : 0))));
    applyFormat(g, m);
    let score = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (g[r][c] === g[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (g[r][c] === g[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const s = g[r][c] + g[r + 1][c] + g[r][c + 1] + g[r + 1][c + 1];
        if (s === 0 || s === 4) score += 3;
      }
    }
    if (score < bestScore) { bestScore = score; bestMask = m; bestGrid = g; }
  }

  const quiet = 2;
  const vb = size + quiet * 2;
  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (bestGrid[r][c]) {
        rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${vb} ${vb}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${vb}" height="${vb}" fill="#FFFFFF"/><g fill="#14284B">${rects}</g></svg>`;
}

// ============================================================================
// 2. Parse Real CSV Experiment Data
// ============================================================================
function loadCsv(filename) {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const hdr = lines[0].split(',').map((s) => s.trim());
  const idx = Object.fromEntries(hdr.map((h, i) => [h, i]));
  const rows = lines.slice(1).map((l) => l.split(','));
  return { idx, rows };
}

function calcStats(arr) {
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const sd = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length);
  return { n: arr.length, mean, sd, cv: (sd / mean) * 100 };
}

const v4 = loadCsv('SmartHelmet_LiveLog_20261203_v4.csv');
const last4 = loadCsv('SmartHelmet_Last4Min_Data.csv');

const beforeRows = [];
const afterRows = [];
let seenRun5 = false;
for (const r of v4.rows) {
  if (r[0].startsWith('2026-12-03 14:36:')) seenRun5 = true;
  if (!seenRun5) beforeRows.push(r);
  else afterRows.push(r);
}
const run4Rows = beforeRows.filter((r) => r[0] >= '2026-12-03 14:12:');

function summarizeSet(rows, idx) {
  let ok = 0, disc = 0, falseFall = 0;
  const steady = [], compDiffs = [];
  for (const r of rows) {
    const sc = parseInt(r[idx.SonicConnected], 10);
    const ft = parseInt(r[idx.FallingTrigger], 10);
    const dist = parseFloat(r[idx.DistCm]);
    const echo = parseFloat(r[idx.EchoUs]);
    const tc = parseFloat(r[idx.TempC]);
    if (sc === 1) ok++; else disc++;
    if ((sc === 0 && ft === 1) || (dist <= 10 && ft === 1)) falseFall++;
    if (sc === 1 && ft === 0 && dist >= 165 && dist <= 220) steady.push(dist);
    if (sc === 1 && echo > 0 && !Number.isNaN(tc) && tc > 10) {
      const dFixed = echo * 0.0340 * 0.5;
      const dComp = echo * ((331.3 + 0.606 * tc) / 10000) * 0.5;
      compDiffs.push(Math.abs(dComp - dFixed));
    }
  }
  const st = calcStats(steady);
  return {
    n: rows.length,
    ok,
    disc,
    discRate: (disc / rows.length) * 100,
    falseFall,
    falseRate: (falseFall / rows.length) * 100,
    steadyMean: st.mean,
    steadySd: st.sd,
    steadyCv: st.cv,
    maxCompDiff: Math.max(...compDiffs),
  };
}

const sBefore = summarizeSet(beforeRows, v4.idx);
const sAfter = summarizeSet(afterRows, v4.idx);
const sLast4 = summarizeSet(last4.rows, last4.idx);
// Baseline steady CV in Last4Min (ft==0 && dist>=170)
const last4Baseline = last4.rows
  .filter((r) => parseInt(r[last4.idx.FallingTrigger], 10) === 0 && parseFloat(r[last4.idx.DistCm]) >= 170)
  .map((r) => parseFloat(r[last4.idx.DistCm]));
const sLast4Base = calcStats(last4Baseline);

function makeBuckets(rows, idx, k = 10) {
  const sz = Math.floor(rows.length / k);
  const res = [];
  for (let b = 0; b < k; b++) {
    const sl = rows.slice(b * sz, b === k - 1 ? rows.length : (b + 1) * sz);
    const stArr = [];
    for (const r of sl) {
      const sc = parseInt(r[idx.SonicConnected], 10);
      const ft = parseInt(r[idx.FallingTrigger], 10);
      const dist = parseFloat(r[idx.DistCm]);
      if (sc === 1 && ft === 0 && dist >= 165 && dist <= 220) stArr.push(dist);
    }
    res.push(stArr.length >= 10 ? calcStats(stArr).cv : null);
  }
  return res;
}
const bBefore = makeBuckets(run4Rows, v4.idx, 10);
const bAfter = makeBuckets(afterRows, v4.idx, 10);

console.log('Verified Stats:', {
  before: { n: sBefore.n, discRate: sBefore.discRate.toFixed(2), falseFall: sBefore.falseFall, falseRate: sBefore.falseRate.toFixed(2), cv: sBefore.steadyCv.toFixed(2) },
  after: { n: sAfter.n, discRate: sAfter.discRate.toFixed(2), falseFall: sAfter.falseFall, falseRate: sAfter.falseRate.toFixed(2), cv: sAfter.steadyCv.toFixed(2) },
  last4Base: { n: sLast4Base.n, mean: sLast4Base.mean.toFixed(2), sd: sLast4Base.sd.toFixed(2), cv: sLast4Base.cv.toFixed(2) },
  maxCompDiff: sLast4.maxCompDiff.toFixed(2),
  bBefore,
  bAfter,
});

// ============================================================================
// 3. Build Real-Data Inline SVG Charts (Strict Navy/Blue/Light-Blue/Slate)
// ============================================================================

// Fig 5: 4-Min Live Telemetry & 3-Hazard Triggers (from SmartHelmet_Last4Min_Data.csv)
function buildFig5Svg() {
  const W = 395, H = 205;
  const ml = 34, mr = 32, mt = 18, mb = 52;
  const pw = W - ml - mr;
  const ph = H - mt - mb;

  const t0 = new Date(last4.rows[0][0].replace(' ', 'T')).getTime();
  const t1 = new Date(last4.rows[last4.rows.length - 1][0].replace(' ', 'T')).getTime();
  const span = t1 - t0;

  // Downsample to ~220 points preserving min/max peaks and trigger edges
  const step = Math.max(1, Math.floor(last4.rows.length / 220));
  const distPts = [];
  const hiPts = [];
  const fallIntervals = [];
  const heatIntervals = [];
  const tactTimes = [];

  let fStart = null, hStart = null;
  last4.rows.forEach((r, i) => {
    const t = new Date(r[0].replace(' ', 'T')).getTime();
    const x = ml + ((t - t0) / span) * pw;
    const dist = parseFloat(r[last4.idx.DistCm]);
    const ft = parseInt(r[last4.idx.FallingTrigger], 10);
    const ht = parseInt(r[last4.idx.HeatTrigger], 10);
    const tm = parseInt(r[last4.idx.TactMask], 10);
    const hi = parseFloat(r[last4.idx.InHiC]);

    if (ft === 1 && fStart === null) fStart = x;
    if (ft === 0 && fStart !== null) { fallIntervals.push([fStart, x]); fStart = null; }
    if (ht === 1 && hStart === null) hStart = x;
    if (ht === 0 && hStart !== null) { heatIntervals.push([hStart, x]); hStart = null; }
    if (tm > 0) tactTimes.push(x);

    // Keep local peaks (dist <= 95 or hi >= 35) or every step
    const keep = (i % step === 0) || dist <= 95 || (!Number.isNaN(hi) && hi >= 35) || i === last4.rows.length - 1;
    if (keep) {
      const yDist = mt + ph - (Math.min(200, Math.max(0, dist)) / 200) * ph;
      distPts.push(`${x.toFixed(1)},${yDist.toFixed(1)}`);
      if (!Number.isNaN(hi) && hi > 0) {
        const yHi = mt + ph - ((Math.min(45, Math.max(15, hi)) - 15) / 30) * ph;
        hiPts.push(`${x.toFixed(1)},${yHi.toFixed(1)}`);
      }
    }
  });
  if (fStart !== null) fallIntervals.push([fStart, ml + pw]);
  if (hStart !== null) heatIntervals.push([hStart, ml + pw]);

  const y30 = mt + ph - (30 / 200) * ph;
  const yHi36 = mt + ph - ((36 - 15) / 30) * ph;

  // Gridlines (4 horizontal lines)
  const yTicks = [0, 50, 100, 150, 200];
  const hiTicks = [15, 22.5, 30, 37.5, 45];
  let grid = '';
  yTicks.forEach((v, i) => {
    const y = mt + ph - (v / 200) * ph;
    if (v > 0) grid += `<line x1="${ml}" y1="${y.toFixed(1)}" x2="${ml + pw}" y2="${y.toFixed(1)}" stroke="#E3EAF6" stroke-width="0.9" stroke-dasharray="3,2"/>`;
    grid += `<text x="${ml - 4}" y="${(y + 2.5).toFixed(1)}" text-anchor="end" font-size="7.5" fill="#475569">${v}</text>`;
    const hv = hiTicks[i];
    grid += `<text x="${ml + pw + 4}" y="${(y + 2.5).toFixed(1)}" text-anchor="start" font-size="7.5" fill="#475569">${hv % 1 === 0 ? hv : hv.toFixed(0)}</text>`;
  });

  // Trigger lanes below plot
  const laneY0 = mt + ph + 16;
  const laneH = 7;
  const laneGap = 10;
  const drawBars = (arr, y, fill) => arr.map(([a, b]) => `<rect x="${a.toFixed(1)}" y="${y}" width="${Math.max(2.5, b - a).toFixed(1)}" height="${laneH}" rx="1.2" fill="${fill}"/>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; background:#FFFFFF;">
    <!-- Plot border (left & bottom only) -->
    ${grid}
    <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>
    <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>
    <line x1="${ml + pw}" y1="${mt}" x2="${ml + pw}" y2="${mt + ph}" stroke="#CBD5E1" stroke-width="0.8"/>

    <!-- Threshold dashed lines -->
    <line x1="${ml}" y1="${y30.toFixed(1)}" x2="${ml + pw}" y2="${y30.toFixed(1)}" stroke="#14284B" stroke-width="1" stroke-dasharray="3.5,2.5"/>
    <text x="${ml + 3}" y="${(y30 - 3).toFixed(1)}" font-size="7" font-weight="700" fill="#14284B" style="paint-order:stroke; stroke:#FFFFFF; stroke-width:2.5px;">낙하 임계 30 cm</text>

    <line x1="${ml}" y1="${yHi36.toFixed(1)}" x2="${ml + pw}" y2="${yHi36.toFixed(1)}" stroke="#7FB0FF" stroke-width="1" stroke-dasharray="2.5,2"/>
    <text x="${ml + pw - 3}" y="${(yHi36 - 3).toFixed(1)}" text-anchor="end" font-size="7" font-weight="700" fill="#14284B" style="paint-order:stroke; stroke:#FFFFFF; stroke-width:2.5px;">열사병 기준 36.0°C</text>

    <!-- Data series -->
    <polyline fill="none" stroke="#7FB0FF" stroke-width="1.4" points="${hiPts.join(' ')}"/>
    <polyline fill="none" stroke="#2F6FDE" stroke-width="1.3" points="${distPts.join(' ')}"/>

    <!-- Axis titles -->
    <text x="8" y="${mt + ph / 2}" transform="rotate(-90 8 ${mt + ph / 2})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">초음파 거리 (cm)</text>
    <text x="${W - 7}" y="${mt + ph / 2}" transform="rotate(90 ${W - 7} ${mt + ph / 2})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">체감온도 (°C)</text>

    <!-- Inside top-left legend (no border) -->
    <line x1="${ml + 6}" y1="8" x2="${ml + 18}" y2="8" stroke="#2F6FDE" stroke-width="1.8"/>
    <text x="${ml + 21}" y="10.5" font-size="7.2" fill="#14284B" font-weight="700">상단 거리 (cm)</text>
    <line x1="${ml + 82}" y1="8" x2="${ml + 94}" y2="8" stroke="#7FB0FF" stroke-width="1.8"/>
    <text x="${ml + 97}" y="10.5" font-size="7.2" fill="#14284B" font-weight="700">내부 체감온도 (°C)</text>
    <text x="${ml + pw}" y="10.5" text-anchor="end" font-size="7" fill="#475569">정상 연결 1,664/1,664 (100%)</text>

    <!-- X-axis time ticks -->
    <text x="${ml}" y="${mt + ph + 9}" text-anchor="start" font-size="7" fill="#475569">0 s (14:36:17)</text>
    <text x="${ml + pw * 0.5}" y="${mt + ph + 9}" text-anchor="middle" font-size="7" fill="#475569">84 s</text>
    <text x="${ml + pw}" y="${mt + ph + 9}" text-anchor="end" font-size="7" fill="#475569">168 s (14:39:04)</text>

    <!-- 3-Channel Trigger Timeline -->
    <rect x="${ml}" y="${laneY0}" width="${pw}" height="${laneH}" rx="1.2" fill="#E3EAF6" opacity="0.55"/>
    <rect x="${ml}" y="${laneY0 + laneGap}" width="${pw}" height="${laneH}" rx="1.2" fill="#E3EAF6" opacity="0.55"/>
    <rect x="${ml}" y="${laneY0 + laneGap * 2}" width="${pw}" height="${laneH}" rx="1.2" fill="#E3EAF6" opacity="0.55"/>
    ${drawBars(fallIntervals, laneY0, '#2F6FDE')}
    ${drawBars(heatIntervals, laneY0 + laneGap, '#7FB0FF')}
    ${tactTimes.map((x) => `<rect x="${x.toFixed(1)}" y="${laneY0 + laneGap * 2}" width="3.5" height="${laneH}" rx="1" fill="#14284B"/>`).join('')}

    <text x="${ml - 4}" y="${laneY0 + 6}" text-anchor="end" font-size="6.8" font-weight="700" fill="#2F6FDE">FALL</text>
    <text x="${ml - 4}" y="${laneY0 + laneGap + 6}" text-anchor="end" font-size="6.8" font-weight="700" fill="#14284B">HEAT</text>
    <text x="${ml - 4}" y="${laneY0 + laneGap * 2 + 6}" text-anchor="end" font-size="6.8" font-weight="700" fill="#14284B">119</text>

    <text x="${ml + pw + 3}" y="${laneY0 + 6}" font-size="6.8" font-weight="700" fill="#14284B">6회</text>
    <text x="${ml + pw + 3}" y="${laneY0 + laneGap + 6}" font-size="6.8" font-weight="700" fill="#14284B">3회</text>
    <text x="${ml + pw + 3}" y="${laneY0 + laneGap * 2 + 6}" font-size="6.8" font-weight="700" fill="#14284B">1회</text>
  </svg>`;
}

// Fig 6: Before vs After 10-Bucket Steady-State Distance CV Trend (line chart, white bg)
function buildFig6Svg() {
  const W = 250, H = 148;
  const ml = 34, mr = 10, mt = 18, mb = 26;
  const pw = W - ml - mr;
  const ph = H - mt - mb;
  const maxY = 2.6;

  const yMap = (v) => mt + ph - (v / maxY) * ph;
  const xMap = (i) => ml + (i / 9) * pw;

  let grid = '';
  [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach((v) => {
    const y = yMap(v);
    if (v > 0) grid += `<line x1="${ml}" y1="${y.toFixed(1)}" x2="${ml + pw}" y2="${y.toFixed(1)}" stroke="#E3EAF6" stroke-width="0.9" stroke-dasharray="3,2"/>`;
    grid += `<text x="${ml - 4}" y="${(y + 2.5).toFixed(1)}" text-anchor="end" font-size="7.5" fill="#475569">${v.toFixed(1)}</text>`;
  });

  // Build segments for Before (gap at index 7 where bucket 8 is null due to disconnection!)
  const befSeg1 = [], befSeg2 = [];
  let befDots = '';
  bBefore.forEach((v, i) => {
    if (v !== null) {
      const pt = `${xMap(i).toFixed(1)},${yMap(v).toFixed(1)}`;
      if (i < 7) befSeg1.push(pt);
      else befSeg2.push(pt);
      befDots += `<circle cx="${xMap(i).toFixed(1)}" cy="${yMap(v).toFixed(1)}" r="2.6" fill="#9AA8BF"/>`;
    } else {
      // Disconnection marker at bucket 8
      befDots += `<text x="${xMap(i).toFixed(1)}" y="${(mt + 18).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="700" fill="#9AA8BF">구간8 단선</text>`;
      befDots += `<line x1="${xMap(i).toFixed(1)}" y1="${mt + 21}" x2="${xMap(i).toFixed(1)}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="0.8" stroke-dasharray="2,2"/>`;
    }
  });

  const aftPts = [];
  let aftDots = '';
  bAfter.forEach((v, i) => {
    if (v !== null) {
      const x = xMap(i), y = yMap(v);
      aftPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      aftDots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.7" fill="#2F6FDE"/>`;
    }
  });

  const yTarget = yMap(1.0);
  let xLabels = '';
  [1, 3, 5, 7, 9, 10].forEach((b) => {
    xLabels += `<text x="${xMap(b - 1).toFixed(1)}" y="${mt + ph + 10}" text-anchor="middle" font-size="7.5" fill="#475569">${b}</text>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; background:#FFFFFF;">
    ${grid}
    <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>
    <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>

    <!-- Target 1.0% reference -->
    <line x1="${ml}" y1="${yTarget.toFixed(1)}" x2="${ml + pw}" y2="${yTarget.toFixed(1)}" stroke="#14284B" stroke-width="1" stroke-dasharray="3.5,2.5"/>
    <text x="${ml + pw - 2}" y="${(yTarget - 3).toFixed(1)}" text-anchor="end" font-size="6.8" font-weight="700" fill="#14284B" style="paint-order:stroke; stroke:#FFFFFF; stroke-width:2.5px;">목표 기준 1.0%</text>

    <polyline fill="none" stroke="#9AA8BF" stroke-width="1.8" points="${befSeg1.join(' ')}"/>
    <polyline fill="none" stroke="#9AA8BF" stroke-width="1.8" points="${befSeg2.join(' ')}"/>
    <polyline fill="none" stroke="#2F6FDE" stroke-width="2.1" points="${aftPts.join(' ')}"/>
    ${befDots}
    ${aftDots}

    <!-- Legend top-left inside -->
    <line x1="${ml + 4}" y1="8" x2="${ml + 16}" y2="8" stroke="#9AA8BF" stroke-width="2"/>
    <circle cx="${ml + 10}" cy="8" r="2.2" fill="#9AA8BF"/>
    <text x="${ml + 19}" y="10.5" font-size="7.5" fill="#475569" font-weight="700">개선 전 (평균 1.33%)</text>

    <line x1="${ml + 105}" y1="8" x2="${ml + 117}" y2="8" stroke="#2F6FDE" stroke-width="2"/>
    <circle cx="${ml + 111}" cy="8" r="2.2" fill="#2F6FDE"/>
    <text x="${ml + 120}" y="10.5" font-size="7.5" fill="#14284B" font-weight="700">개선 후 (안정 0.48%)</text>

    ${xLabels}
    <text x="${ml + pw / 2}" y="${H - 3}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">측정 구간 (10분할)</text>
    <text x="9" y="${mt + ph / 2}" transform="rotate(-90 9 ${mt + ph / 2})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">변동계수 CV (%)</text>
  </svg>`;
}

// Fig 7: Before vs After Grouped Bar Chart (0% baseline, white bg)
function buildFig7Svg() {
  const W = 215, H = 148;
  const ml = 32, mr = 8, mt = 18, mb = 28;
  const pw = W - ml - mr;
  const ph = H - mt - mb;
  const maxY = 20;
  const yMap = (v) => mt + ph - (v / maxY) * ph;

  let grid = '';
  [0, 5, 10, 15, 20].forEach((v) => {
    const y = yMap(v);
    if (v > 0) grid += `<line x1="${ml}" y1="${y.toFixed(1)}" x2="${ml + pw}" y2="${y.toFixed(1)}" stroke="#E3EAF6" stroke-width="0.9" stroke-dasharray="3,2"/>`;
    grid += `<text x="${ml - 4}" y="${(y + 2.5).toFixed(1)}" text-anchor="end" font-size="7.5" fill="#475569">${v}</text>`;
  });

  const cats = [
    { label: '미연결률', bef: 17.22, aft: 0.00 },
    { label: '오탐률', bef: 4.31, aft: 0.00 },
    { label: '정지 CV', bef: 1.33, aft: 0.61 },
  ];
  const groupW = pw / cats.length;
  const barW = 19;

  let bars = '';
  cats.forEach((c, i) => {
    const cx = ml + groupW * (i + 0.5);
    const xb = cx - barW - 2;
    const xa = cx + 2;
    const yb = yMap(c.bef);
    const ya = yMap(c.aft);
    const hb = Math.max(0, mt + ph - yb);
    const ha = Math.max(1.5, mt + ph - ya);
    bars += `<rect x="${xb.toFixed(1)}" y="${yb.toFixed(1)}" width="${barW}" height="${hb.toFixed(1)}" fill="#9AA8BF" rx="1"/>`;
    bars += `<text x="${(xb + barW / 2).toFixed(1)}" y="${(yb - 3).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="700" fill="#475569">${c.bef.toFixed(2)}</text>`;

    bars += `<rect x="${xa.toFixed(1)}" y="${(c.aft === 0 ? mt + ph - 1.5 : ya).toFixed(1)}" width="${barW}" height="${ha.toFixed(1)}" fill="#2F6FDE" rx="1"/>`;
    bars += `<text x="${(xa + barW / 2).toFixed(1)}" y="${(ya - 4).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#14284B">${c.aft.toFixed(2)}</text>`;

    bars += `<text x="${cx.toFixed(1)}" y="${mt + ph + 11}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">${c.label}</text>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; background:#FFFFFF;">
    ${grid}
    <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>
    <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="#9AA8BF" stroke-width="1"/>
    ${bars}
    <!-- Legend top-left inside -->
    <rect x="${ml + 6}" y="4" width="9" height="6" fill="#9AA8BF" rx="1"/>
    <text x="${ml + 18}" y="9.5" font-size="7.5" font-weight="700" fill="#475569">개선 전</text>
    <rect x="${ml + 58}" y="4" width="9" height="6" fill="#2F6FDE" rx="1"/>
    <text x="${ml + 70}" y="9.5" font-size="7.5" font-weight="700" fill="#14284B">개선 후</text>
    <text x="9" y="${mt + ph / 2}" transform="rotate(-90 9 ${mt + ph / 2})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#14284B">비율 · 변동계수 (%)</text>
  </svg>`;
}

// Fig 2: Precision Dual-MCU Block Diagram & Conflict-Free Circuit Schematic
function buildFig2BlockSvg() {
  return `<svg viewBox="0 0 560 228" style="width:100%; height:auto; display:block; background:#FFFFFF;">
    <defs>
      <marker id="arrNavy" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0,1 L7,4 L0,7 Z" fill="#14284B"/>
      </marker>
      <marker id="arrBlue" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0,1 L7,4 L0,7 Z" fill="#2F6FDE"/>
      </marker>
    </defs>

    <!-- Board 1 Container: Arduino Uno R3 -->
    <rect x="4" y="4" width="218" height="174" rx="5" fill="#F8FAFC" stroke="#2F6FDE" stroke-width="1.4"/>
    <rect x="4" y="4" width="218" height="20" rx="4" fill="#2F6FDE"/>
    <text x="113" y="17" text-anchor="middle" font-size="8.3" font-weight="800" fill="#FFFFFF">Board 1 · 헬멧 센서 노드 (Arduino Uno R3 · 16MHz)</text>

    <!-- Board 1 Sensors (Left) -->
    <rect x="10" y="30" width="112" height="36" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="15" y="41" font-size="7.3" font-weight="800" fill="#14284B">상단 초음파 HC-SR04 (D2·D3)</text>
    <text x="15" y="51" font-size="6.5" fill="#475569">풀업 플로팅 검사 + 5µs 차단</text>
    <text x="15" y="60" font-size="6.5" fill="#2F6FDE" font-weight="700">≤30cm / 급접근(≥80cm/s) · c(T)</text>

    <rect x="10" y="71" width="112" height="36" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="15" y="82" font-size="7.3" font-weight="800" fill="#14284B">5방향 충격 택트 (D6~D10)</text>
    <text x="15" y="92" font-size="6.5" fill="#475569">N(앞)·S(뒤)·E(우)·W(좌)·TOP(위)</text>
    <text x="15" y="101" font-size="6.5" fill="#2F6FDE" font-weight="700">INPUT_PULLUP · 대각선 2핀 결선</text>

    <rect x="10" y="112" width="112" height="30" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="15" y="123" font-size="7.3" font-weight="800" fill="#14284B">내부 DHT11 온습도 (A0)</text>
    <text x="15" y="134" font-size="6.5" fill="#475569">10kΩ 풀업 · 16×16 체감온도 LUT</text>

    <rect x="10" y="147" width="206" height="25" rx="3" fill="#E3EAF6" stroke="#9AA8BF" stroke-width="0.9"/>
    <text x="15" y="158" font-size="7.1" font-weight="800" fill="#14284B">로컬 출력: 적색 LED(D11, 220Ω) · 부저(D13, 2N2222+1N4148)</text>
    <text x="15" y="167" font-size="6.4" fill="#475569">tone() 3종 경보음 분리 · 후방 초음파(#2)·녹색 LED(D12) 제거 경량화</text>

    <!-- Board 1 MCU Pin Column -->
    <rect x="130" y="30" width="86" height="112" rx="3" fill="#14284B"/>
    <text x="173" y="44" text-anchor="middle" font-size="7.8" font-weight="800" fill="#FFFFFF">ATmega328P</text>
    <text x="173" y="54" text-anchor="middle" font-size="6.4" fill="#7FB0FF">비블로킹 루프 (5V)</text>
    <line x1="136" y1="60" x2="210" y2="60" stroke="#2F6FDE" stroke-width="0.8"/>
    <text x="136" y="72" font-size="6.5" fill="#FFFFFF">D2/D3  ← ECHO/TRIG</text>
    <text x="136" y="83" font-size="6.5" fill="#FFFFFF">D6~10  ← 5-Way Tact</text>
    <text x="136" y="94" font-size="6.5" fill="#FFFFFF">A0     ← DHT11 (2.2s)</text>
    <text x="136" y="105" font-size="6.5" fill="#FFFFFF">D11/13 → LED / Buzzer</text>
    <line x1="136" y1="112" x2="210" y2="112" stroke="#2F6FDE" stroke-width="0.8"/>
    <text x="136" y="124" font-size="6.8" font-weight="700" fill="#7FB0FF">D1(TX) → UART0 송신</text>
    <text x="136" y="135" font-size="6.8" font-weight="700" fill="#7FB0FF">D4(RX) ← 상태 반환</text>

    <!-- Arrows from Sensors to MCU -->
    <line x1="122" y1="48" x2="129" y2="48" stroke="#14284B" stroke-width="1.2"/>
    <line x1="122" y1="89" x2="129" y2="89" stroke="#14284B" stroke-width="1.2"/>
    <line x1="122" y1="127" x2="129" y2="127" stroke="#14284B" stroke-width="1.2"/>

    <!-- Center UART0 Bridge -->
    <rect x="228" y="42" width="102" height="86" rx="4" fill="#E3EAF6" stroke="#14284B" stroke-width="1.1"/>
    <text x="279" y="55" text-anchor="middle" font-size="7.5" font-weight="800" fill="#14284B">유선 UART0 직결</text>
    <text x="279" y="65" text-anchor="middle" font-size="6.5" fill="#2F6FDE" font-weight="700">9600-8N1 · UBRR0=95</text>
    <text x="279" y="74" text-anchor="middle" font-size="6.3" fill="#14284B">보레이트 오차 0.0% · 공통 GND</text>
    <line x1="234" y1="80" x2="324" y2="80" stroke="#9AA8BF" stroke-width="0.8"/>
    <text x="279" y="92" text-anchor="middle" font-size="6.3" font-weight="700" fill="#14284B">@T,H,Imp,Val,Fall,Dist</text>
    <text x="279" y="101" text-anchor="middle" font-size="6.1" fill="#475569">100 ms 주기 · 330Ω 보호</text>
    <text x="279" y="114" text-anchor="middle" font-size="6.3" font-weight="700" fill="#2F6FDE">$M,W3,Reason,HI (500ms)</text>
    <text x="279" y="123" text-anchor="middle" font-size="6.0" fill="#475569">※ 업로드 후 ISP 분리</text>

    <!-- Bidirectional UART Arrows -->
    <line x1="222" y1="95" x2="228" y2="95" stroke="#14284B" stroke-width="1.4"/>
    <line x1="330" y1="95" x2="337" y2="95" stroke="#14284B" stroke-width="1.4" marker-end="url(#arrNavy)"/>
    <line x1="336" y1="112" x2="330" y2="112" stroke="#2F6FDE" stroke-width="1.4"/>
    <line x1="228" y1="112" x2="223" y2="112" stroke="#2F6FDE" stroke-width="1.4" marker-end="url(#arrBlue)"/>

    <!-- Board 2 Container: ATmega128 TPK-128V2.4 -->
    <rect x="338" y="4" width="218" height="174" rx="5" fill="#F8FAFC" stroke="#14284B" stroke-width="1.4"/>
    <rect x="338" y="4" width="218" height="20" rx="4" fill="#14284B"/>
    <text x="447" y="17" text-anchor="middle" font-size="8.3" font-weight="800" fill="#FFFFFF">Board 2 · 중앙 관제 보드 (ATmega128 · 14.7456MHz)</text>

    <!-- Board 2 MCU Pin Column -->
    <rect x="342" y="30" width="90" height="112" rx="3" fill="#14284B"/>
    <text x="387" y="44" text-anchor="middle" font-size="7.6" font-weight="800" fill="#FFFFFF">ATmega128</text>
    <text x="387" y="54" text-anchor="middle" font-size="6.1" fill="#7FB0FF">포트 무충돌 분리 배치</text>
    <line x1="347" y1="60" x2="427" y2="60" stroke="#2F6FDE" stroke-width="0.8"/>
    <text x="347" y="71" font-size="5.9" fill="#7FB0FF" font-weight="700">PE0/PE1 ↔ UART0 링버퍼</text>
    <text x="347" y="82" font-size="5.9" fill="#FFFFFF">PA·PC0~2 → 16×2 LCD</text>
    <text x="347" y="93" font-size="5.9" fill="#FFFFFF">PD0~7 → 8인 LED(W03)</text>
    <text x="347" y="104" font-size="5.9" fill="#FFFFFF">PB·PG0~3 → 4자리 FND</text>
    <text x="347" y="115" font-size="5.9" fill="#FFFFFF">PE3/PE4~7 ↔ 부저/X4~7</text>
    <text x="347" y="126" font-size="5.9" fill="#FFFFFF">PF1/PF4~7 ← DHT/JTAG</text>
    <text x="347" y="137" font-size="5.9" fill="#7FB0FF">EEPROM 4KB → 이력 저장</text>

    <!-- Board 2 Peripherals (Right) -->
    <rect x="436" y="30" width="115" height="33" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="441" y="41" font-size="6.6" font-weight="800" fill="#14284B">16×2 LCD(PA·PC) · FND(PB·PG)</text>
    <text x="441" y="51" font-size="6.1" fill="#475569">tpk_lcd8.h · T/C2 2ms 스캔</text>
    <text x="441" y="59" font-size="6.1" fill="#2F6FDE" font-weight="700">W03:FALL!/03.F1 · DIR:N/n.119</text>

    <rect x="436" y="68" width="115" height="34" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="441" y="79" font-size="6.6" font-weight="800" fill="#14284B">8인 LED(PD) · 부저(PE3)</text>
    <text x="441" y="89" font-size="6.1" fill="#475569">기본 W03(PD2) · TR5 Timer3</text>
    <text x="441" y="98" font-size="6.1" fill="#2F6FDE" font-weight="700">X5로 8채널 전체 전환 가능</text>

    <rect x="436" y="107" width="115" height="35" rx="3" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="1"/>
    <text x="441" y="118" font-size="6.5" font-weight="800" fill="#14284B">외부 DHT11(PF1) · 버튼(PE4~7)</text>
    <text x="441" y="128" font-size="6.1" fill="#475569">Timer3 µs 캡처 · 외부 기준 HI</text>
    <text x="441" y="137" font-size="6.0" fill="#475569">INT4~7: FND·작업자·음소거·이력</text>

    <rect x="344" y="147" width="206" height="25" rx="3" fill="#E3EAF6" stroke="#9AA8BF" stroke-width="0.9"/>
    <text x="349" y="158" font-size="7.0" font-weight="800" fill="#14284B">JTAG 보존(PF4~PF7) · EEPROM 상태 전이 자동 기록</text>
    <text x="349" y="167" font-size="6.4" fill="#475569">Timer0(64Hz 점멸·골든타임) · Timer1(1ms) · PORTA 공용 충돌 해소</text>

    <!-- Bottom PC Diagnostic Node -->
    <line x1="113" y1="178" x2="113" y2="191" stroke="#2F6FDE" stroke-width="1.3" marker-end="url(#arrBlue)"/>
    <rect x="48" y="192" width="464" height="32" rx="4" fill="#E3EAF6" stroke="#2F6FDE" stroke-width="1.1"/>
    <text x="280" y="205" text-anchor="middle" font-size="7.8" font-weight="800" fill="#14284B">PC 실시간 회로 진단기 (USB/COM4 · SmartHelmet_CircuitTester.ps1)</text>
    <text x="280" y="217" text-anchor="middle" font-size="6.8" fill="#475569">배선 단선·단락 실시간 탐지 · 100ms 센서 CSV 자동 저장 · 7채널 트리거 분석 그래프 생성</text>
  </svg>`;
}

// Fig 3: Non-Blocking Flowchart & Priority Decision SVG
function buildFig3FlowSvg() {
  return `<svg viewBox="0 0 560 112" style="width:100%; height:auto; display:block; background:#FFFFFF;">
    <defs>
      <marker id="arrF" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#14284B"/>
      </marker>
    </defs>

    <!-- Step 1 -->
    <rect x="4" y="14" width="84" height="46" rx="4" fill="#E3EAF6" stroke="#14284B" stroke-width="1.1"/>
    <text x="46" y="29" text-anchor="middle" font-size="7.4" font-weight="800" fill="#14284B">1. 부팅 자가진단</text>
    <text x="46" y="40" text-anchor="middle" font-size="6.4" fill="#475569">LCD · FND · W1~W8</text>
    <text x="46" y="50" text-anchor="middle" font-size="6.4" fill="#2F6FDE" font-weight="700">기본 W03 활성화</text>

    <line x1="88" y1="37" x2="103" y2="37" stroke="#14284B" stroke-width="1.2" marker-end="url(#arrF)"/>

    <!-- Step 2 -->
    <rect x="105" y="14" width="114" height="46" rx="4" fill="#FFFFFF" stroke="#2F6FDE" stroke-width="1.2"/>
    <text x="162" y="28" text-anchor="middle" font-size="7.4" font-weight="800" fill="#14284B">2. 비블로킹 주기 계측</text>
    <text x="162" y="39" text-anchor="middle" font-size="6.4" fill="#475569">65ms 초음파 + c(T) 보정</text>
    <text x="162" y="49" text-anchor="middle" font-size="6.4" fill="#475569">2.2s 내·외부 DHT11 LUT</text>

    <line x1="219" y1="37" x2="234" y2="37" stroke="#14284B" stroke-width="1.2" marker-end="url(#arrF)"/>

    <!-- Step 3: Priority Diamond/Decision Box -->
    <rect x="236" y="6" width="142" height="64" rx="4" fill="#14284B"/>
    <text x="307" y="19" text-anchor="middle" font-size="7.5" font-weight="800" fill="#FFFFFF">3. 위험 우선순위 판정</text>
    <rect x="242" y="24" width="130" height="13" rx="2" fill="#2F6FDE"/>
    <text x="307" y="33" text-anchor="middle" font-size="6.6" font-weight="700" fill="#FFFFFF">1순위 충격 (5방향) → 119 사이렌</text>
    <rect x="242" y="39" width="130" height="13" rx="2" fill="#2F6FDE" opacity="0.82"/>
    <text x="307" y="48" text-anchor="middle" font-size="6.6" font-weight="700" fill="#FFFFFF">2순위 낙하물 (≤30cm/급접근) → 3단 비프</text>
    <rect x="242" y="54" width="130" height="13" rx="2" fill="#7FB0FF"/>
    <text x="307" y="63" text-anchor="middle" font-size="6.6" font-weight="800" fill="#14284B">3순위 열사병 (≥36°C / +3°C) → 트릴</text>

    <line x1="378" y1="37" x2="393" y2="37" stroke="#14284B" stroke-width="1.2" marker-end="url(#arrF)"/>

    <!-- Step 4 -->
    <rect x="395" y="14" width="82" height="46" rx="4" fill="#FFFFFF" stroke="#2F6FDE" stroke-width="1.2"/>
    <text x="436" y="28" text-anchor="middle" font-size="7.4" font-weight="800" fill="#14284B">4. 양측 동시 경보</text>
    <text x="436" y="39" text-anchor="middle" font-size="6.4" fill="#475569">LED · 3종 부저 · LCD</text>
    <text x="436" y="49" text-anchor="middle" font-size="6.4" fill="#2F6FDE" font-weight="700">FND · EEPROM 기록</text>

    <line x1="477" y1="37" x2="492" y2="37" stroke="#14284B" stroke-width="1.2" marker-end="url(#arrF)"/>

    <!-- Step 5 -->
    <rect x="494" y="14" width="62" height="46" rx="4" fill="#E3EAF6" stroke="#14284B" stroke-width="1.1"/>
    <text x="525" y="28" text-anchor="middle" font-size="7.2" font-weight="800" fill="#14284B">5. 복귀</text>
    <text x="525" y="39" text-anchor="middle" font-size="6.3" fill="#475569">X6 음소거</text>
    <text x="525" y="49" text-anchor="middle" font-size="6.3" fill="#2F6FDE" font-weight="700">SAFE 복귀</text>

    <!-- Loopback arrow -->
    <path d="M525,60 L525,92 L162,92 L162,62" fill="none" stroke="#9AA8BF" stroke-width="1.2" stroke-dasharray="4,2" marker-end="url(#arrF)"/>
    <rect x="242" y="83" width="204" height="16" rx="3" fill="#FFFFFF" stroke="#E3EAF6" stroke-width="0.9"/>
    <text x="344" y="94" text-anchor="middle" font-size="6.6" font-weight="700" fill="#475569">해소 조건 미충족 시 경보 유지 · 해소 즉시 0.1s 내 정상 감시 루프 복귀</text>
  </svg>`;
}

// Kangnam University Vector Seal (Strict Navy/Blue/White Palette)
function buildKangnamSealSvg() {
  return `<svg viewBox="0 0 88 88" width="54" height="54" xmlns="http://www.w3.org/2000/svg">
    <circle cx="44" cy="44" r="41" fill="#FFFFFF" stroke="#7FB0FF" stroke-width="2.2"/>
    <circle cx="44" cy="44" r="35" fill="#14284B" stroke="#2F6FDE" stroke-width="1.5"/>
    <circle cx="44" cy="44" r="24" fill="#FFFFFF"/>
    <path id="topArc" d="M 15,44 A 29,29 0 1,1 73,44" fill="none"/>
    <text font-size="6.6" font-weight="800" fill="#FFFFFF" letter-spacing="0.6">
      <textPath href="#topArc" startOffset="50%" text-anchor="middle">KANGNAM UNIVERSITY</textPath>
    </text>
    <text x="44" y="39" text-anchor="middle" font-size="9.5" font-weight="900" fill="#14284B">강남대</text>
    <text x="44" y="50" text-anchor="middle" font-size="6.3" font-weight="800" fill="#2F6FDE">ICT융합공학부</text>
    <text x="44" y="59" text-anchor="middle" font-size="5.6" font-weight="700" fill="#475569">EST. 1946</text>
    <text x="44" y="76" text-anchor="middle" font-size="6.2" font-weight="800" fill="#7FB0FF">1946</text>
  </svg>`;
}

const qrSvg = generateQrSvg('https://eric1013-pro.github.io/smarthelmet/', 64);
const fig2Svg = buildFig2BlockSvg();
const fig3Svg = buildFig3FlowSvg();
const fig5Svg = buildFig5Svg();
const fig6Svg = buildFig6Svg();
const fig7Svg = buildFig7Svg();
const sealSvg = buildKangnamSealSvg();

// ============================================================================
// 4. Assemble Exact A3 Portrait HTML (297mm x 420mm, Single Page)
// ============================================================================
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>4팀 포스터 — KCs 무천공 탈부착 모듈형 스마트 안전모</title>
  <style>
    @page {
      size: 297mm 420mm;
      margin: 0;
    }
    :root {
      --navy: #14284B;
      --blue: #2F6FDE;
      --lblue: #7FB0FF;
      --slate: #9AA8BF;
      --pale: #E3EAF6;
      --ink: #1E293B;
      --muted: #475569;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 297mm;
      height: 420mm;
      background: #FFFFFF;
      font-family: "Malgun Gothic", "맑은 고딕", sans-serif;
      color: var(--ink);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 297mm;
      height: 420mm;
      padding: 6.5mm 7mm 5.5mm 7mm;
      display: flex;
      flex-direction: column;
      gap: 3.2mm;
      overflow: hidden;
      background: #FFFFFF;
    }

    /* Header */
    .header {
      background: var(--navy);
      color: #FFFFFF;
      border-radius: 2.5mm;
      padding: 3.8mm 5mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4mm;
    }
    .header-left { flex: 1; }
    .header-kicker {
      font-size: 7.8pt;
      font-weight: 700;
      color: var(--lblue);
      letter-spacing: 0.3px;
      margin-bottom: 1mm;
    }
    .header-title {
      font-size: 16.5pt;
      font-weight: 900;
      line-height: 1.18;
      letter-spacing: -0.3px;
      margin-bottom: 1.4mm;
    }
    .header-meta {
      font-size: 8.6pt;
      color: var(--pale);
      font-weight: 600;
    }
    .header-meta strong { color: #FFFFFF; }
    .header-logo {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* KPI Strip */
    .kpi-strip {
      display: grid;
      grid-template-columns: 1.85fr 0.72fr 0.72fr 0.72fr;
      gap: 2.8mm;
    }
    .summary-card {
      background: var(--pale);
      border-left: 1.2mm solid var(--navy);
      border-radius: 2mm;
      padding: 2.4mm 3.4mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .summary-lbl {
      font-size: 7.4pt;
      font-weight: 800;
      color: var(--navy);
      margin-bottom: 0.7mm;
    }
    .summary-txt {
      font-size: 8.8pt;
      font-weight: 700;
      color: var(--navy);
      line-height: 1.3;
    }
    .kpi-card {
      background: #FFFFFF;
      border: 0.35mm solid var(--pale);
      border-top: 0.9mm solid var(--blue);
      border-radius: 2mm;
      padding: 1.8mm 2.5mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
    }
    .kpi-val {
      font-size: 14.5pt;
      font-weight: 900;
      color: var(--blue);
      line-height: 1.05;
    }
    .kpi-lbl {
      font-size: 7.2pt;
      font-weight: 700;
      color: var(--navy);
      margin-top: 0.8mm;
      line-height: 1.2;
    }

    /* Main 2 Columns */
    .main-grid {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4mm;
      min-height: 0;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 3mm;
      min-height: 0;
    }

    /* Section Card */
    .sec {
      border: 0.35mm solid var(--pale);
      border-radius: 2.2mm;
      background: #FFFFFF;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .sec-grow { flex: 1; min-height: 0; }
    .sec-head {
      background: var(--navy);
      color: #FFFFFF;
      padding: 1.8mm 3.2mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 2mm;
    }
    .sec-head-left {
      display: flex;
      align-items: center;
      gap: 2mm;
    }
    .sec-num {
      background: var(--lblue);
      color: var(--navy);
      font-size: 8.5pt;
      font-weight: 900;
      width: 4.8mm;
      height: 4.8mm;
      border-radius: 1.2mm;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .sec-title {
      font-size: 9.8pt;
      font-weight: 800;
      letter-spacing: -0.2px;
    }
    .sec-sub {
      font-size: 7.1pt;
      color: var(--pale);
      font-weight: 600;
    }
    .sec-body {
      padding: 2.5mm 3mm;
      display: flex;
      flex-direction: column;
      gap: 2.2mm;
      flex: 1;
    }

    /* Subsection heading */
    .sub-h {
      font-size: 8.3pt;
      font-weight: 800;
      color: var(--navy);
      border-left: 1mm solid var(--blue);
      padding-left: 1.8mm;
      margin-bottom: 0.9mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .video-cue {
      background: var(--blue);
      color: #FFFFFF;
      font-size: 6.7pt;
      font-weight: 800;
      padding: 0.45mm 1.8mm;
      border-radius: 1.2mm;
      letter-spacing: 0.1px;
    }
    .p-txt {
      font-size: 7.9pt;
      line-height: 1.38;
      color: var(--ink);
    }
    .ul-tight {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 0.7mm;
    }
    .ul-tight li {
      font-size: 7.8pt;
      line-height: 1.34;
      padding-left: 2.5mm;
      position: relative;
      color: var(--ink);
    }
    .ul-tight li::before {
      content: "•";
      position: absolute;
      left: 0;
      color: var(--blue);
      font-weight: 900;
    }
    .ul-slate li::before { color: var(--slate); }

    /* Figure box & Caption */
    .fig-box {
      border: 0.3mm solid var(--pale);
      border-radius: 1.6mm;
      padding: 1.4mm;
      background: #FFFFFF;
    }
    .fig-cap {
      font-size: 7.1pt;
      font-weight: 700;
      color: var(--slate);
      text-align: center;
      margin-top: 1mm;
    }
    .photo-pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.8mm;
    }
    .photo-item {
      position: relative;
      border-radius: 1.2mm;
      overflow: hidden;
      border: 0.25mm solid var(--pale);
      background: #F8FAFC;
    }
    .photo-item img {
      width: 100%;
      height: 29mm;
      object-fit: cover;
      display: block;
    }
    .photo-item.tall img { height: 34.5mm; }
    .photo-tag {
      position: absolute;
      left: 1.2mm;
      bottom: 1.2mm;
      background: rgba(20, 40, 75, 0.88);
      color: #FFFFFF;
      font-size: 6.4pt;
      font-weight: 700;
      padding: 0.4mm 1.3mm;
      border-radius: 0.8mm;
    }

    /* Tables */
    table.tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.3pt;
    }
    table.tbl th, table.tbl td {
      border: 0.25mm solid #CBD5E1;
      padding: 1.55mm 1.7mm;
      text-align: left;
      line-height: 1.3;
      vertical-align: middle;
    }
    table.tbl th {
      background: var(--pale);
      color: var(--navy);
      font-weight: 800;
      font-size: 7.3pt;
    }
    table.tbl th.th-prob {
      background: #EDF1F7;
      color: #475569;
      border-bottom: 0.5mm solid var(--slate);
    }
    table.tbl th.th-sol {
      background: var(--pale);
      color: var(--navy);
      border-bottom: 0.5mm solid var(--blue);
    }
    .b-blue { color: var(--blue); font-weight: 800; }
    .b-navy { color: var(--navy); font-weight: 800; }
    .b-slate { color: #475569; font-weight: 700; }

    /* Highlight Stat Box next to Fig 7 */
    .analysis-row {
      display: grid;
      grid-template-columns: 1fr 1.18fr;
      gap: 2.2mm;
      align-items: stretch;
    }
    .fig7-wrap {
      display: grid;
      grid-template-columns: 1.48fr 1fr;
      gap: 1.8mm;
      align-items: stretch;
    }
    .stat-callout {
      background: var(--pale);
      border-radius: 1.6mm;
      padding: 1.8mm 2mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-left: 0.9mm solid var(--blue);
    }
    .stat-title {
      font-size: 7.1pt;
      font-weight: 800;
      color: var(--navy);
    }
    .stat-item {
      border-top: 0.25mm solid #CBD5E1;
      padding-top: 1mm;
    }
    .stat-num {
      font-size: 11.2pt;
      font-weight: 900;
      color: var(--blue);
      line-height: 1.05;
    }
    .stat-desc {
      font-size: 6.4pt;
      color: var(--navy);
      font-weight: 700;
      line-height: 1.2;
    }

    /* Two-column internal splits */
    .split-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2.2mm;
    }
    .info-pill-box {
      background: #F8FAFC;
      border: 0.25mm solid var(--pale);
      border-radius: 1.5mm;
      padding: 1.7mm 2.1mm;
    }
    .ref-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 3mm;
    }
    .ref-list {
      flex: 1;
      font-size: 6.9pt;
      line-height: 1.32;
      color: var(--ink);
    }
    .qr-card {
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      background: #FFFFFF;
      border: 0.3mm solid var(--pale);
      border-radius: 1.5mm;
      padding: 1.2mm 1.6mm;
    }
    .qr-lbl {
      font-size: 6.2pt;
      font-weight: 800;
      color: var(--navy);
      margin-top: 0.6mm;
      text-align: center;
    }

    /* Footer */
    .footer {
      border-top: 0.45mm solid var(--navy);
      padding-top: 1.4mm;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.3pt;
      color: var(--muted);
    }
    .footer strong { color: var(--navy); }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- HEADER -->
    <header class="header">
      <div class="header-left">
        <div class="header-kicker">임베디드시스템 Term Project · 강남대학교 ICT융합공학부</div>
        <h1 class="header-title">KCs 무천공 탈부착 모듈형 스마트 안전모 및 중앙 관제 시스템</h1>
        <div class="header-meta">
          <strong>팀명</strong> D4 (4팀) &nbsp;|&nbsp; <strong>팀원</strong> 한승완(팀장) · 한민서 · 한성우 · 유진혁 &nbsp;|&nbsp; <strong>구현</strong> Arduino Uno R3 × ATmega128 (TPK-128V2.4)
        </div>
      </div>
      <div class="header-logo">${sealSvg}</div>
    </header>

    <!-- KPI SUMMARY STRIP -->
    <section class="kpi-strip">
      <div class="summary-card">
        <div class="summary-lbl">한 줄 요약</div>
        <div class="summary-txt">KCs 안전모 천공 없이 탈부착해 낙하·충격·열사병을 0.1초 주기로 동시 관제하는 듀얼 MCU 안전 시스템</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">100%</div>
        <div class="kpi-lbl">초음파 정상 수신율<br/>(1,664 / 1,664 샘플)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">0.61%</div>
        <div class="kpi-lbl">정지 거리 변동계수 CV<br/>(평균 177.4 ± 1.1 cm)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">−100%</div>
        <div class="kpi-lbl">크로스토크 오탐 제거<br/>(526건 → 0건)</div>
      </div>
    </section>

    <!-- MAIN 2-COLUMN BODY -->
    <main class="main-grid">
      <!-- LEFT COLUMN: 1. 개요 / 2. 시스템 설계 및 구현 / 5. 참고문헌 -->
      <div class="col">
        <!-- 1. 개요 -->
        <section class="sec">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-num">1</span>
              <span class="sec-title">개요</span>
            </div>
            <span class="sec-sub">배경 · 한계 · 정량 목표</span>
          </div>
          <div class="sec-body">
            <div class="split-2">
              <div>
                <div class="sub-h">프로젝트 배경 및 필요성</div>
                <p class="p-txt">건설·산업현장의 추락·낙하물·온열질환 재해가 지속되나 일반 안전모는 수동 방호에 그쳐 실시간 위험 경고와 관리자 관제가 불가함(KOSHA 재해 기준).</p>
                <div class="sub-h" style="margin-top:1.8mm;">기존 방식의 한계</div>
                <ul class="ul-tight ul-slate">
                  <li>상용 일체형 스마트 안전모는 대당 30~45만 원 고가로 보급·교체 부담</li>
                  <li>모체 천공·나사 고정 개조 시 KCs 안전인증 및 AC 20kV 절연 성능 훼손</li>
                </ul>
                <div class="sub-h" style="margin-top:1.8mm;">프로젝트 목표</div>
                <ul class="ul-tight">
                  <li>무천공 탈부착 외피 및 듀얼 MCU UART0(9600 bps, 오차 0.0%) 통합 구현</li>
                  <li>초음파 크로스토크 오탐률 0% 및 정지 거리 변동계수(CV) 1.0% 이하 확보</li>
                  <li>4분 연속 실측에서 3대 위험(낙하·열사병·충격) 간섭 없이 100% 분리 검출</li>
                </ul>
              </div>
              <div class="fig-box" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="sub-h" style="margin-bottom:1.2mm;">
                  <span>탈부착 외피 시제품</span>
                  <span class="video-cue">▶ 영상 Slide 2</span>
                </div>
                <div class="photo-pair">
                  <div class="photo-item">
                    <img src="assets/optimized/fig1_before_case.jpg" alt="케이스 장착 전" />
                    <span class="photo-tag">케이스 장착 전</span>
                  </div>
                  <div class="photo-item">
                    <img src="assets/optimized/fig1_after_case.jpg" alt="케이스 장착 후" />
                    <span class="photo-tag">탈부착 외피 후</span>
                  </div>
                </div>
                <div class="fig-cap">그림 1. 무천공 스마트 안전모 (외피 장착 전 · 후)</div>
              </div>
            </div>
          </div>
        </section>

        <!-- 2. 시스템 설계 및 구현 -->
        <section class="sec sec-grow">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-num">2</span>
              <span class="sec-title">시스템 설계 및 구현</span>
            </div>
            <span class="sec-sub">듀얼 MCU 회로 · 포트 분리 · 비블로킹 FSM</span>
          </div>
          <div class="sec-body">
            <div>
              <div class="sub-h">전체 시스템 구성도 및 포트 무충돌 회로</div>
              <div class="fig-box">
                ${fig2Svg}
                <div class="fig-cap">그림 2. 듀얼 MCU(Arduino Uno R3 ↔ ATmega128) 시스템 블록도 및 포트 무충돌 회로 구조</div>
              </div>
            </div>

            <div>
              <div class="sub-h">하드웨어 구성</div>
              <table class="tbl">
                <thead>
                  <tr>
                    <th style="width:27%;">구성요소</th>
                    <th style="width:39%;">역할</th>
                    <th style="width:34%;">연결 핀 · 통신</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="b-navy">Arduino Uno R3</td>
                    <td>헬멧 센서 계측 · 로컬 3종 경보 출력</td>
                    <td>16MHz · D1(TX)/D4(RX) 9600bps</td>
                  </tr>
                  <tr>
                    <td class="b-navy">HC-SR04 · 5방향 택트</td>
                    <td>상단 낙하물(≤30cm/급접근) · 5방향 충격</td>
                    <td>D2/D3 · D6~D10 (N/S/E/W/TOP)</td>
                  </tr>
                  <tr>
                    <td class="b-navy">내 · 외부 DHT11</td>
                    <td>두부·외기 온습도 및 체감온도 LUT 비교</td>
                    <td>Uno A0(내부) · ATmega PF1(외부)</td>
                  </tr>
                  <tr>
                    <td class="b-navy">ATmega128 (TPK-128)</td>
                    <td>중앙 관제 · 우선순위 판정 · EEPROM 저장</td>
                    <td>14.7456MHz · PE0/PE1 (UART0)</td>
                  </tr>
                  <tr>
                    <td class="b-navy">LCD·LED·FND·부저·버튼</td>
                    <td>상태 표시 · 8인(W03) 경보 · 음소거/이력</td>
                    <td>PA/PC · PD · PB/PG · PE3 · PE4~7</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <div class="sub-h">소프트웨어 동작 흐름</div>
              <div class="fig-box">
                ${fig3Svg}
                <div class="fig-cap">그림 3. 듀얼 MCU 비블로킹 동작 흐름도 및 위험 우선순위 판정</div>
              </div>
            </div>

            <div>
              <div class="sub-h">핵심 구현 기술</div>
              <ul class="ul-tight">
                <li><strong>다중 타이머·인터럽트 비블로킹:</strong> Timer0(64Hz 점멸·골든타임), Timer1(1ms), Timer2(2ms FND 스캔), Timer3(µs DHT 캡처·부저 주파수), USART0_RX 64B 링버퍼 및 INT4~7 외부 인터럽트로 블로킹 지연 제거</li>
                <li><strong>신호 무결성 · 연산 최적화:</strong> 풀업 플로팅 검사+5µs 크로스토크 차단, 온도 보정 음속 <code>c(T)=331.3+0.606T</code>, 512B <code>PROGMEM</code> 16×16 체감온도 LUT로 8비트 MCU 부동소수점 부하 제거</li>
              </ul>
            </div>
          </div>
        </section>

        <!-- 5. 참고문헌 및 자료 -->
        <section class="sec">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-num">5</span>
              <span class="sec-title">참고문헌 및 자료</span>
            </div>
            <span class="sec-sub">웹 3D CAD · 배선 시뮬레이터 QR</span>
          </div>
          <div class="sec-body">
            <div class="ref-row">
              <div class="ref-list">
                [1] 김유신 (2026), "공기질 IoT 센서를 이용한 열사병 예방관제 시스템", 사물인터넷융복합논문지, Vol.12, No.1, pp.147–155.<br/>
                [2] Stull, R. (2011), "Wet-Bulb Temperature from Relative Humidity and Air Temperature", J. Appl. Meteorol. Climatol., 50(11), pp.2267–2269.<br/>
                [3] 강남대 임베디드시스템 강의자료 Ch2~13(tpk_lcd8.h), ATmega128·HC-SR04·DHT11·VL53L1X Datasheet, KOSHA 폭염 가이드.
              </div>
              <div class="qr-card">
                ${qrSvg}
                <div class="qr-lbl">웹 3D CAD · 시뮬레이터<br/>(~27.01.08 열람)</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT COLUMN: 3. 결과 및 문제점 해결 방법 / 4. 결론 및 향후 발전 방향 -->
      <div class="col">
        <!-- 3. 결과 및 문제점 해결 방법 -->
        <section class="sec sec-grow">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-num">3</span>
              <span class="sec-title">결과 및 문제점 해결 방법</span>
            </div>
            <span class="sec-sub">실물 통합 시연 · 정량 데이터 분석 · 트러블슈팅</span>
          </div>
          <div class="sec-body">
            <div>
              <div class="sub-h">
                <span>실험 환경 및 결과</span>
                <span class="video-cue">▶ 영상 Slide 3~6 (물체 · 충격 · 체온 시연)</span>
              </div>
              <p class="p-txt">2026.12.03 실물 Uno–ATmega128(ISP 분리) 연동 및 PC 실시간 진단기로 개선 전(N=12,192)·후(N=7,644) 비교 및 최종 4분 연속 통합 실측(N=1,664)을 수행해 3대 위험의 무간섭 분리 검출을 입증하였다 (그림 4, 5).</p>
            </div>

            <!-- Fig 4 + Fig 5 -->
            <div class="split-2">
              <div class="fig-box">
                <div class="photo-pair">
                  <div class="photo-item tall">
                    <img src="assets/optimized/fig4_system_live.jpg" alt="통합 실물 동작" />
                    <span class="photo-tag">통합 실물·진단기(C178)</span>
                  </div>
                  <div class="photo-item tall">
                    <img src="assets/optimized/fig4_fall_demo.jpg" alt="낙하물 경보 시연" />
                    <span class="photo-tag">LCD W03:FALL! 021cm</span>
                  </div>
                </div>
                <div class="fig-cap">그림 4. 완성 시스템 통합 동작 및 낙하물 경보 실물 시연</div>
              </div>

              <div class="fig-box">
                ${fig5Svg}
                <div class="fig-cap">그림 5. 4분 연속 실측 센서 및 3대 위험 트리거 (N=1,664)</div>
              </div>
            </div>

            <!-- 3-Hazard Experimental Summary Strip -->
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:2mm;">
              <div class="info-pill-box" style="border-left:0.8mm solid #2F6FDE;">
                <div style="font-size:7.3pt; font-weight:800; color:#14284B;">낙하물 경보 (FALL)</div>
                <div style="font-size:7.0pt; color:#475569; margin-top:0.5mm;"><strong style="color:#2F6FDE;">6회</strong> 발동 · 누적 33.7 s · 최소 27 cm<br/>W03:FALL! · 03.F1 · 3단 비프</div>
              </div>
              <div class="info-pill-box" style="border-left:0.8mm solid #7FB0FF;">
                <div style="font-size:7.3pt; font-weight:800; color:#14284B;">열사병 경보 (HEAT)</div>
                <div style="font-size:7.0pt; color:#475569; margin-top:0.5mm;"><strong style="color:#2F6FDE;">3회</strong> 발동 · 누적 13.6 s · 최대 40.4°C<br/>36.0°C 초과 즉시 고주파 트릴</div>
              </div>
              <div class="info-pill-box" style="border-left:0.8mm solid #14284B;">
                <div style="font-size:7.3pt; font-weight:800; color:#14284B;">5방향 충격 (119)</div>
                <div style="font-size:7.0pt; color:#475569; margin-top:0.5mm;"><strong style="color:#2F6FDE;">1회</strong> 북쪽(N·D6) · 채널 간섭 0건<br/>DIR:N · n.119 · 119 사이렌 출력</div>
              </div>
            </div>

            <!-- Fig 6 + Fig 7 + Hero Metric Callout -->
            <div class="analysis-row">
              <div class="fig-box">
                ${fig6Svg}
                <div class="fig-cap">그림 6. 개선 전 · 후 구간별 정지 CV 추이</div>
              </div>

              <div class="fig-box" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="fig7-wrap">
                  <div>${fig7Svg}</div>
                  <div class="stat-callout">
                    <div class="stat-title">핵심 개선 수치</div>
                    <div class="stat-item">
                      <div class="stat-num">−100%</div>
                      <div class="stat-desc">오탐·미연결 제거<br/>526 → 0건</div>
                    </div>
                    <div class="stat-item">
                      <div class="stat-num">−54%</div>
                      <div class="stat-desc">정지 거리 CV 축소<br/>1.33 → 0.61%</div>
                    </div>
                    <div class="stat-item">
                      <div class="stat-num">7.22 cm</div>
                      <div class="stat-desc">음속 보정 c(T) 오차<br/>vs 고정 340 m/s</div>
                    </div>
                  </div>
                </div>
                <div class="fig-cap">그림 7. 개선 전 · 후 오차율 · CV 비교 (v4)</div>
              </div>
            </div>

            <!-- Problem & Solution Table -->
            <div>
              <div class="sub-h">문제점 및 해결 방법</div>
              <table class="tbl">
                <thead>
                  <tr>
                    <th class="th-prob" style="width:22%;">문제점</th>
                    <th class="th-prob" style="width:27%;">원인</th>
                    <th class="th-sol" style="width:31%;">해결 방법</th>
                    <th class="th-sol" style="width:20%;">개선 결과</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="b-slate">포트 충돌 · UART0 불통</td>
                    <td>PA 공용 할당 깨짐 · ISP↔PE0/PE1 간섭</td>
                    <td>PA/PC·PD·PB/PG 완전 분리 · 업로드 후 ISP 분리</td>
                    <td class="b-blue">깨짐 0건 · 통신 100%</td>
                  </tr>
                  <tr>
                    <td class="b-slate">초음파 미연결 크로스토크</td>
                    <td>ECHO 플로팅 시 TRIG 간섭(3~9cm 오탐)</td>
                    <td>측정 전 풀업 플로팅 검사 + 5µs 차단 로직</td>
                    <td class="b-blue">오탐 526→0건 (−100%)</td>
                  </tr>
                  <tr>
                    <td class="b-slate">부저 잡음 · 택트 고착</td>
                    <td>수동 부저 DC 구동 · 4핀 인접 다리 오결선</td>
                    <td>Timer3/tone() 3종 분리 · 대각선 2핀 결선</td>
                    <td class="b-blue">3종 분리 · 오탐 0건</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- 4. 결론 및 향후 발전 방향 -->
        <section class="sec">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-num">4</span>
              <span class="sec-title">결론 및 향후 발전 방향</span>
            </div>
            <span class="sec-sub">목표 달성도 · 한계 · 고도화 로드맵</span>
          </div>
          <div class="sec-body">
            <div>
              <div class="sub-h">결론</div>
              <p class="p-txt">KCs 무천공 스마트 안전모(Uno), 중앙 관제 보드(ATmega128), 3D CAD 시뮬레이터, PC 실시간 진단기를 통합 구현하고 4분(1,664샘플) 실측에서 낙하 6회·열사병 3회(40.4°C)·충격 1회를 간섭 없이 검출하며 오탐 0건을 달성하였다.</p>
            </div>

            <div>
              <div class="sub-h">목표 대비 달성도</div>
              <table class="tbl">
                <thead>
                  <tr>
                    <th style="width:45%;">목표 (개요와 동일)</th>
                    <th style="width:40%;">실측 결과 (수치)</th>
                    <th style="width:15%; text-align:center;">달성도</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>무천공 탈부착 · 듀얼 MCU UART0 통합</td>
                    <td>전 포트 무충돌 · 9600bps 오차 0.0%</td>
                    <td class="b-blue" style="text-align:center;">● 달성</td>
                  </tr>
                  <tr>
                    <td>초음파 오탐률 0% · 정지 거리 CV ≤ 1.0%</td>
                    <td>오탐 0.00% (0/7,644) · CV 0.61%</td>
                    <td class="b-blue" style="text-align:center;">● 달성</td>
                  </tr>
                  <tr>
                    <td>3대 위험(낙하·열사병·충격) 100% 분리 검출</td>
                    <td>FALL 6회 · HEAT 3회 · 119 1회 (간섭 0건)</td>
                    <td class="b-blue" style="text-align:center;">● 달성</td>
                  </tr>
                </tbody>
              </table>
              <div style="font-size:6.8pt; color:var(--muted); text-align:right; margin-top:0.8mm;">
                <span class="b-blue">●</span> 달성 &nbsp;&nbsp; <span style="color:var(--lblue); font-weight:800;">◐</span> 부분 달성 &nbsp;&nbsp; <span style="color:var(--slate); font-weight:800;">○</span> 미달성
              </div>
            </div>

            <div class="split-2">
              <div class="info-pill-box">
                <div class="sub-h">현재 한계</div>
                <ul class="ul-tight ul-slate">
                  <li>HC-SR04 유효 탐지(~2m) 및 음속 한계로 자유낙하 시 잔여 회피 시간 약 0.20초</li>
                  <li>유선 UART 연결 및 틈새 택트 기반 단발 충격 감지 구조</li>
                </ul>
              </div>
              <div class="info-pill-box">
                <div class="sub-h">향후 발전 방향</div>
                <ul class="ul-tight">
                  <li>광학 ToF/LiDAR(VL53L1X) 교체로 4m+ 원거리·고속 선제 회피 확보</li>
                  <li>3축 가속도계(MPU-6050)·BLE/LoRa 무선·SMD PCB 일체화로 다중 관제</li>
                  <li>무천공 모듈화 구조를 발전시켜 건설 현장뿐 아니라 일상 속 자전거·스마트 모빌리티 헬멧으로 확대 적용</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- BOTTOM TEAM ROLE STRIP -->
    <footer class="footer">
      <div><strong>팀원 역할:</strong> 한승완(팀장) 듀얼 MCU 설계·UART0 연동·검증 &nbsp;·&nbsp; 한민서 무천공 외피·체감온도 LUT·PC 진단기 &nbsp;·&nbsp; 한성우 3D CAD·웹 시뮬레이터·펌웨어·데이터 분석 &nbsp;·&nbsp; 유진혁 센서 선정·포트 무충돌 배선·HW 조립</div>
      <div><strong>D4 (4팀)</strong> · 2026-12</div>
    </footer>
  </div>
</body>
</html>
`;

fs.writeFileSync(OUT_HTML, html, 'utf8');
console.log('Generated HTML:', OUT_HTML);
