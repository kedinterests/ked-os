// Basin network data Worker.
// Cron: refreshes live figures for every play and stores them in KV.
// GET /data/<slug>.json: the latest figures for one play (what the page reads).
// PUT /manual/<slug>: weekly hand-entered rig count, for plays whose rig source blocks scripts (bearer token).
import bakken from "../../plays/bakken/play.json";
import eagleford from "../../plays/eagleford/play.json";

const PLAYS = { bakken, eagleford };
const UA = { "User-Agent": "Mozilla/5.0 (basin network data refresh)" };
const EIA = "https://api.eia.gov/v2/";

async function get(url, as = "text") {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
      return as === "json" ? await r.json() : await r.text();
    } catch (e) {
      last = e;
      if (String(e.message).includes("HTTP 4")) break; // rate limits and bad requests will not fix themselves in seconds
      await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
    }
  }
  throw last;
}

async function eia(env, path, facets, frequency, length) {
  const q = new URL(`${EIA}${path}/data/`);
  q.searchParams.set("api_key", env.EIA_API_KEY || "DEMO_KEY");
  q.searchParams.set("frequency", frequency);
  q.searchParams.append("data[0]", "value");
  for (const [k, v] of Object.entries(facets)) q.searchParams.append(`facets[${k}][]`, v);
  q.searchParams.set("sort[0][column]", "period");
  q.searchParams.set("sort[0][direction]", "desc");
  q.searchParams.set("length", String(length));
  return (await get(q.toString(), "json")).response.data;
}

