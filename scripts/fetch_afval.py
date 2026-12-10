#!/usr/bin/env python3
"""Haalt de afvalkalender op bij Avri (gemeente West Betuwe) via de Ximmio-API
en schrijft data/afval.json: [{date, type, label}] voor de komende 365 dagen.

Adres komt uit GitHub-secrets (niet in de repo):
  AFVAL_POSTCODE   bijv. 4191AB
  AFVAL_HUISNUMMER bijv. 12
  AFVAL_TOEVOEGING optioneel, bijv. A
Bron/werkwijze: zelfde als de Home Assistant-integratie Afvalbeheer (collector "avri").
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import DATA  # noqa: E402

API = "https://wasteapi.ximmio.com/api"
COMPANY_CODE = "78cd4156-394b-413d-8936-d407e334559a"  # Avri

LABELS = {
    "GREEN": ("gft", "GFT"),
    "GREY": ("rest", "Restafval"),
    "REMAINDER": ("rest", "Restafval"),
    "PACKAGES": ("pmd", "PMD"),
    "PLASTIC": ("pmd", "PMD"),
    "PAPER": ("papier", "Papier"),
    "TREE": ("kerstboom", "Kerstbomen"),
    "TEXTILE": ("textiel", "Textiel"),
    "GLASS": ("glas", "Glas"),
    "BRANCHES": ("snoeiafval", "Snoeiafval"),
    "KCA": ("kca", "Klein chemisch afval"),
}


def post(path: str, data: dict) -> dict:
    body = urllib.parse.urlencode(data).encode()
    req = urllib.request.Request(f"{API}/{path}", data=body,
                                 headers={"User-Agent": "BoodschappenRadar/1.0 (persoonlijk gebruik)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main() -> int:
    postcode = os.environ.get("AFVAL_POSTCODE", "").replace(" ", "").upper()
    huisnummer = os.environ.get("AFVAL_HUISNUMMER", "").strip()
    toevoeging = os.environ.get("AFVAL_TOEVOEGING", "").strip()
    if not postcode or not huisnummer:
        print("::warning::AFVAL_POSTCODE/AFVAL_HUISNUMMER ontbreken als repo-secret; afvalkalender overgeslagen")
        return 0

    addr = post("FetchAdress", {"postCode": postcode, "houseNumber": huisnummer,
                                "companyCode": COMPANY_CODE, **({"houseLetter": toevoeging} if toevoeging else {})})
    rows = addr.get("dataList") or []
    if not rows:
        print("::error::Adres niet gevonden bij Avri; controleer postcode en huisnummer")
        return 1
    if toevoeging:  # kies de juiste toevoeging als er meerdere adressen terugkomen
        rows = [r for r in rows if str(r.get("HouseLetter") or r.get("HouseNumberAddition") or "").upper() == toevoeging.upper()] or rows
    a = rows[0]

    start = date.today()
    cal = post("GetCalendar", {"uniqueAddressID": a["UniqueId"], "startDate": start.isoformat(),
                               "endDate": (start + timedelta(days=365)).isoformat(),
                               "companyCode": COMPANY_CODE, "community": a.get("Community") or ""})
    items, unknown = [], set()
    for entry in cal.get("dataList") or []:
        code = (entry.get("_pickupTypeText") or "").upper()
        typ, label = LABELS.get(code, (code.lower(), (entry.get("description") or code).capitalize()))
        if code not in LABELS:
            unknown.add(code)
        for d in entry.get("pickupDates") or []:
            items.append({"date": d[:10], "type": typ, "label": label})
    items.sort(key=lambda x: (x["date"], x["type"]))

    out = DATA / "afval.json"
    out.write_text(json.dumps({"source": "Avri (Ximmio)", "fetched": start.isoformat(),
                               "community": a.get("Community"), "items": items}, ensure_ascii=False, indent=1))
    print(f"Afvalkalender: {len(items)} ophaaldagen, soorten: {sorted({i['label'] for i in items})}")
    if unknown:
        print(f"::notice::Onbekende afvalsoorten: {sorted(unknown)}")
    return 0 if items else 1


if __name__ == "__main__":
    sys.exit(main())
