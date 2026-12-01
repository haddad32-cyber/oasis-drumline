// Drumline — signal processing: synthesis, envelope, pulse picking, burst grouping, export helpers.
// Works as a browser classic script (window.Drumline) and as a Node module (for tests).
(function (root) {
  'use strict';

  // ---- synthesis -------------------------------------------------------
  // One "knock" on wood: a short decaying resonance.
  function synthPulse(sr, amp, freqHz, tauMs) {
    const n = Math.round(sr * (tauMs * 6) / 1000);
    const out = new Float32Array(n);
    const tau = (tauMs / 1000) * sr;
    for (let i = 0; i < n; i++) {
      out[i] = amp * Math.exp(-i / tau) * Math.sin((2 * Math.PI * freqHz * i) / sr);
    }
    return out;
  }

  // A drumming burst: `pulses` knocks every `intervalMs` (± jitter, slight amplitude wobble).
  function synthBurst(sr, opts) {
    const o = Object.assign({ pulses: 8, intervalMs: 40, amp: 0.8, freqHz: 700, jitterMs: 3, tauMs: 1.5, rng: Math.random }, opts);
    const onsets = [];
    let t = 0;
    for (let k = 0; k < o.pulses; k++) {
      onsets.push(t);
      t += o.intervalMs + (o.rng() * 2 - 1) * o.jitterMs;
    }
    return synthAt(sr, onsets, o);
  }

  // Pulses at explicit onset times (ms). Used for bursts and "matched artificial taps".
  function synthAt(sr, onsetsMs, opts) {
    const o = Object.assign({ amp: 0.8, freqHz: 700, tauMs: 1.5, rng: Math.random }, opts);
    const last = onsetsMs.length ? onsetsMs[onsetsMs.length - 1] : 0;
    const out = new Float32Array(Math.round(sr * (last + o.tauMs * 8) / 1000) + 1);
    for (const ms of onsetsMs) {
      const p = synthPulse(sr, o.amp * (0.85 + 0.3 * o.rng()), o.freqHz, o.tauMs);
      const off = Math.round((ms / 1000) * sr);
      for (let i = 0; i < p.length && off + i < out.length; i++) out[off + i] += p[i];
    }
    return out;
  }

  // A single footstep-like tick: lower, duller thump.
  function synthTap(sr, amp) {
    return synthPulse(sr, amp, 300, 2.5);
  }

  // Background: gaussian-ish noise plus mains-like hum.
  function synthNoise(n, sr, opts) {
    const o = Object.assign({ level: 0.02, hum: 0.02, humHz: 50, rng: Math.random, phase: 0 }, opts);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const g = (o.rng() + o.rng() + o.rng() - 1.5) * 1.15;
      out[i] = o.level * g + o.hum * Math.sin((2 * Math.PI * o.humHz * (i + o.phase)) / sr);
    }
    return out;
  }

  // ---- analysis ----------------------------------------------------------
  // Streaming peak envelope: max |x| over the last winMs.
  class EnvelopeFollower {
    constructor(sr, winMs) {
      this.n = Math.max(1, Math.round((sr * (winMs || 3)) / 1000));
      this.buf = new Float32Array(this.n);
      this.i = 0;
    }
    process(x) {
      const out = new Float32Array(x.length);
      for (let k = 0; k < x.length; k++) {
        this.buf[this.i] = Math.abs(x[k]);
        this.i = (this.i + 1) % this.n;
        let m = 0;
        for (let j = 0; j < this.n; j++) if (this.buf[j] > m) m = this.buf[j];
        out[k] = m;
      }
      return out;
    }
  }

  function envelope(x, sr, winMs) {
    return new EnvelopeFollower(sr, winMs).process(x);
  }

  // Streaming pulse picker: upward threshold crossings, one per refractory window.
  class PulsePicker {
    constructor(sr, opts) {
      this.sr = sr;
      this.threshold = opts.threshold;
      this.refractory = (opts.refractoryMs || 8) / 1000;
      this.above = false;
      this.last = -Infinity;
      this.n = 0; // samples seen
    }
    process(env) {
      const times = [];
      for (let k = 0; k < env.length; k++) {
        const t = (this.n + k) / this.sr;
        if (!this.above && env[k] >= this.threshold) {
          this.above = true;
          if (t - this.last >= this.refractory) {
            times.push(t);
            this.last = t;
          }
        } else if (this.above && env[k] < this.threshold * 0.6) {
          this.above = false;
        }
      }
      this.n += env.length;
      return times;
    }
  }

  function pickPulses(env, sr, opts) {
    return new PulsePicker(sr, opts).process(env);
  }

  // Group pulse times (seconds) into bursts whose spacing is within [minGapMs, maxGapMs].
  function groupBursts(times, opts) {
    const o = Object.assign({ minGapMs: 15, maxGapMs: 80, minPulses: 4 }, opts);
    const bursts = [];
    let group = [];
    const close = () => {
      if (group.length >= o.minPulses) {
        const start = group[0];
        const end = group[group.length - 1];
        bursts.push({ start, end, count: group.length, meanIntervalMs: ((end - start) / (group.length - 1)) * 1000 });
      }
      group = [];
    };
    for (const t of times) {
      if (!group.length) { group.push(t); continue; }
      const gap = (t - group[group.length - 1]) * 1000;
      if (gap < o.minGapMs) continue; // too close: treat as the same knock
      if (gap <= o.maxGapMs) group.push(t);
      else { close(); group.push(t); }
    }
    close();
    return bursts;
  }

  // ---- export helpers ------------------------------------------------------
  function encodeWav(x, sr) {
    const buf = new ArrayBuffer(44 + x.length * 2);
    const v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) {
      const s = Math.max(-1, Math.min(1, x[i]));
      v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buf;
  }

  function toCSV(rows, cols) {
    const esc = (val) => {
      const s = val === undefined || val === null ? '' : String(val);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    let out = cols.join(',') + '\n';
    for (const r of rows) out += cols.map((c) => esc(r[c])).join(',') + '\n';
    return out;
  }

  const api = { synthPulse, synthBurst, synthAt, synthTap, synthNoise, EnvelopeFollower, envelope, PulsePicker, pickPulses, groupBursts, encodeWav, toCSV };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Drumline = root.Drumline || {}; Object.assign(root.Drumline, api); }
})(this);
