// oasis-drumline: runs on a few routes in front of the main oasisagritech.org Worker.
// - /products/drumline/*  -> served from this Worker's static assets (before this script runs)
// - /data/products.json   -> the live list from the main site, with Drumline appended if missing
// - /assets/js/home.js    -> the live homepage script, with the Drumline card visual added if missing
// Anything else that reaches this script is passed to the main site unchanged.
// Roll back by deleting this Worker's routes; the main site Worker is never modified.

const DRUMLINE = {
  id: "drumline",
  name: "Drumline",
  subject: "Insect vibration listening",
  stage: "Concept · software lab working",
  stageColor: "#7b3fe4",
  summary:
    "A contact pickup hears vibration travelling through wood. First it listens to carpenter ants raising the alarm and replays it to other ants to check the translation; next it listens for red palm weevil larvae feeding inside date palms.",
  url: "/products/drumline/",
  visual: "vibration",
  facts: { "Ant bench kit": "$245–480", "Palm probe kit": "$245–460 + sensor" },
};

const WOOL_RIDGE = {
  id: "wool-ridge",
  name: "Wool Ridge",
  subject: "Wool planting strips for potatoes",
  stage: "Research prototype · bench test pending",
  stageColor: "#789764",
  summary: "Two sheep-wool strips are shaped for a drip-irrigated potato ridge. Grade the harvest and measure the water and labour to decide whether a strip earns its place.",
  url: "/products/wool-ridge/",
  visual: "woolRidge",
  facts: { "Build kit": "2 cut patterns", "Field data": "Awaiting first trial" },
};

const KID_CALL = {
  id: "kid-call",
  name: "Kid Call",
  subject: "Goat calls · synthetic tone illustration",
  stage: "Research prototype · field study pending",
  stageColor: "#75cca8",
  summary: "A phone compares a newborn goat's bleat with enrolled calls. A handler checks a candidate and follows an independently verified record to its dam. The listening lab uses synthetic tones.",
  url: "/products/kid-call/",
  visual: "kidCall",
  facts: { "First test": "Phone only", "Field accuracy": "Unmeasured" },
};

const KID_VISUAL = `const visuals = {
  kidCall(canvas) {
    const ctx = canvas.getContext("2d");
    let previousSize;
    return () => {
      const w = canvas.width, h = canvas.height;
      if (w + ":" + h === previousSize) return;
      previousSize = w + ":" + h;
      ctx.fillStyle = "#132b2e";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#a7f3c3";
      ctx.lineWidth = Math.max(1.5, w / 260);
      ctx.beginPath();
      for (let x = 0; x <= w; x++) {
        const t = x / w;
        const envelope = Math.sin(Math.PI * t) ** 2;
        const y = h * (0.5 + 0.3 * envelope * Math.sin(t * 85 + t * t * 20));
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
  },`;

const WOOL_VISUAL = `const visuals = {
  woolRidge(canvas) {
    canvas.style.background = 'center / contain no-repeat url("/products/wool-ridge/ridge.svg")';
    return () => {};
  },`;

const VISUAL = `import { drawDrumline } from "/products/drumline/hero.js";
const visuals = {
  // An ant drums on a wooden strip; the trace shows the burst the detector names.
  vibration(canvas) {
    const ctx = canvas.getContext("2d");
    return (t) => drawDrumline(ctx, canvas.width, canvas.height, t);
  },`;

function withHeaders(original, contentType) {
  const h = new Headers(original.headers);
  h.set("content-type", contentType);
  h.delete("content-length");
  h.delete("etag");
  h.set("cache-control", "public, max-age=300");
  return h;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/data/products.json") {
      const res = await fetch(request);
      if (!res.ok) return res;
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data.products) && !data.products.some((p) => p.id === "drumline")) {
          data.products.push(DRUMLINE);
        }
        if (Array.isArray(data.products) && !data.products.some(p =>
          p.id === WOOL_RIDGE.id || ["/products/wool-ridge", "/products/wool-ridge/"].includes(p.url)
        )) {
          data.products.push(WOOL_RIDGE);
        }
        if (Array.isArray(data.products) && !data.products.some(p =>
          p.id === KID_CALL.id || String(p.url || "").replace(/\/+$/, "") === "/products/kid-call"
        )) {
          data.products.push(KID_CALL);
        }
        return new Response(JSON.stringify(data, null, 2), { status: 200, headers: withHeaders(res, "application/json; charset=utf-8") });
      } catch {
        return new Response(text, { status: res.status, headers: res.headers });
      }
    }

    if (url.pathname === "/assets/js/home.js") {
      const res = await fetch(request);
      if (!res.ok) return res;
      let js = await res.text();
      if (!js.includes("drawDrumline") && js.includes("const visuals = {")) {
        js = js.replace("const visuals = {", VISUAL);
      }
      if (!js.includes("woolRidge(canvas)") && js.includes("const visuals = {")) {
        js = js.replace("const visuals = {", WOOL_VISUAL);
      }
      if (!js.includes("kidCall(canvas)") && js.includes("const visuals = {")) {
        js = js.replace("const visuals = {", KID_VISUAL);
      }
      return new Response(js, { status: 200, headers: withHeaders(res, "text/javascript; charset=utf-8") });
    }

    return fetch(request);
  },
};
