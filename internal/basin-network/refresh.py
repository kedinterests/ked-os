#!/usr/bin/env python3
"""Refresh live data for every play in plays/ and write plays/<slug>/data.json.

One script for the whole network. Each play's play.json says which sources it uses:

  prices      EIA daily spot (WTI Cushing, Henry Hub), FRED as fallback. Same for every play.
  production  "eia_state_crude" (EIA monthly crude by state) or "eia_steo" (EIA STEO region series).
  rigs        "ndic" (North Dakota active rig list, daily, county and operator per rig)
              or "manual" (a weekly figure typed into data.json under "manual.rigs").

If a source fails, the last good value stays, with its own as-of date, and is marked stale.
Nothing on the page is ever shown as current when it is not.

Run:  python3 refresh.py            (all plays)
      python3 refresh.py bakken     (one play)
Set EIA_API_KEY for production; DEMO_KEY is rate-limited.
"""
import collections, csv, datetime, html, io, json, os, re, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).parent / "plays"
KEY = os.environ.get("EIA_API_KEY", "DEMO_KEY")
UA = {"User-Agent": "Mozilla/5.0 (basin network data refresh)"}
EIA = "https://api.eia.gov/v2/"


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=45) as r:
                return r.read()
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def eia(path, facets, frequency, length):
    q = f"{EIA}{path}/data/?api_key={KEY}&frequency={frequency}&data%5B0%5D=value"
    for k, v in facets.items():
        q += f"&facets%5B{k}%5D%5B%5D={v}"
    q += f"&sort%5B0%5D%5Bcolumn%5D=period&sort%5B0%5D%5Bdirection%5D=desc&length={length}"
    return json.loads(get(q))["response"]["data"]


def price(eia_path, series, fred_id):
    try:
        rows = eia(eia_path, {"series": series}, "daily", 32)
        pts = [(r["period"], float(r["value"])) for r in reversed(rows) if r["value"] not in (None, "")]
        src = "EIA"
    except Exception:
        start = (datetime.date.today() - datetime.timedelta(days=50)).isoformat()
        text = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={fred_id}&cosd={start}").decode()
        pts = [(d, float(v)) for d, v in list(csv.reader(io.StringIO(text)))[1:] if v not in (".", "")]
        src = "FRED"
    (_, v0), (d1, v1) = pts[-2], pts[-1]
    return {"asof": d1, "value": v1, "change": round(v1 - v0, 2), "source": src,
            "series": [v for _, v in pts[-30:]]}


def production(cfg):
    if cfg["type"] == "eia_state_crude":
        rows = eia("petroleum/crd/crpdn", {"series": cfg["series"]}, "monthly", 25)
        scale = 1000  # thousand bbl/d -> bbl/d
    elif cfg["type"] == "eia_steo":
        this_month = datetime.date.today().strftime("%Y-%m")
        rows = [r for r in eia("steo", {"seriesId": cfg["series"]}, "monthly", 60) if r["period"] < this_month][:25]
        scale = 1_000_000  # million bbl/d -> bbl/d
    else:
        raise ValueError(cfg["type"])
    # STEO values are model estimates; show them to the nearest thousand barrels
    hist = [(r["period"], round(float(r["value"]) * scale / 1000) * 1000) for r in reversed(rows)]
    cur, prev, year_ago = hist[-1], hist[-2], hist[-13] if len(hist) >= 13 else hist[0]
    return {"asof": cur[0], "bbl_d": cur[1], "change": cur[1] - prev[1],
            "year_ago": year_ago[1], "history": hist[-24:],
            "source": "EIA" + (" STEO estimate" if cfg["type"] == "eia_steo" else "")}


def ndic_rigs(cfg):
    page = get("https://www.dmr.nd.gov/oilgas/riglist.asp").decode("latin-1")
    rigs = []
    for row in re.findall(r"<tr.*?</tr>", page, re.I | re.S):
        c = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip()
             for x in re.findall(r"<td.*?</td>", row, re.I | re.S)]
        if len(c) == 9 and re.match(r"\d{4}-\d\d-\d\d", c[7]):
            rigs.append({"rig": c[0], "operator": c[1], "well": c[2],
                         "county": cfg["county_codes"].get(c[4], c[4]), "spud": c[7]})
    if not rigs:
        raise ValueError("rig list parsed empty")
    return {"asof": datetime.date.today().isoformat(), "count": len(rigs), "source": "NDIC",
            "cadence": "daily",
            "by_county": dict(collections.Counter(r["county"] for r in rigs).most_common()),
            "by_operator": collections.Counter(r["operator"] for r in rigs).most_common(8),
            "latest": sorted(rigs, key=lambda r: r["spud"], reverse=True)[:5]}


def refresh(slug):
    folder = ROOT / slug
    play = json.loads((folder / "play.json").read_text())
    out = folder / "data.json"
    old = json.loads(out.read_text()) if out.exists() else {}
    data = {"fetched": datetime.datetime.now().astimezone().isoformat(timespec="minutes"),
            "manual": old.get("manual", {})}
    src = play["data"]
    jobs = [("wti", lambda: price("petroleum/pri/spt", "RWTC", "DCOILWTICO")),
            ("henry_hub", lambda: price("natural-gas/pri/fut", "RNGWHHD", "DHHNGSP")),
            ("production", lambda: production(src["production"]))]
    if src["rigs"]["type"] == "ndic":
        jobs.append(("rigs", lambda: ndic_rigs(src["rigs"])))
    for name, fn in jobs:
        try:
            data[name] = fn()
        except Exception as e:
            print(f"  {slug}.{name}: failed ({e}); keeping last good value")
            if name in old:
                data[name] = {**old[name], "stale": True}
    if src["rigs"]["type"] == "manual" and "rigs" in data["manual"]:
        data["rigs"] = {**data["manual"]["rigs"], "cadence": "weekly"}
    out.write_text(json.dumps(data, indent=1))
    print(f"{slug}: " + ", ".join(k for k in data if k not in ("fetched", "manual")))


if __name__ == "__main__":
    for slug in sys.argv[1:] or sorted(p.name for p in ROOT.iterdir() if (p / "play.json").exists()):
        refresh(slug)
