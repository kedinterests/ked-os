# Basin network template

One home page design shared by separate play sites. bakkenshale.com and eaglefordshale.com are two different websites,
each built from this template with its own `play.json` (name, colors, counties, data sources) and its own stories.
The `?play=` switch in `index.html` exists only to preview both from one folder.
Design rationale: `direction.md`.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page. `?play=<slug>` picks the play (default `bakken`) |
| `template/site.css`, `template/app.js` | Shared by every play. Nothing play-specific lives here |
| `plays/<slug>/play.json` | Everything that differs per play: wordmark, colors, counties, geology, data sources, jobs list |
| `plays/<slug>/articles.json` | The front-page stories: type, headline, our summary, source name, source link, date |
| `plays/<slug>/data.json` | Written by `refresh.py`. Never edit by hand except `manual.rigs` |
| `refresh.py` | Pulls live data for every play |

Preview: `.claude/launch.json` entry `basin-network`, then open `http://localhost:8801/?play=bakken` or `?play=eagleford`.

## Adding a play

1. Copy `plays/bakken/` to `plays/<slug>/`.
2. In `play.json`, set the wordmark, `basin`, `where`, `region`, the five theme colors, states and counties, geology layers and jobs.
3. Pick the data sources:
   - `production.type`: `eia_state_crude` with a state series (e.g. `MCRFPND2`), or `eia_steo` with a STEO region series (e.g. `COPREF` Eagle Ford, `COPRPM` Permian).
   - `rigs.type`: `ndic` (North Dakota only, daily, by county) or `manual` (weekly number in `data.json` under `manual.rigs`).
4. Write six stories in `articles.json`.
5. Run `python3 refresh.py <slug>`.

## What updates on its own, per play

| Figure | Source | Cadence | Automatic? |
|---|---|---|---|
| WTI and Henry Hub spot | EIA daily, FRED fallback | Daily (EIA posts a few days behind) | Yes, every play |
| Monthly crude production and 24-month chart | EIA (state or STEO region) | Monthly | Yes, every play |
| Rig count, rigs by county and operator, newest spuds | NDIC rig list | Daily | Yes, North Dakota only |
| Rig count | Baker Hughes weekly | Weekly | No. Sent to the Worker's `PUT /manual/<slug>`; Baker Hughes blocks scripts |
| Stories | Editor | Weekly or better | No |

The page re-reads its data every 30 minutes, so an open tab picks up a new refresh without reloading.
If a source fails, the last good value stays with its own date and a "source not responding" note.

## Running it on a schedule: the data Worker

`worker/` is a Cloudflare Worker for Kenny's account (Kenny@kedinterests.com, account id in `worker/wrangler.jsonc`).

- **Cron**, twice a day (6:15 AM and 12:15 PM Central): fetches prices, production and the NDIC rig list for every
  play and stores the result in KV under `data:<slug>`. A failed source keeps its last good value, marked stale.
- **`GET /data/<slug>.json`**: what the page reads. Cached for 15 minutes, open CORS.
- **`PUT /manual/<slug>`** with `Authorization: Bearer <ADMIN_TOKEN>` and `{"count":49,"asof":"2026-10-02","prior":50,"year_ago":45}`:
  the weekly Baker Hughes figure for plays without a scripted rig source.
- The page reads the Worker URL from `<meta name="basin-data">` in `index.html` and falls back to the local `data.json`.
- New play: add its `play.json` import to `PLAYS` at the top of `worker/src/index.js` and redeploy.

Local test (preview config `basin-worker`, port 8802): `curl "http://localhost:8802/__scheduled?cron=15+12+*+*+*"`, then
`curl http://localhost:8802/data/bakken.json`. Local secrets go in `worker/.dev.vars` (gitignored).

Deployed 2026-12-14 to `https://basin-network-data.kenny-45a.workers.dev` (KV `BASIN_DATA`, id in `wrangler.jsonc`).
Still to do: `wrangler secret put EIA_API_KEY` and `wrangler secret put ADMIN_TOKEN`. Until then it runs on EIA's
rate-limited DEMO_KEY and the weekly rig entry refuses every request. First deploy steps, for reference:

```bash
cd internal/basin-network/worker
wrangler kv namespace create BASIN_DATA      # paste the id into wrangler.jsonc
wrangler secret put EIA_API_KEY              # Keeper: "EIA API Key"
wrangler secret put ADMIN_TOKEN              # new random token, store it in Keeper
wrangler deploy
curl "https://basin-network-data.<subdomain>.workers.dev/data/bakken.json"
```

The `basin-data` meta in `index.html` points at the deployed URL. `refresh.py` stays as a local tool for working on the
template offline; production does not use it.

## For the Astro build

Each play becomes its own Astro site that imports the shared template as a package or git submodule, with
`play.json` and `articles.json` as content files and `data.json` read at build time. Render the stories and
figures into the HTML at build time so search engines see them; keep the 30-minute client re-read for open tabs.
