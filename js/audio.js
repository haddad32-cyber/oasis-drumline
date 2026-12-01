// Drumline — real audio: microphone / piezo input and speaker / actuator output.
(function (root) {
  'use strict';

  class AudioIO {
    constructor(targetSr) {
      this.sr = targetSr;
      this.ctx = null;
      this.queue = [];
      this.gain = 10;
      this.frac = 0; // resampler position carry-over
    }
    ensureCtx() {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    async startMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser cannot access an audio input here.');
      const ctx = this.ensureCtx();
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      this.src = ctx.createMediaStreamSource(this.stream);
      this.proc = ctx.createScriptProcessor(2048, 1, 1);
      const ratio = ctx.sampleRate / this.sr;
      this.proc.onaudioprocess = (e) => {
        const inp = e.inputBuffer.getChannelData(0);
        const out = [];
        let p = this.frac;
        while (p + ratio <= inp.length) { // box-average each output sample's span (cheap anti-alias)
          const a = Math.floor(p), b = Math.floor(p + ratio);
          let s = 0; for (let i = a; i < b; i++) s += inp[i];
          out.push((s / Math.max(1, b - a)) * this.gain);
          p += ratio;
        }
        this.frac = p - inp.length;
        this.queue.push(Float32Array.from(out));
        e.outputBuffer.getChannelData(0).fill(0);
      };
      const mute = ctx.createGain(); mute.gain.value = 0;
      this.src.connect(this.proc); this.proc.connect(mute); mute.connect(ctx.destination);
    }
    stopMic() {
      if (this.proc) { this.proc.disconnect(); this.proc.onaudioprocess = null; this.proc = null; }
      if (this.src) { this.src.disconnect(); this.src = null; }
      if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
      this.queue = [];
    }
    drain() {
      const q = this.queue; this.queue = [];
      let n = 0; for (const c of q) n += c.length;
      const out = new Float32Array(n); let o = 0;
      for (const c of q) { out.set(c, o); o += c.length; }
      return out;
    }
    play(x, sr, volume) {
      const ctx = this.ensureCtx();
      const buf = ctx.createBuffer(1, x.length, sr);
      const ch = buf.getChannelData(0);
      const v = volume === undefined ? 1 : volume;
      for (let i = 0; i < x.length; i++) ch[i] = Math.max(-1, Math.min(1, x[i] * v));
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start();
    }
  }

  root.Drumline.AudioIO = AudioIO;
})(this);
