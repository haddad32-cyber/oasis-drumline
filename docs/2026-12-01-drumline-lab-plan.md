# Drumline Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A no-install browser app that simulates ant alarm drumming on wood, detects it, records/replays it to receivers, runs blinded trials, and can listen to a real piezo mic.

**Architecture:** Plain classic `<script>` files sharing one `window.Drumline` namespace (ES modules break on `file://`). Pure signal code (`dsp.js`, `detector.js`) also exports via `module.exports` so Node can unit-test it. Simulation, audio I/O and UI are separate files.

**Tech Stack:** HTML/CSS/JS, Canvas 2D, Web Audio API, Node's built-in `node:test` for unit tests.

**Spec:** `docs/2026-12-01-drumline-lab-design.md`

## Global Constraints
- Opens by double-clicking `index.html`; no build, no server, no network.
- Everything simulated is labelled "(simulated)".
- Sim sample rate 8000 Hz. Detector defaults: pulse spacing 15–80 ms, ≥4 pulses per burst; all adjustable.

## Review Focus
1. Mic permission denied / no input device → clear message, app keeps working in sim mode.
2. Replay pressed with no recording → button disabled, no error.
3. Footstep-like isolated ticks and random knocks must not trigger the alarm caption (test: `noise only → 0 bursts`).
4. Two bursts close together are reported as two bursts, not merged (test: gap > maxGap splits).
5. Exporting an empty log → CSV with header only.

---

### Task 1: DSP + detector (`js/dsp.js`, `js/detector.js`, `tests/dsp.test.js`)
**Produces:**
- `synthBurst(sr, {pulses, intervalMs, amp, freqHz, jitterMs}) -> Float32Array`
- `synthTap(sr, amp) -> Float32Array`, `synthNoise(n, sr, {hum, level, rng}) -> Float32Array`
- `envelope(x: Float32Array, sr, winMs=3) -> Float32Array`
- `pickPulses(env, sr, {threshold, refractoryMs=8}) -> number[]` (seconds)
- `groupBursts(times, {minGapMs=15, maxGapMs=80, minPulses=4}) -> {start, end, count, meanIntervalMs}[]`
- `encodeWav(x, sr) -> ArrayBuffer`, `toCSV(rows: object[], cols: string[]) -> string`
- `class Detector({sr, threshold, minGapMs, maxGapMs, minPulses})` with `push(chunk) -> bursts[]` (streaming; bursts confirmed once idle > maxGapMs) and `pulses` (recent pulse times).

- [ ] Tests: burst of 8 pulses @40 ms in noise → 1 burst, count ≥ 7; noise + 5 isolated taps 400 ms apart → 0 bursts; two bursts 500 ms apart → 2; pulses 200 ms apart → 0 bursts; WAV header "RIFF"/"WAVE", length 44+2n; `toCSV([],["a"]) === "a\n"`; streaming Detector fed in 256-sample chunks finds same burst.
- [ ] Run `node --test tests/` → fail, implement, pass. Commit.

### Task 2: Simulation + audio (`js/sim.js`, `js/audio.js`)
**Produces:** `class Bridge({id, x, y, w, h, nAnts})` with `ants[]`, `update(dt)`, `draw(ctx)`, `stimulate(xNorm, strength, now)`; `class World` holding `sender`, `receiver` bridges, a rolling `WoodSignal` (8 kHz buffer that accepts injected Float32Arrays at a time and returns chunks per frame), `stats {freezes, runs, visits}`. Receiver model: felt = strength·exp(-|dx|/0.35); if felt > 0.15 ant freezes (p 0.5) for 1–3 s else runs at 2.5× for 1.5 s; ants that run head toward the source (visit counted within 0.08).
`Audio`: `startMic() -> Promise` (AnalyserNode/ScriptProcessor feeding chunks resampled to 8 kHz), `stopMic()`, `play(x, sr)`.
- [ ] Manual check in browser (Task 4).

### Task 3: UI (`index.html`, `css/style.css`, `js/app.js`)
Header, canvas with two bridges, scrolling trace with pulse ticks, caption bar, controls: Disturb sender, Record/Stop, Mark event (prompt note), Replay to receivers, Blinded trial (Play hidden → score buttons Froze/Ran/Nothing → Reveal), Source toggle Simulated/Microphone, sliders (threshold, min/max spacing, min pulses), stats panel, log table, exports (WAV, events CSV, trials CSV). Matched-taps control = same pulse count/amplitude, random spacing 90–250 ms.
- [ ] Commit.

### Task 4: Browser verification
- [ ] Open via built-in browser preview; disturb → caption appears; record → replay → receiver stats change; trial flow; noise-only 30 s → no caption; no console errors.