async function price(env, path, series, fredId) {
  let pts, source;
  try {
    const rows = await eia(env, path, { series }, "daily", 32);
    pts = rows.filter((r) => r.value !== null && r.value !== "").reverse().map((r) => [r.period, +r.value]);
    source = "EIA";
  } catch {
    const start = new Date(Date.now() - 50 * 864e5).toISOString().slice(0, 10);
    const text = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${fredId}&cosd=${start}`);
    pts = text.trim().split("\n").slice(1).map((l) => l.split(",")).filter(([, v]) => v && v !== ".").map(([d, v]) => [d, +v]);
    source = "FRED";
  }
  const [, v0] = pts.at(-2), [d1, v1] = pts.at(-1);
  return { asof: d1, value: v1, change: Math.round((v1 - v0) * 100) / 100, source, series: pts.slice(-30).map((p) => p[1]) };
}

async function production(env, cfg) {
  let rows, scale, steo = false;
  if (cfg.type === "eia_state_crude") {
    rows = await eia(env, "petroleum/crd/crpdn", { series: cfg.series }, "monthly", 25);
    scale = 1000;
  } else if (cfg.type === "eia_steo") {
    const thisMonth = new Date().toISOString().slice(0, 7);
    rows = (await eia(env, "steo", { seriesId: cfg.series }, "monthly", 60)).filter((r) => r.period < thisMonth).slice(0, 25);
    scale = 1e6;
    steo = true;
  } else throw new Error(`unknown production type ${cfg.type}`);
  // STEO values are model estimates; keep them to the nearest thousand barrels
  const hist = rows.reverse().map((r) => [r.period, steo ? Math.round((+r.value * scale) / 1000) * 1000 : Math.round(+r.value * scale)]);
  const cur = hist.at(-1), prev = hist.at(-2), yearAgo = hist.length >= 13 ? hist.at(-13) : hist[0];
  return { asof: cur[0], bbl_d: cur[1], change: cur[1] - prev[1], year_ago: yearAgo[1], history: hist.slice(-24), source: steo ? "EIA STEO estimate" : "EIA" };
}

const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();

async function ndicRigs(cfg) {
  const page = await get("https://www.dmr.nd.gov/oilgas/riglist.asp");
  const rigs = [];
  for (const row of page.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const c = (row.match(/<td[\s\S]*?<\/td>/gi) || []).map(strip);
    if (c.length === 9 && /^\d{4}-\d\d-\d\d/.test(c[7]))
      rigs.push({ rig: c[0], operator: c[1], well: c[2], county: cfg.county_codes[c[4]] || c[4], spud: c[7] });
  }
  if (!rigs.length) throw new Error("rig list parsed empty");
  const count = (key) => Object.entries(rigs.reduce((m, r) => ((m[r[key]] = (m[r[key]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  return {
    asof: new Date().toISOString().slice(0, 10), count: rigs.length, source: "NDIC", cadence: "daily",
    by_county: Object.fromEntries(count("county")), by_operator: count("operator").slice(0, 8),
    latest: rigs.sort((a, b) => b.spud.localeCompare(a.spud)).slice(0, 5),
  };
}

async function refresh(env, slug) {
  const play = PLAYS[slug];
  const old = (await env.BASIN_DATA.get(`data:${slug}`, "json")) || {};
  const manual = (await env.BASIN_DATA.get(`manual:${slug}`, "json")) || old.manual || {};
  const data = { fetched: new Date().toISOString(), manual };
  const jobs = {
    wti: () => price(env, "petroleum/pri/spt", "RWTC", "DCOILWTICO"),
    henry_hub: () => price(env, "natural-gas/pri/fut", "RNGWHHD", "DHHNGSP"),
    production: () => production(env, play.data.production),
  };
  if (play.data.rigs.type === "ndic") jobs.rigs = () => ndicRigs(play.data.rigs);
  const names = Object.keys(jobs);
  const results = await Promise.allSettled(names.map((n) => jobs[n]()));
  const failed = [];
  results.forEach((r, i) => {
    const n = names[i];
    if (r.status === "fulfilled") data[n] = r.value;
    else {
      failed.push(`${n}: ${r.reason?.message || r.reason}`);
      if (old[n]) data[n] = { ...old[n], stale: true }; // last good value, marked
    }
  });
  if (play.data.rigs.type === "manual" && manual.rigs) data.rigs = { ...manual.rigs, cadence: "weekly" };
  await env.BASIN_DATA.put(`data:${slug}`, JSON.stringify(data));
  console.log(JSON.stringify({ slug, ok: names.filter((n) => !failed.some((f) => f.startsWith(n + ":"))), failed }));
  return { slug, failed };
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...CORS, ...extra } });

export default {
  async scheduled(controller, env, ctx) {
    // One play at a time keeps EIA requests spread out (the demo key allows very few per hour)
    ctx.waitUntil((async () => { for (const slug of Object.keys(PLAYS)) await refresh(env, slug); })());
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    let m = url.pathname.match(/^\/data\/([a-z0-9-]+)\.json$/);
    if (m && request.method === "GET") {
      if (!PLAYS[m[1]]) return json({ error: "unknown play" }, 404);
      const body = await env.BASIN_DATA.get(`data:${m[1]}`);
      if (!body) return json({ error: "no data yet" }, 503);
      return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=900", ...CORS } });
    }

    m = url.pathname.match(/^\/manual\/([a-z0-9-]+)$/);
    if (m && request.method === "PUT") {
      if (!env.ADMIN_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: "unauthorized" }, 401);
      if (!PLAYS[m[1]]) return json({ error: "unknown play" }, 404);
      const r = await request.json().catch(() => null);
      if (!r || !Number.isInteger(r.count) || !/^\d{4}-\d\d-\d\d$/.test(r.asof || "")) return json({ error: "send {count, asof: YYYY-MM-DD, prior?, year_ago?}" }, 400);
      const rigs = { count: r.count, asof: r.asof, prior: r.prior ?? null, year_ago: r.year_ago ?? null, source: PLAYS[m[1]].data.rigs.source_name };
      await env.BASIN_DATA.put(`manual:${m[1]}`, JSON.stringify({ rigs }));
      const old = (await env.BASIN_DATA.get(`data:${m[1]}`, "json")) || {};
      await env.BASIN_DATA.put(`data:${m[1]}`, JSON.stringify({ ...old, manual: { rigs }, rigs: { ...rigs, cadence: "weekly" } }));
      return json({ ok: true, rigs });
    }

    return json({ error: "not found" }, 404);
  },
};
