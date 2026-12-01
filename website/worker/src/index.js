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
      return new Response(js, { status: 200, headers: withHeaders(res, "text/javascript; charset=utf-8") });
    }

    return fetch(request);
  },
};
