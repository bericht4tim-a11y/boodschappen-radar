#!/usr/bin/env python3
"""Haalt alle lopende/komende acties op bij de NL-ketens uit profile.yaml via de
PrijsProfeet-API en schrijft ze genormaliseerd naar data/raw/nl.json.

Bron: https://github.com/PrijsProfeet/supermarkt-api (gratis, bronvermelding verplicht).
Zonder key: 30 req/min op bulk-endpoints. Met PRIJSPROFEET_KEY (gratis) 150/min.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import DATA, load_profile, normalize_nl  # noqa: E402

BASE = "https://www.prijsprofeet.nl/api/v1"
UA = "BoodschappenRadar/1.0 (persoonlijk gebruik; +https://github.com)"
KEY = os.environ.get("PRIJSPROFEET_KEY", "").strip()
PAUSE = 0.5 if KEY else 2.2  # blijf ruim onder de limiet


def get(path: str, **params) -> dict:
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if KEY:
        headers["X-API-Key"] = KEY
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                wait = int(e.headers.get("Retry-After", "20"))
                print(f"  {e.code}, wacht {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except urllib.error.URLError as e:
            print(f"  netwerkfout ({e}), poging {attempt + 1}", file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"Opgegeven na 5 pogingen: {url}")


def fetch_retailer(retailer: str) -> list[dict]:
    out, page = [], 1
    while True:
        data = get("/products/promotional/all", retailer=retailer, page=page, page_size=100)
        if data.get("retailer_filter"):
            raise RuntimeError(f"Retailer-filter niet toegepast voor {retailer}: {data['retailer_filter']}")
        rows = data.get("products") or []
        out.extend(rows)
        total = data.get("total", 0)
        if not rows or len(out) >= total:
            break
        page += 1
        time.sleep(PAUSE)
    return out


def main() -> int:
    profile = load_profile()
    result, errors = {}, {}
    for retailer in profile["stores"]["nl"]:
        try:
            rows = fetch_retailer(retailer)
            result[retailer] = [normalize_nl(r) for r in rows]
            print(f"{retailer}: {len(rows)} acties")
        except Exception as e:  # één keten mag de rest niet blokkeren
            errors[retailer] = str(e)
            print(f"{retailer}: FOUT {e}", file=sys.stderr)
        time.sleep(PAUSE)

    out = DATA / "raw" / "nl.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"source": "PrijsProfeet", "errors": errors, "chains": result}, ensure_ascii=False))
    return 0 if result else 1


if __name__ == "__main__":
    sys.exit(main())
