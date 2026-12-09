#!/usr/bin/env python3
"""Voegt de ruwe data samen, controleert de kwaliteit en maakt een compacte
voorselectie (data/candidates.json) die de wekelijkse Claude-taak leest.

Deterministisch: hier geen LLM. Claude doet alleen de laatste afweging en de lijst.
"""
from __future__ import annotations

import json
import os
import re
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import CHAIN_LABEL, DATA, load_profile, norm_text  # noqa: E402

MIN_OFFERS_PER_CHAIN = 20       # minder = bron waarschijnlijk stuk
TOP_PER_STAPLE = 4              # beste aanbiedingen per basisproduct, over alle ketens
TOP_NONSTAPLE_PER_CHAIN = 6     # extra kansen buiten je lijst
PRIORITY_WEIGHT = {1: 30, 2: 20, 3: 10}


def today() -> date:
    return date.fromisoformat(os.environ["RADAR_TODAY"]) if os.environ.get("RADAR_TODAY") else date.today()


def shop_window(d: date) -> tuple[date, date]:
    start = d - timedelta(days=d.weekday())  # maandag van deze week
    return start, start + timedelta(days=6)


def load_raw(name: str) -> dict:
    p = DATA / "raw" / f"{name}.json"
    return json.loads(p.read_text()) if p.exists() else {"chains": {}, "errors": {"_": "geen data"}}


def in_window(o: dict, start: date, end: date) -> bool:
    try:
        vf = date.fromisoformat(o["valid_from"]) if o.get("valid_from") else start
        vu = date.fromisoformat(o["valid_until"]) if o.get("valid_until") else end
    except ValueError:
        return True
    return vf <= end and vu >= start and o.get("status") not in ("historical", "shelf")


def compile_terms(terms: list[str]) -> re.Pattern | None:
    terms = [t for t in terms if t]
    return re.compile(r"(?<![a-zà-ÿ])(" + "|".join(re.escape(t.lower()) for t in terms) + ")") if terms else None


def match_staple(o: dict, staples: list[dict], lang: str):
    hay = norm_text(f"{o.get('name')} {o.get('brand') or ''}")
    for s in staples:
        if lang == "nl" and s.get("store") and s["store"] != o.get("chain"):
            continue  # vaste winkel: acties elders tellen niet
        if lang == "nl" and s.get("categories") and o.get("category") not in s["categories"]:
            continue
        if any(x.lower() in hay for x in s.get("exclude", [])):
            continue
        pat = s.get(f"_re_{lang}")
        if pat and pat.search(hay):
            return s
    return None


def score(o: dict, staple, stockpile: set[str]) -> float:
    sc = (o.get("discount_pct") or 0) * 0.5
    if staple:
        sc += PRIORITY_WEIGHT.get(staple.get("priority", 3), 10)
        if staple["name"].lower() in stockpile:
            sc += 10
    if o.get("loyalty_price") and not o.get("price"):
        sc -= 5
    return round(sc, 1)


def slim(o: dict, **extra) -> dict:
    keep = ("id", "chain", "name", "brand", "category", "price", "was", "discount_pct", "saving_eur",
            "mechanism", "multi_qty", "multi_price", "unit_price", "unit", "quantity", "valid_from",
            "valid_until", "loyalty_price", "loyalty_program", "url")
    return {k: o.get(k) for k in keep if o.get(k) not in (None, "", [])} | extra


