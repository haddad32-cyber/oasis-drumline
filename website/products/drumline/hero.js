// Drumline hero: a simulated ant drums on a wooden strip; the trace below shows
// the vibration and the detector's caption. Drawn in the site's ironbow ramp.
import { ironbowCss, loopWhileVisible } from "/assets/js/ironbow.js";

const canvas = document.getElementById("hero-canvas");
const viewer = document.getElementById("viewer");

function fit() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.max(1, Math.round(r.width * dpr));
  canvas.height = Math.max(1, Math.round(r.height * dpr));
}

// Burst schedule: every 3.2 s the ant drums 9 pulses, 40 ms apart.
const PERIOD = 3.2, PULSES = 9, GAP = 0.04;
function signalAt(t) {
  const ph = t % PERIOD;
  let v = 0.04 * Math.sin(t * 310) + 0.03 * Math.sin(t * 977);
  for (let k = 0; k < PULSES; k++) {
    const d = ph - (0.6 + k * GAP);
    if (d >= 0 && d < 0.012) v += 0.85 * Math.exp(-d / 0.0025) * Math.sin(d * 4400);
  }
  return v;
}

export function drawDrumline(ctx, w, h, t, { caption = true } = {}) {
  ctx.fillStyle = "#0f0c24";
  ctx.fillRect(0, 0, w, h);
  const ph = t % PERIOD;
  const drumming = ph > 0.6 && ph < 0.6 + PULSES * GAP;
  const detected = ph > 0.6 + PULSES * GAP + 0.08 && ph < 2.6;

  // wooden strip
  const sy = h * 0.2, sh = h * 0.2, sx = w * 0.07, sw = w * 0.86;
  const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
  g.addColorStop(0, "#c9965b"); g.addColorStop(1, "#8a5a2c");
  ctx.fillStyle = g;
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = "rgba(60,30,10,.35)"; ctx.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    for (let x = 0; x <= sw; x += 8) ctx.lineTo(sx + x, sy + sh * (0.15 + k * 0.14) + Math.sin(x * 0.02 + k) * 2);
    ctx.stroke();
  }

  // ripples from the drummer
  const ax = sx + sw * 0.3, ay = sy + sh * 0.5, s = sh * 0.55;
  if (drumming || (ph > 0.6 && ph < 1.4)) {
    for (let k = 0; k < 3; k++) {
      const a = ((ph - 0.6) * 2.2 + k / 3) % 1;
      ctx.strokeStyle = ironbowCss(0.55 + 0.4 * (1 - a), (1 - a) * 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(ax, ay, 8 + a * sw * 0.35, 4 + a * sh * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // the ant (top view)
  const jit = drumming ? Math.sin(t * 90) * 1.4 : 0;
  ctx.save(); ctx.translate(ax + jit, ay);
  ctx.strokeStyle = "#1b0f07"; ctx.lineWidth = Math.max(1, s * 0.07);
  for (let i = -1; i <= 1; i++) for (const side of [-1, 1]) {
    const ang = side * (Math.PI / 2 + i * 0.5);
    ctx.beginPath(); ctx.moveTo(i * s * 0.08, 0); ctx.lineTo(i * s * 0.08 + Math.cos(ang) * s * 0.5, Math.sin(ang) * s * 0.5); ctx.stroke();
  }
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.38, side * s * 0.05); ctx.lineTo(s * 0.58, side * s * 0.22); ctx.lineTo(s * 0.76, side * s * 0.15); ctx.stroke(); }
  ctx.fillStyle = drumming ? "#3a0f08" : "#1b0f07";
  for (const [x, rx, ry] of [[-0.36, 0.27, 0.2], [0, 0.16, 0.1], [0.3, 0.14, 0.13]]) { ctx.beginPath(); ctx.ellipse(x * s, 0, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();

  // pickup marker
  const px = sx + sw * 0.62;
  ctx.setLineDash([4, 3]); ctx.strokeStyle = "rgba(20,10,5,.7)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px, ay, sh * 0.28, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);

  // trace: last 1.6 s
  const ty = h * 0.52, th = h * 0.26, span = 1.6;
  ctx.fillStyle = "#15122e"; ctx.fillRect(sx, ty, sw, th);
  ctx.strokeStyle = "rgba(238,230,214,.12)";
  ctx.beginPath(); ctx.moveTo(sx, ty + th / 2); ctx.lineTo(sx + sw, ty + th / 2); ctx.stroke();
  ctx.lineWidth = 1.2;
  for (let x = 0; x < sw; x += 1) {
    const tt = t - span + (x / sw) * span;
    let mx = 0;
    for (let k = 0; k < 6; k++) mx = Math.max(mx, Math.abs(signalAt(tt + k * (span / sw / 6))));
    ctx.strokeStyle = ironbowCss(0.3 + mx * 0.8);
    ctx.beginPath(); ctx.moveTo(sx + x + 0.5, ty + th / 2 - mx * th * 0.45); ctx.lineTo(sx + x + 0.5, ty + th / 2 + mx * th * 0.45); ctx.stroke();
  }

  if (caption) {
    ctx.font = `600 ${Math.max(12, Math.round(w * 0.034))}px Unbounded, sans-serif`;
    ctx.fillStyle = detected ? "#ffebb0" : "rgba(185,176,201,.8)";
    ctx.fillText(detected ? "Alarm drumming detected" : "Listening to the wood…", sx, h * 0.88);
    ctx.font = `${Math.max(11, Math.round(w * 0.024))}px IBM Plex Mono, monospace`;
    ctx.fillStyle = "rgba(185,176,201,.9)";
    ctx.fillText(detected ? "9 pulses · 40 ms apart · simulated" : "contact pickup under the strip", sx, h * 0.94);
  }
}

if (canvas && viewer) {
  fit();
  new ResizeObserver(fit).observe(canvas);
  const ctx = canvas.getContext("2d");
  loopWhileVisible(canvas, (t) => drawDrumline(ctx, canvas.width, canvas.height, t));
}
