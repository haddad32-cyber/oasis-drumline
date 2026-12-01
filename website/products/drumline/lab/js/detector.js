// Drumline — streaming alarm-drumming detector.
// Feed it chunks of wood vibration; it returns bursts once they have finished.
(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./dsp.js') : root.Drumline;

  class Detector {
    constructor(opts) {
      this.sr = opts.sr;
      this.env = new D.EnvelopeFollower(opts.sr, opts.winMs || 3);
      this.picker = new D.PulsePicker(opts.sr, { threshold: opts.threshold, refractoryMs: opts.refractoryMs || 8 });
      this.setParams(opts);
      this.pending = [];   // pulses that may still belong to an unfinished burst
      this.pulses = [];    // recent pulse times (seconds) for display
      this.n = 0;
    }
    setParams(p) {
      if (p.threshold !== undefined) { this.threshold = p.threshold; if (this.picker) this.picker.threshold = p.threshold; }
      if (p.minGapMs !== undefined) this.minGapMs = p.minGapMs;
      if (p.maxGapMs !== undefined) this.maxGapMs = p.maxGapMs;
      if (p.minPulses !== undefined) this.minPulses = p.minPulses;
    }
    get time() { return this.n / this.sr; }
    push(chunk) {
      const times = this.picker.process(this.env.process(chunk));
      this.n += chunk.length;
      this.pending.push(...times);
      this.pulses.push(...times);
      const now = this.time;
      while (this.pulses.length && this.pulses[0] < now - 15) this.pulses.shift();

      if (!this.pending.length) return [];
      const lastPulse = this.pending[this.pending.length - 1];
      if ((now - lastPulse) * 1000 <= this.maxGapMs) return []; // burst may continue
      const bursts = D.groupBursts(this.pending, { minGapMs: this.minGapMs, maxGapMs: this.maxGapMs, minPulses: this.minPulses });
      this.pending = [];
      return bursts;
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { Detector };
  else { root.Drumline = root.Drumline || {}; root.Drumline.Detector = Detector; }
})(this);
