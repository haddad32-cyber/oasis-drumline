// Drumline Lab — app wiring: loop, rendering, recorder, trials, exports.
(function () {
  'use strict';
  const D = window.Drumline;
  const SR = 8000;
  const TRACE_SEC = 4;
  const HIST_SEC = 6;
  const MAX_REC_SEC = 30;
  const PICKUP_X = 0.5;     // contact pickup on Bridge 1
  const ACTUATOR_X = 0.06;  // vibration actuator on Bridge 2
  const OBSERVE_SEC = 4.5;  // trial observation window

  const $ = (id) => document.getElementById(id);

  // ---- state ------------------------------------------------------------------
  const b1 = new D.Bridge({ id: 1, label: 'Bridge 1 — sender', nAnts: 12, sourceX: PICKUP_X });
  const b2 = new D.Bridge({ id: 2, label: 'Bridge 2 — receivers', nAnts: 14, sourceX: ACTUATOR_X });
  const wood1 = new D.WoodSignal(SR);
  const wood2 = new D.WoodSignal(SR);
  const audio = new D.AudioIO(SR);
  const params = { threshold: 0.25, minGapMs: 15, maxGapMs: 80, minPulses: 4 };
  const detector = new D.Detector(Object.assign({ sr: SR }, params));

  const st = {
    mode: 'sim', now: 0, carry: 0,
    trace1: new Float32Array(SR * TRACE_SEC), trace2: new Float32Array(SR * TRACE_SEC), tIdx: 0,
    hist: new Float32Array(SR * HIST_SEC), histAbs: 0,
    bursts: [],            // recent bursts for display
    clip: null,            // last detected drum clip {data, count, peak}
    rec: { on: false, chunks: [], len: 0, startT: 0, bursts: 0, data: null },
    log: [],
    trial: null, trials: [],
    actuatorGlow: 0,
    captionUntil: 0,
    replayLevel: 1.5, hear: true,
  };

  // ---- helpers ----------------------------------------------------------------
  const clock = () => new Date().toLocaleTimeString();
  function log(type, detail) {
    const row = { clock: clock(), t: detector.time.toFixed(2), type, detail };
    st.log.push(row);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${row.clock}</td><td>${row.t}</td><td class="t-${type}">${type}</td><td></td>`;
    tr.lastChild.textContent = detail;
    const body = $('logTable').tBodies[0];
    body.insertBefore(tr, body.firstChild);
  }
  function download(name, data, mime) {
    const url = URL.createObjectURL(new Blob([data], { type: mime }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function stamp() { return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'); }
  function peakOf(x) { let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m; }

  // Pulses inside a recorded signal, with their peak amplitudes, so replays can be "felt".
  function pulsesIn(x) {
    const env = D.envelope(x, SR);
    const times = D.pickPulses(env, SR, { threshold: Math.max(0.05, params.threshold * 0.8) });
    return times.map((t) => {
      const i0 = Math.round(t * SR); let m = 0;
      for (let i = i0; i < Math.min(env.length, i0 + 40); i++) m = Math.max(m, env[i]);
      return { t, amp: m };
    });
  }

  // Send a signal into Bridge 2 through the actuator.
  function playToBridge2(x, opts) {
    const lvl = st.replayLevel;
    const scaled = x.map((v) => v * lvl);
    const pulses = pulsesIn(x).map((p) => ({ t: p.t, amp: p.amp * lvl }));
    wood2.inject(scaled, ACTUATOR_X, pulses);
    if (!opts.blind) {
      st.actuatorGlow = st.now + x.length / SR;
      if (st.hear) audio.play(x, SR, Math.min(1, lvl * 0.7));
    }
  }

  // ---- sender drumming ----------------------------------------------------------
  function drum(ant) {
    if (st.mode !== 'sim' || ant.state === 'drum') return;
    const pulses = 6 + Math.floor(Math.random() * 7);
    const interval = 30 + Math.random() * 20;
    const onsets = []; let t = 0;
    for (let k = 0; k < pulses; k++) { onsets.push(t); t += interval + (Math.random() * 2 - 1) * 3; }
    const amp = 0.8;
    const sig = D.synthAt(SR, onsets, { amp });
    const gain = Math.exp(-Math.abs(ant.x - PICKUP_X) / 0.6); // weaker if far from the pickup
    wood1.inject(sig.map((v) => v * gain), ant.x, onsets.map((ms) => ({ t: ms / 1000, amp })));
    b1.startDrum(ant, st.now, t / 1000);
  }

  // ---- detection ---------------------------------------------------------------
  function onBurst(b) {
    st.bursts.push(b);
    const live = st.mode === 'mic';
    showCaption('alarm', `Alarm drumming detected ${live ? '(live input, unverified)' : '(simulated)'}`,
      `${b.count} pulses · ${b.meanIntervalMs.toFixed(0)} ms apart · ${((b.end - b.start) * 1000).toFixed(0)} ms burst`);
    log('burst', `${b.count} pulses, ${b.meanIntervalMs.toFixed(1)} ms spacing`);
    if (st.rec.on) st.rec.bursts++;
    // keep the clip for replays and trials
    const a0 = Math.round((b.start - 0.05) * SR), a1 = Math.round((b.end + 0.05) * SR);
    if (a0 >= st.histAbs - st.hist.length && a1 <= st.histAbs) {
      const out = new Float32Array(a1 - a0);
      for (let i = 0; i < out.length; i++) out[i] = st.hist[(a0 + i) % st.hist.length];
      st.clipSeq = (st.clipSeq || 0) + 1;
      const id = `${live ? 'live input clip' : 'simulated drum pattern'} ${String(st.clipSeq).padStart(3, '0')}`;
      st.clip = { data: out, count: b.count, peak: peakOf(out), id };
      $('btnTrial').disabled = !!st.trial;
      $('trialHelp').textContent = `Ready: ${id} (${b.count} pulses). The app will secretly play this clip, ${b.count} matched artificial taps, or silence.`;
      log('burst', `saved as ${id}`);
    }
  }

  function showCaption(kind, main, sub) {
    const c = $('caption');
    c.className = 'caption ' + kind;
    c.querySelector('.caption-main').textContent = main;
    c.querySelector('.caption-sub').textContent = sub;
    st.captionUntil = st.now + 3.5;
  }

  // ---- recorder ----------------------------------------------------------------
  function toggleRec() {
    const r = st.rec;
    if (!r.on) {
      Object.assign(r, { on: true, chunks: [], len: 0, startT: detector.time, bursts: 0 });
      $('btnRec').textContent = '■ Stop'; $('btnRec').classList.add('rec');
      log('mark', 'recording started');
    } else {
      r.on = false;
      const data = new Float32Array(r.len); let o = 0;
      for (const c of r.chunks) { data.set(c, o); o += c.length; }
      r.data = data; r.chunks = [];
      $('btnRec').textContent = '● Record'; $('btnRec').classList.remove('rec');
      $('btnReplay').disabled = data.length === 0;
      $('btnWav').disabled = data.length === 0;
      $('recInfo').textContent = `${(data.length / SR).toFixed(1)} s recorded · ${r.bursts} drum burst${r.bursts === 1 ? '' : 's'} detected in it.`;
      log('mark', `recording stopped (${(data.length / SR).toFixed(1)} s)`);
    }
  }

  // ---- blinded trials ----------------------------------------------------------
  function startTrial() {
    if (!st.clip || st.trial) return;
    const kinds = ['drumming', 'matched taps', 'silence'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind === 'drumming') playToBridge2(st.clip.data, { blind: true });
    else if (kind === 'matched taps') {
      const onsets = []; let t = 0;
      for (let k = 0; k < st.clip.count; k++) { onsets.push(t); t += 90 + Math.random() * 160; }
      playToBridge2(D.synthAt(SR, onsets, { amp: st.clip.peak }), { blind: true });
    }
    st.trial = { kind: kind === 'drumming' ? st.clip.id : kind, t0: st.now, before: Object.assign({}, b2.stats), n: st.trials.length + 1 };
    $('btnTrial').disabled = true;
    $('btnTrial').textContent = 'Observing Bridge 2…';
    log('trial', `trial ${st.trial.n} started (stimulus hidden)`);
  }

  function scoreTrial(score) {
    const tr = st.trial; if (!tr || !tr.after) return;
    const row = {
      n: tr.n, clock: clock(), scored: score, played: tr.kind,
      freezes: tr.after.freezes - tr.before.freezes,
      runs: tr.after.runs - tr.before.runs,
      visits: tr.after.visits - tr.before.visits,
    };
    st.trials.push(row);
    const el = document.createElement('tr');
    el.innerHTML = `<td>${row.n}</td><td>${row.scored}</td><td>${row.played}</td><td>${row.freezes}</td><td>${row.runs}</td><td>${row.visits}</td>`;
    $('trialTable').tBodies[0].appendChild(el);
    log('trial', `trial ${row.n}: you saw "${score}", played "${row.played}" (F${row.freezes} R${row.runs} V${row.visits})`);
    showCaption('info', `Revealed: ${row.played}`, `You scored “${score}”. Auto-count on Bridge 2: ${row.freezes} froze, ${row.runs} ran, ${row.visits} visited the source.`);
    st.trial = null;
    $('scoreBox').classList.add('hidden');
    $('btnTrial').disabled = false;
    $('btnTrial').textContent = 'Start hidden trial';
    summarizeTrials();
  }

  function summarizeTrials() {
    const by = {};
    for (const r of st.trials) {
      const cat = /clip|pattern/.test(r.played) ? 'drum clip' : r.played;
      const k = (by[cat] = by[cat] || { n: 0, resp: 0, said: 0 });
      k.n++; k.resp += r.freezes + r.runs; if (r.scored !== 'nothing') k.said++;
    }
    $('trialSummary').innerHTML = Object.keys(by).map((k) =>
      `<div><b>${k}</b>: ${by[k].n} trial${by[k].n > 1 ? 's' : ''}, ${(by[k].resp / by[k].n).toFixed(1)} responders avg, you saw a response ${Math.round(100 * by[k].said / by[k].n)}% of the time</div>`).join('');
  }

  // ---- input mode ----------------------------------------------------------------
  async function setMode(mode) {
    $('micMsg').classList.add('hidden');
    if (mode === 'mic') {
      try {
        await audio.startMic();
      } catch (e) {
        $('micMsg').textContent = 'Could not open the microphone: ' + (e.message || e.name) + '. Staying in simulated mode.';
        $('micMsg').classList.remove('hidden');
        return;
      }
    } else audio.stopMic();
    st.mode = mode;
    $('srcSim').classList.toggle('on', mode === 'sim');
    $('srcMic').classList.toggle('on', mode === 'mic');
    $('micBox').classList.toggle('hidden', mode !== 'mic');
    $('simBox').classList.toggle('hidden', mode !== 'sim');
    const badge = $('modeBadge');
    badge.textContent = mode === 'mic' ? 'LIVE INPUT · BRIDGE 2 SIMULATED' : 'SIMULATED ANTS';
    badge.className = 'badge ' + (mode === 'mic' ? 'live' : 'sim');
    $('arenaHint').textContent = mode === 'mic' ? 'Bridge 1 is now your real wood. Tap it to test.' : 'Click an ant on Bridge 1 to make it drum.';
    log('mark', mode === 'mic' ? 'switched to microphone input' : 'switched to simulated ants');
  }

  // ---- main loop -----------------------------------------------------------------
  let lastTs = 0;
  function frame(ts) {
    const dt = Math.min(0.1, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts; st.now += dt;
    const exact = dt * SR + st.carry; const n = Math.floor(exact); st.carry = exact - n;

    let x1;
    if (st.mode === 'sim') {
      const r = wood1.next(n); x1 = r.x;
      for (const e of r.events) b1.feel(e.amp, e.srcX, st.now);
    } else {
      x1 = audio.drain();
    }
    const r2 = wood2.next(n);
    for (const e of r2.events) b2.feel(e.amp, e.srcX, st.now);

    for (const b of detector.push(x1)) onBurst(b);
    for (let i = 0; i < x1.length; i++) st.hist[(st.histAbs + i) % st.hist.length] = x1[i];
    st.histAbs += x1.length;
    pushTrace(st.trace1, x1, st.histAbs);
    pushTrace2(r2.x);

    if (st.rec.on && x1.length) {
      st.rec.chunks.push(x1.slice()); st.rec.len += x1.length;
      if (st.rec.len >= SR * MAX_REC_SEC) toggleRec();
    }

    b1.update(dt, st.now); b2.update(dt, st.now);

    if (st.trial && !st.trial.after && st.now - st.trial.t0 >= OBSERVE_SEC) {
      st.trial.after = Object.assign({}, b2.stats);
      $('scoreBox').classList.remove('hidden');
      $('btnTrial').textContent = 'Score what you saw ↓';
    }
    if (st.captionUntil && st.now > st.captionUntil) {
      st.captionUntil = 0;
      const c = $('caption'); c.className = 'caption idle';
      c.querySelector('.caption-main').textContent = 'Listening to the wood…';
      c.querySelector('.caption-sub').textContent = `${st.bursts.length} burst${st.bursts.length === 1 ? '' : 's'} detected so far.`;
    }
    $('stFreeze').textContent = b2.stats.freezes; $('stRun').textContent = b2.stats.runs;
    $('stVisit').textContent = b2.stats.visits; $('stSpont').textContent = b2.stats.spontaneous;

    drawArena(); drawTraces();
    requestAnimationFrame(frame);
  }

  // trace1 shares the history clock; trace2 has its own write index.
  function pushTrace(buf, x, abs) {
    for (let i = 0; i < x.length; i++) buf[(abs - x.length + i) % buf.length] = x[i];
  }
  let t2Abs = 0;
  function pushTrace2(x) { t2Abs += x.length; pushTrace(st.trace2, x, t2Abs); }

  // ---- rendering ------------------------------------------------------------------
  const arena = $('arena'), actx = arena.getContext('2d');
  const traces = $('traces'), tctx = traces.getContext('2d');
  let woodTex = null, layout = null;

  function fit(c, ctx) {
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      if (c === arena) woodTex = null;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function makeWood(w, h) {
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const g = off.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#d9a463'); grad.addColorStop(0.5, '#c48a4a'); grad.addColorStop(1, '#a8723a');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18; g.strokeStyle = '#6b4220';
    for (let k = 0; k < 22; k++) {
      const y0 = Math.random() * h, amp = 2 + Math.random() * 5, f = 0.004 + Math.random() * 0.01, ph = Math.random() * 6;
      g.lineWidth = 0.6 + Math.random() * 1.4; g.beginPath();
      for (let x = 0; x <= w; x += 6) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp);
      g.stroke();
    }
    return off;
  }

  function drawArena() {
    const { w, h } = fit(arena, actx);
    const pad = 14, lab = 20;
    const sh = (h - pad * 3 - lab * 2) / 2, sw = w - pad * 2;
    layout = [
      { b: b1, x: pad, y: pad + lab, w: sw, h: sh },
      { b: b2, x: pad, y: pad * 2 + lab * 2 + sh, w: sw, h: sh },
    ];
    if (!woodTex) woodTex = makeWood(Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh)));
    actx.clearRect(0, 0, w, h);
    for (const L of layout) {
      L.b.aspect = L.w / L.h;
      actx.fillStyle = '#a8977f'; actx.font = '600 12px system-ui';
      actx.fillText(L.b.label + (L.b === b1 && st.mode === 'mic' ? ' (real wood via mic — sim ants shown for reference)' : ''), L.x, L.y - 7);
      actx.save();
      actx.globalAlpha = L.b === b1 && st.mode === 'mic' ? 0.45 : 1;
      actx.drawImage(woodTex, L.x, L.y, L.w, L.h);
      actx.restore();
      actx.strokeStyle = '#3a2d20'; actx.lineWidth = 2; actx.strokeRect(L.x, L.y, L.w, L.h);
      drawFixture(L);
      for (const r of L.b.ripples) drawRipple(L, r);
      for (const a of L.b.ants) drawAnt(L, a);
      if (L.b === b2 && st.trial && !st.trial.after) {
        actx.fillStyle = 'rgba(242,176,74,0.9)'; actx.font = '600 12px system-ui';
        actx.fillText('TRIAL RUNNING — watch the ants', L.x + L.w - 210, L.y - 7);
      }
    }
  }

  function drawFixture(L) {
    const cy = L.y + L.h / 2;
    if (L.b === b1) {
      const cx = L.x + PICKUP_X * L.w;
      actx.setLineDash([4, 3]); actx.strokeStyle = 'rgba(30,20,10,0.7)'; actx.lineWidth = 1.5;
      actx.beginPath(); actx.arc(cx, cy, L.h * 0.22, 0, Math.PI * 2); actx.stroke(); actx.setLineDash([]);
      actx.fillStyle = 'rgba(30,20,10,0.75)'; actx.font = '11px system-ui'; actx.fillText('pickup', cx - 17, cy + L.h * 0.22 + 13);
    } else {
      const cx = L.x + ACTUATOR_X * L.w;
      const glow = st.now < st.actuatorGlow;
      actx.fillStyle = glow ? '#f2b04a' : '#3b2b1b';
      if (glow) { actx.shadowColor = '#f2b04a'; actx.shadowBlur = 18; }
      actx.fillRect(cx - 14, cy - 18, 28, 36);
      actx.shadowBlur = 0;
      actx.fillStyle = glow ? '#201912' : '#a8977f'; actx.font = '10px system-ui';
      actx.save(); actx.translate(cx + 4, cy + 15); actx.rotate(-Math.PI / 2); actx.fillText('actuator', 0, 0); actx.restore();
    }
  }

  function drawRipple(L, r) {
    const age = st.now - r.t0;
    const cx = L.x + r.x * L.w, cy = L.y + r.y * L.h;
    for (let k = 0; k < 3; k++) {
      const a = (age * 2.5 + k / 3) % 1;
      const alive = st.now < r.until ? 1 : Math.max(0, 1 - (st.now - r.until) / 0.8);
      actx.strokeStyle = `rgba(255,90,60,${(1 - a) * 0.8 * alive})`; actx.lineWidth = 2;
      actx.beginPath(); actx.arc(cx, cy, 6 + a * L.h * 0.45, 0, Math.PI * 2); actx.stroke();
    }
  }

  function drawAnt(L, a) {
    const s = L.h * 0.15;
    let cx = L.x + a.x * L.w, cy = L.y + a.y * L.h;
    if (a.state === 'drum') { cx += Math.sin(st.now * 90) * 1.2; cy += Math.cos(st.now * 70) * 0.8; }
    actx.save(); actx.translate(cx, cy); actx.rotate(a.h);
    if (a.state === 'freeze') {
      actx.strokeStyle = 'rgba(108,196,216,0.9)'; actx.lineWidth = 1.5;
      actx.beginPath(); actx.arc(0, 0, s * 0.75, 0, Math.PI * 2); actx.stroke();
    }
    if (a.state === 'run') {
      actx.strokeStyle = 'rgba(242,176,74,0.55)'; actx.lineWidth = 2;
      actx.beginPath(); actx.moveTo(-s * 0.7, -s * 0.15); actx.lineTo(-s * 1.4, -s * 0.15);
      actx.moveTo(-s * 0.7, s * 0.15); actx.lineTo(-s * 1.3, s * 0.15); actx.stroke();
    }
    // legs
    actx.strokeStyle = '#1b0f07'; actx.lineWidth = Math.max(1, s * 0.06);
    const moving = a.state === 'walk' || a.state === 'run';
    for (let i = -1; i <= 1; i++) for (const side of [-1, 1]) {
      const sw = moving ? Math.sin(a.legPhase + i * 2 + (side > 0 ? Math.PI : 0)) * 0.25 : 0;
      const ang = side * (Math.PI / 2 + i * 0.5 + sw);
      actx.beginPath(); actx.moveTo(i * s * 0.08, 0);
      actx.lineTo(i * s * 0.08 + Math.cos(ang) * s * 0.45, Math.sin(ang) * s * 0.45); actx.stroke();
    }
    // antennae
    for (const side of [-1, 1]) {
      actx.beginPath(); actx.moveTo(s * 0.38, side * s * 0.05);
      actx.lineTo(s * 0.55, side * s * 0.2); actx.lineTo(s * 0.72, side * s * 0.14); actx.stroke();
    }
    // body: gaster, thorax, head
    const body = a.state === 'drum' ? '#3a0f08' : '#1b0f07';
    actx.fillStyle = body;
    ell(-s * 0.36, 0, s * 0.26, s * 0.19);
    ell(0, 0, s * 0.16, s * 0.09);
    ell(s * 0.3, 0, s * 0.13, s * 0.12);
    actx.fillStyle = 'rgba(255,220,180,0.18)'; ell(-s * 0.4, -s * 0.06, s * 0.1, s * 0.05);
    actx.restore();
  }
  function ell(x, y, rx, ry) { actx.beginPath(); actx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); actx.fill(); }

  function drawTraces() {
    const { w, h } = fit(traces, tctx);
    tctx.clearRect(0, 0, w, h);
    const rowH = h / 2;
    const rows = [
      { buf: st.trace1, abs: st.histAbs, label: st.mode === 'mic' ? 'Bridge 1 · live input (mic / piezo)' : 'Bridge 1 · contact pickup', marks: true },
      { buf: st.trace2, abs: t2Abs, label: 'Bridge 2 · actuator side', hidden: st.trial && !st.trial.after },
    ];
    rows.forEach((r, k) => {
      const y0 = k * rowH, mid = y0 + rowH / 2, half = rowH * 0.42;
      tctx.fillStyle = '#100c09'; tctx.fillRect(0, y0 + 1, w, rowH - 2);
      tctx.strokeStyle = '#2c2219'; tctx.lineWidth = 1;
      tctx.beginPath(); tctx.moveTo(0, mid); tctx.lineTo(w, mid); tctx.stroke();
      if (r.hidden) {
        tctx.fillStyle = '#a8977f'; tctx.font = '13px system-ui';
        tctx.fillText('Hidden during blinded trial', w / 2 - 80, mid + 4);
      } else {
        if (r.marks) {
          // threshold lines
          tctx.setLineDash([3, 4]); tctx.strokeStyle = 'rgba(242,176,74,0.35)';
          for (const sgn of [-1, 1]) { tctx.beginPath(); tctx.moveTo(0, mid - sgn * params.threshold * half); tctx.lineTo(w, mid - sgn * params.threshold * half); tctx.stroke(); }
          tctx.setLineDash([]);
          // burst spans
          const tNow = r.abs / SR, tL = tNow - TRACE_SEC;
          for (const b of st.bursts) {
            if (b.end < tL) continue;
            const xa = ((b.start - tL) / TRACE_SEC) * w, xb = ((b.end - tL) / TRACE_SEC) * w;
            tctx.fillStyle = 'rgba(255,90,60,0.16)'; tctx.fillRect(xa - 3, y0 + 2, xb - xa + 6, rowH - 4);
          }
        }
        const len = r.buf.length, per = len / w;
        tctx.strokeStyle = k === 0 ? '#f2b04a' : '#6cc4d8'; tctx.lineWidth = 1;
        tctx.beginPath();
        for (let px = 0; px < w; px++) {
          let mn = 1, mx = -1;
          const s0 = Math.floor(r.abs - len + px * per), s1 = Math.floor(r.abs - len + (px + 1) * per);
          for (let s = s0; s < s1; s++) { const v = r.buf[((s % len) + len) % len]; if (v < mn) mn = v; if (v > mx) mx = v; }
          if (mn > mx) mn = mx = 0;
          tctx.moveTo(px + 0.5, mid - Math.min(1.1, mx) * half); tctx.lineTo(px + 0.5, mid - Math.max(-1.1, mn) * half - 0.5);
        }
        tctx.stroke();
        if (r.marks) {
          const tNow = r.abs / SR, tL = tNow - TRACE_SEC;
          tctx.fillStyle = '#ff5a3c';
          for (const t of detector.pulses) if (t >= tL) tctx.fillRect(((t - tL) / TRACE_SEC) * w - 1, y0 + 4, 2, 8);
        }
      }
      tctx.fillStyle = '#a8977f'; tctx.font = '11px system-ui';
      tctx.fillText(r.label, 8, y0 + 16);
      tctx.fillText(`${TRACE_SEC} s`, w - 26, y0 + 16);
    });
  }

  // ---- controls ------------------------------------------------------------------
  arena.addEventListener('click', (e) => {
    if (!layout) return;
    const rect = arena.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const L = layout[0];
    if (px < L.x || px > L.x + L.w || py < L.y || py > L.y + L.h) return;
    const ant = b1.antAt((px - L.x) / L.w, (py - L.y) / L.h);
    if (ant) drum(ant);
  });
  $('btnDisturb').onclick = () => {
    const free = b1.ants.filter((a) => a.state !== 'drum');
    if (free.length) drum(free[Math.floor(Math.random() * free.length)]);
  };
  $('ambient').onchange = (e) => { wood1.ambient = wood2.ambient = e.target.checked; };
  $('srcSim').onclick = () => setMode('sim');
  $('srcMic').onclick = () => setMode('mic');
  $('gain').oninput = (e) => { audio.gain = +e.target.value; $('gainOut').textContent = e.target.value + '×'; };

  $('btnRec').onclick = toggleRec;
  $('btnReplay').onclick = () => {
    if (!st.rec.data || !st.rec.data.length) return;
    playToBridge2(st.rec.data, { blind: false });
    log('replay', `replayed ${(st.rec.data.length / SR).toFixed(1)} s recording at ${st.replayLevel}×`);
  };
  $('btnWav').onclick = () => st.rec.data && download(`drumline-recording-${stamp()}.wav`, D.encodeWav(st.rec.data, SR), 'audio/wav');
  $('level').oninput = (e) => { st.replayLevel = +e.target.value; $('lvlOut').textContent = (+e.target.value).toFixed(1) + '×'; };
  $('hear').onchange = (e) => { st.hear = e.target.checked; };

  const mark = () => {
    const note = $('markNote').value.trim() || '(no note)';
    log('mark', note); $('markNote').value = '';
  };
  $('btnMark').onclick = mark;
  $('markNote').addEventListener('keydown', (e) => { if (e.key === 'Enter') mark(); });

  $('btnTrial').onclick = startTrial;
  document.querySelectorAll('[data-score]').forEach((b) => { b.onclick = () => scoreTrial(b.dataset.score); });

  function bindSlider(id, out, key, fmt) {
    $(id).oninput = (e) => {
      params[key] = +e.target.value; $(out).textContent = fmt(+e.target.value); detector.setParams(params);
    };
  }
  bindSlider('thr', 'thrOut', 'threshold', (v) => v.toFixed(2));
  bindSlider('minGap', 'minOut', 'minGapMs', (v) => v + ' ms');
  bindSlider('maxGap', 'maxOut', 'maxGapMs', (v) => v + ' ms');
  bindSlider('minPulses', 'cntOut', 'minPulses', (v) => String(v));

  $('btnCsv').onclick = () => download(`drumline-events-${stamp()}.csv`, D.toCSV(st.log, ['clock', 't', 'type', 'detail']), 'text/csv');
  $('btnTrialCsv').onclick = () => download(`drumline-trials-${stamp()}.csv`, D.toCSV(st.trials, ['n', 'clock', 'scored', 'played', 'freezes', 'runs', 'visits']), 'text/csv');

  log('mark', 'Drumline Lab started (simulated ants)');
  requestAnimationFrame(frame);
})();
