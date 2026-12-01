const test = require('node:test');
const assert = require('node:assert');
const D = require('../js/dsp.js');
const { Detector } = require('../js/detector.js');

const SR = 8000;
const DEF = { minGapMs: 15, maxGapMs: 80, minPulses: 4 };

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function place(dst, src, atSec) {
  const o = Math.round(atSec * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i];
}

function detect(x) {
  const env = D.envelope(x, SR);
  const thr = 0.25;
  return D.groupBursts(D.pickPulses(env, SR, { threshold: thr }), DEF);
}

test('a drumming burst in noise is detected as one burst', () => {
  const x = D.synthNoise(SR * 2, SR, { level: 0.02, hum: 0.02, rng: seeded(1) });
  place(x, D.synthBurst(SR, { pulses: 8, intervalMs: 40, amp: 0.8, rng: seeded(2) }), 0.5);
  const b = detect(x);
  assert.strictEqual(b.length, 1);
  assert.ok(b[0].count >= 7, `count ${b[0].count}`);
  assert.ok(Math.abs(b[0].meanIntervalMs - 40) < 6);
});

test('noise plus isolated footstep taps gives no burst', () => {
  const x = D.synthNoise(SR * 3, SR, { level: 0.02, hum: 0.02, rng: seeded(3) });
  for (let k = 0; k < 5; k++) place(x, D.synthTap(SR, 0.9), 0.3 + k * 0.4);
  assert.strictEqual(detect(x).length, 0);
});

test('two bursts 500 ms apart are reported separately', () => {
  const x = D.synthNoise(SR * 3, SR, { level: 0.02, rng: seeded(4) });
  place(x, D.synthBurst(SR, { pulses: 6, intervalMs: 35, amp: 0.8, rng: seeded(5) }), 0.3);
  place(x, D.synthBurst(SR, { pulses: 6, intervalMs: 35, amp: 0.8, rng: seeded(6) }), 1.0);
  assert.strictEqual(detect(x).length, 2);
});

test('slow taps (200 ms apart) are not drumming', () => {
  const x = D.synthNoise(SR * 3, SR, { level: 0.02, rng: seeded(7) });
  place(x, D.synthBurst(SR, { pulses: 8, intervalMs: 200, amp: 0.8, rng: seeded(8) }), 0.2);
  assert.strictEqual(detect(x).length, 0);
});

test('WAV encoding has a valid header and size', () => {
  const buf = D.encodeWav(new Float32Array(100), SR);
  const s = String.fromCharCode(...new Uint8Array(buf, 0, 4));
  const w = String.fromCharCode(...new Uint8Array(buf, 8, 4));
  assert.strictEqual(s, 'RIFF');
  assert.strictEqual(w, 'WAVE');
  assert.strictEqual(buf.byteLength, 44 + 200);
});

test('CSV with no rows is just the header', () => {
  assert.strictEqual(D.toCSV([], ['a', 'b']), 'a,b\n');
  assert.strictEqual(D.toCSV([{ a: 'x,y', b: 2 }], ['a', 'b']), 'a,b\n"x,y",2\n');
});

test('streaming detector finds the same burst in 256-sample chunks', () => {
  const x = D.synthNoise(SR * 2, SR, { level: 0.02, hum: 0.02, rng: seeded(9) });
  place(x, D.synthBurst(SR, { pulses: 8, intervalMs: 40, amp: 0.8, rng: seeded(10) }), 0.6);
  const det = new Detector({ sr: SR, threshold: 0.25, ...DEF });
  const found = [];
  for (let i = 0; i < x.length; i += 256) found.push(...det.push(x.subarray(i, i + 256)));
  assert.strictEqual(found.length, 1);
  assert.ok(found[0].start > 0.55 && found[0].start < 0.65, `start ${found[0].start}`);
});