def main() -> int:
    p = load_profile()
    staples = p.get("staples", [])
    for s in staples:
        s["_re_nl"] = compile_terms(s.get("nl", []))
        s["_re_de"] = compile_terms(s.get("de", []))
    deal_cats = set(p["goals"].get("deal_categories", []))
    avoid_words = [w.lower() for w in p["goals"].get("avoid_keywords", [])]
    excluded_brands = {b.lower() for b in p.get("excluded_brands", [])}
    stockpile = {s.lower() for s in p["shopping"].get("stockpile_ok", [])}
    min_nonstaple = p["shopping"].get("min_discount_pct_nonstaple", 35)

    start, end = shop_window(today())
    nl, de = load_raw("nl"), load_raw("de")

    # ---------- gezondheid ----------
    health = {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
              "window": [start.isoformat(), end.isoformat()], "chains": {}, "errors": {**nl.get("errors", {})},
              "de_errors": len(de.get("errors", {}))}
    for chain in p["stores"]["nl"]:
        rows = [o for o in nl["chains"].get(chain, []) if in_window(o, start, end)]
        health["chains"][chain] = len(rows)
    health["de_hits"] = {c: len(v) for c, v in de.get("chains", {}).items()}
    health["ok"] = all(n >= MIN_OFFERS_PER_CHAIN for n in health["chains"].values())
    health["degraded"] = [c for c, n in health["chains"].items() if n < MIN_OFFERS_PER_CHAIN]

    # ---------- NL voorselectie ----------
    per_staple: dict[str, list] = defaultdict(list)
    extras: dict[str, list] = defaultdict(list)
    for chain, rows in nl["chains"].items():
        for o in rows:
            if not in_window(o, start, end) or not o.get("name"):
                continue
            if (o.get("brand") or "").lower() in excluded_brands:
                continue
            st = match_staple(o, staples, "nl")
            hay = norm_text(o["name"])
            if not st and ((deal_cats and o.get("category") not in deal_cats) or any(w in hay for w in avoid_words)):
                continue
            if st:
                per_staple[st["name"]].append(slim(o, staple=st["name"], priority=st.get("priority"),
                                                   score=score(o, st, stockpile)))
            elif (o.get("discount_pct") or 0) >= min_nonstaple:
                extras[chain].append(slim(o, score=score(o, None, stockpile)))

    staple_hits = {}
    for name, offers in per_staple.items():
        # alleen eenheidsprijzen in dezelfde eenheid vergelijken (kg met kg, stuk met stuk)
        units = [o.get("unit") for o in offers if o.get("unit_price")]
        main = max(set(units), key=lambda u: (u in ("kg", "L"), units.count(u))) if units else None
        offers.sort(key=lambda x: (x.get("unit") != main or not x.get("unit_price"),
                                   x.get("unit_price") or 9e9, -x["score"]))
        staple_hits[name] = offers[:TOP_PER_STAPLE]
    def top_extras(rows):
        out, per_brand = [], defaultdict(int)
        for o in sorted(rows, key=lambda x: -x["score"]):
            b = (o.get("brand") or o["name"].split()[0]).lower()
            if per_brand[b] < 2:  # max 2 per merk, anders vult één actie de hele lijst
                per_brand[b] += 1
                out.append(o)
        return out[:TOP_NONSTAPLE_PER_CHAIN]
    extra_hits = {c: top_extras(v) for c, v in extras.items()}

    # ---------- DE mega deals ----------
    de_cfg = p["stores"].get("de", {})
    mega = []
    for chain, rows in de.get("chains", {}).items():
        for o in rows:
            if not in_window(o, start, end + timedelta(days=3)):
                continue
            st = match_staple(o, staples, "de")
            # marktguru geeft vaak geen oude prijs: dan doorlaten, de taak vergelijkt met de NL-prijs
            if st and (o.get("was") is None or (o.get("discount_pct") or 0) >= de_cfg.get("min_discount_pct", 40)):
                mega.append(slim(o, staple=st["name"], priority=st.get("priority")))
    mega.sort(key=lambda x: -(x.get("discount_pct") or 0))
    est = round(sum(m.get("saving_eur") or 0 for m in mega), 2)
    trip = {
        "zip": de_cfg.get("zip"),
        "est_saving_single_units_eur": est,
        "trip_cost_eur": de_cfg.get("trip_cost_eur"),
        "threshold_eur": de_cfg.get("min_trip_saving_eur"),
        "note": "Zonder 'was'-prijs: vergelijk zelf met dezelfde producten in NL (staples_on_offer of offers-index). Besparing per stuk; bij inslaan (tray/doos) vermenigvuldigen met aantal. Duits blikjesstatiegeld is €0,25 (NL €0,15).",
    }

    candidates = {
        "week": f"{start.isocalendar().year}-W{start.isocalendar().week:02d}",
        "window": health["window"],
        "chains": {c: CHAIN_LABEL.get(c, c) for c in p["stores"]["nl"]},
        "fixed_items": [
            {"name": s["name"], "product": s.get("product", s["name"]), "store": s.get("store"),
             "weekly_qty": s.get("weekly_qty"), "offer": (staple_hits.get(s["name"]) or [None])[0]}
            for s in staples if s.get("always")
        ],
        "health": {k: health[k] for k in ("ok", "chains", "degraded")},
        "staples_on_offer": staple_hits,
        "staples_not_on_offer": sorted(s["name"] for s in staples if s["name"] not in staple_hits),
        "other_deals": extra_hits,
        "germany": {"mega_deals": mega[:15], "trip": trip},
        "attribution": "Aanbiedingen NL via PrijsProfeet (https://www.prijsprofeet.nl); DE via marktguru.",
    }

    data = DATA
    (data / "candidates.json").write_text(json.dumps(candidates, ensure_ascii=False, indent=1))
    # compacte index van alle acties deze week, om zoektermen op af te stemmen
    index = [[c, o.get("name"), o.get("brand"), o.get("category"), o.get("price"), o.get("mechanism")]
             for c, rows in nl["chains"].items() for o in rows if in_window(o, start, end)]
    index += [[c, o.get("name"), o.get("brand"), o.get("category"), o.get("price"), o.get("mechanism")]
              for c, rows in de.get("chains", {}).items() for o in rows]
    (data / "offers-index.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in index) + "\n]\n")
    (data / "health.json").write_text(json.dumps(health, ensure_ascii=False, indent=1))
    (data / "weeks").mkdir(exist_ok=True)
    (data / "weeks" / f"{candidates['week']}.json").write_text(json.dumps(candidates, ensure_ascii=False))

    n_c = sum(len(v) for v in staple_hits.values()) + sum(len(v) for v in extra_hits.values())
    print(f"Week {candidates['week']}: {n_c} kandidaten, {len(mega)} DE mega deals, health ok={health['ok']}")
    if not health["ok"]:
        print(f"::warning::Weinig data voor: {', '.join(health['degraded'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
