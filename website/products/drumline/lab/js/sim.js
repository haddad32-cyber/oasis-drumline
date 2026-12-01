// Drumline — simulated wood strips ("bridges") and ants.
// The receiver model is a deliberately simple TOY, not ant science.
(function (root) {
  'use strict';
  const D = root.Drumline;

  // ---- WoodSignal: the vibration of one strip, generated chunk by chunk ----
  class WoodSignal {
    constructor(sr) {
      this.sr = sr;
      this.active = [];      // {data, pos, events:[{at (samples), amp, srcX}]}
      this.phase = 0;
      this.noiseLevel = 0.02;
      this.hum = 0.015;
      this.ambient = true;   // footsteps / random knocks
      this.ambientRate = 0.5; // events per second
    }
    // data: Float32Array at this.sr. pulses: [{t (s from start), amp}] felt by ants at srcX.
    inject(data, srcX, pulses) {
      this.active.push({ data, pos: 0, srcX, events: (pulses || []).map((p) => ({ at: Math.round(p.t * this.sr), amp: p.amp })) });
    }
    next(n) {
      const x = D.synthNoise(n, this.sr, { level: this.noiseLevel, hum: this.hum, phase: this.phase });
      this.phase += n;
      const events = [];
      if (this.ambient && Math.random() < this.ambientRate * (n / this.sr)) {
        const amp = 0.15 + Math.random() * 0.35;
        const srcX = Math.random();
        const tap = D.synthTap(this.sr, amp);
        this.inject(tap, srcX, [{ t: 0, amp: amp * 1.2 }]);
        if (Math.random() < 0.25) { // a double knock now and then
          const pad = new Float32Array(Math.round(this.sr * 0.12) + tap.length);
          pad.set(tap, pad.length - tap.length);
          this.inject(pad, srcX, [{ t: 0.12, amp: amp * 1.2 }]);
        }
      }
      for (const a of this.active) {
        const m = Math.min(n, a.data.length - a.pos);
        for (let i = 0; i < m; i++) x[i] += a.data[a.pos + i];
        for (const e of a.events) if (e.at >= a.pos && e.at < a.pos + n) events.push({ amp: e.amp, srcX: a.srcX });
        a.pos += n;
      }
      this.active = this.active.filter((a) => a.pos < a.data.length);
      return { x, events };
    }
    get busy() { return this.active.length > 0; }
  }

  // ---- Ants -----------------------------------------------------------------
  const FALL = 0.35;          // how fast felt vibration fades with distance (strip widths)
  const AROUSE = 1.2;         // accumulated "felt" needed to respond
  const DECAY = 0.3;          // seconds: arousal leak

  class Ant {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.h = Math.random() * Math.PI * 2;
      this.speed = 0.035 + Math.random() * 0.02;
      this.state = 'walk';
      this.until = 0;
      this.arousal = 0;
      this.legPhase = Math.random() * 10;
      this.target = null;
    }
  }

  class Bridge {
    constructor(opts) {
      this.id = opts.id;
      this.label = opts.label;
      this.ants = [];
      for (let i = 0; i < opts.nAnts; i++) this.ants.push(new Ant(0.05 + Math.random() * 0.9, 0.2 + Math.random() * 0.6));
      this.sourceX = opts.sourceX;   // pickup (bridge 1) or actuator (bridge 2)
      this.stats = { freezes: 0, runs: 0, visits: 0, spontaneous: 0 };
      this.ripples = [];             // visual: {x, y, t0}
      this.aspect = 6;               // strip width / height, set by the renderer
    }

    // A pulse travelling through the wood from srcX, with source amplitude amp.
    feel(amp, srcX, now) {
      for (const a of this.ants) {
        if (a.state === 'drum') continue;
        a.arousal += amp * Math.exp(-Math.abs(a.x - srcX) / FALL);
        a.lastSrc = srcX;
      }
    }

    respond(a, now) {
      a.arousal = 0;
      if (Math.random() < 0.5) {
        a.state = 'freeze'; a.until = now + 1 + Math.random() * 2;
        this.stats.freezes++;
      } else {
        a.state = 'run'; a.until = now + 1.5; a.target = a.lastSrc; a.visited = false;
        this.stats.runs++;
      }
    }

    startDrum(a, now, duration) {
      a.state = 'drum'; a.until = now + duration;
      this.ripples.push({ x: a.x, y: a.y, t0: now, until: now + duration });
    }

    update(dt, now) {
      const k = Math.exp(-dt / DECAY);
      for (const a of this.ants) {
        a.arousal *= k;
        if (a.state !== 'walk' && now >= a.until) {
          if (a.state === 'drum') { a.state = 'run'; a.until = now + 1.2; a.target = null; }
          else a.state = 'walk';
        }
        if (a.state === 'walk') {
          if (a.arousal > AROUSE) { this.respond(a, now); }
          else if (Math.random() < 0.02 * dt) { // spontaneous pause: baseline behaviour
            a.state = 'freeze'; a.until = now + 0.5 + Math.random(); this.stats.spontaneous++;
          }
        }
        let v = 0;
        if (a.state === 'walk') { a.h += (Math.random() - 0.5) * 3 * dt; v = a.speed; }
        else if (a.state === 'run') {
          v = a.speed * 2.5;
          if (a.target !== null && a.target !== undefined) {
            const dx = (a.target - a.x) * this.aspect, dy = 0.5 - a.y;
            const want = Math.atan2(dy, dx);
            let d = want - a.h; d = Math.atan2(Math.sin(d), Math.cos(d));
            a.h += Math.max(-4 * dt, Math.min(4 * dt, d));
            if (!a.visited && Math.abs(a.target - a.x) < 0.06) { a.visited = true; this.stats.visits++; }
          } else a.h += (Math.random() - 0.5) * 2 * dt;
        }
        if (v) {
          a.x += Math.cos(a.h) * v * dt;
          a.y += Math.sin(a.h) * v * dt * this.aspect;
          a.legPhase += v * dt * 400;
        }
        if (a.x < 0.03) { a.x = 0.03; a.h = Math.PI - a.h; }
        if (a.x > 0.97) { a.x = 0.97; a.h = Math.PI - a.h; }
        if (a.y < 0.15) { a.y = 0.15; a.h = -a.h; }
        if (a.y > 0.85) { a.y = 0.85; a.h = -a.h; }
      }
      this.ripples = this.ripples.filter((r) => now < r.until + 0.8);
    }

    antAt(xNorm, yNorm) {
      let best = null, bd = 0.05;
      for (const a of this.ants) {
        const d = Math.hypot((a.x - xNorm) * this.aspect, a.y - yNorm) / this.aspect;
        if (d < bd) { bd = d; best = a; }
      }
      return best;
    }
  }

  root.Drumline.WoodSignal = WoodSignal;
  root.Drumline.Bridge = Bridge;
})(this);
