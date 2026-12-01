# Drumline Lab — design

## Intent
"Ants are talking" — build the first piece of an ant translator *before* owning any ants or sensors.
Drumline Lab is a browser app that shows the whole loop from the research plan — **sender drums → vibration
is recorded → detector says "Alarm drumming detected" → the recording is replayed to other ants → they react** —
on simulated ants today, and on real wood (via a cheap piezo contact mic) tomorrow, with the same detector and UI.

Why: something to see, test and show to potential partners (a university lab, Oasis Agritech) now, which grows
into the real instrument instead of being thrown away.

## Goals
1. **Two wooden bridges on screen.** Bridge 1 (sender) and Bridge 2 (receivers), each with ~10–15 animated ants.
2. **Simulated vibration.** Click an ant on Bridge 1 (or press *Disturb*) and it drums: bursts of pulses
   injected into a simulated wood signal, together with realistic noise (footstep ticks, random knocks, hum).
3. **Live vibration trace.** Scrolling oscilloscope of the wood signal, with detected pulses marked.
4. **Drum detector.** Envelope → pulse picking → burst grouping, judged on pulse spacing, pulses-per-burst and
   strength. When a burst matches, the caption reads **"Alarm drumming detected (simulated)"**. Thresholds are
   adjustable sliders; defaults are placeholders, not published values.
5. **Record / Mark event / Replay.** Record captures the signal + events; Mark adds a timestamped operator note;
   Replay plays a saved recording into Bridge 2.
6. **Receiver model.** Ants on Bridge 2 that "feel" a replayed burst (stronger nearer the source, fading with
   distance) freeze or speed up, with randomness. Responses are counted (freezes, speed change, visits to source).
7. **Blinded trial mode.** App randomly plays one of: recorded drumming / matched artificial taps / silence. You
   score what you saw, then it reveals what played. Results table accumulates across trials.
8. **Real-wood mode.** Switch input to the computer's microphone/line-in (a piezo on wood). Same trace, same
   detector. Replay sends audio to the speaker output (later: a vibration actuator).
9. **Export.** Recordings as WAV, event log + trial results as CSV.

## Non-goals (for now)
- "Hide" and "rain is coming" experiments, farm probes (trays, palms), machine learning, video sync.
- Re-analysing the published carpenter-ant dataset (planned second step, separate tool).

## Anti-goals
- Overclaiming. Everything simulated is labelled simulated; the receiver model is a toy, not ant science.
- Needing installs, accounts or a server.

## Constraints
- One folder, opens by double-clicking `index.html`; plain HTML/CSS/JS, no build step, works offline in Chrome/Edge.
- Mic mode needs the browser's microphone permission (works from a local file in Chrome; otherwise via a tiny
  local server).

## Approaches considered
- **A. Browser app with simulated ants + real-mic mode — chosen.** Showable today, the detector and UI carry over
  to hardware. Trade-off: behaviour is modelled, not measured.
- B. Python toolkit re-analysing the published dataset. Grounded but nothing to see; kept as step 2.
- C. Explainer page for partners. Recruits help but isn't a tool.

## Left to the builder (my calls)
- Name "Drumline" and visual style (warm wood tones, dark lab-instrument trace).
- Sample rate 8 kHz for simulation; default detector: pulses 15–80 ms apart, ≥4 pulses per burst.
- Receiver model parameters (detection threshold, distance falloff, freeze vs run probability ≈ 50/50).
- Folder: `G:\My Drive\Drumline\`.
