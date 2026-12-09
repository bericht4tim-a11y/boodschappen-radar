#!/usr/bin/env python3
"""End-to-end test met nepdata: python3 tests/test_pipeline.py"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from common import normalize_de, normalize_nl  # noqa: E402


def pp(pid, retailer, name, price, was, **kw):
    return {"product_id": pid, "retailer": retailer, "name": name, "price": price, "original_price": was,
            "valid_from": "2026-12-14", "valid_until": "2026-12-20", "promotion_status": "active",
            "unified_category": kw.pop("cat", "zuivel"), "unit_price": kw.pop("up", None), "unit": "kg", **kw}


nl_rows = {
    "albert_heijn": [pp("ah1", "albert_heijn", "AH Kipfilet 1 kg", 8.99, 12.99, cat="vlees", up=8.99),
                     pp("ah2", "albert_heijn", "Lay's Chips Paprika", 1.0, 2.5, cat="snoep-chips"),
                     pp("ah3", "albert_heijn", "Zaanse Hoeve Magere kwark 500 g", 1.19, 1.59, up=2.38)]
                    + [pp(f"ahx{i}", "albert_heijn", f"Product {i}", 2, 3) for i in range(25)],
    "jumbo": [pp("j1", "jumbo", "Jumbo Kipfilet 500g", 4.2, 5.99, cat="vlees", up=8.4),
              pp("j3", "jumbo", "Knorr Pastagerecht Kipfilet Romana", 2.5, 4.99, cat="pasta-rijst-wereldkeuken", up=9.29),
              pp("j4", "jumbo", "Jumbo Gevulde Eieren Pittig", 2.0, 2.99, cat="zuivel-eieren"),
              pp("j5", "jumbo", "Pampers Night Pants", 9.49, 24.99, cat="baby-kind"),
              pp("j6", "jumbo", "Jumbo Kipfilet 3 stuks", 6.55, 7.53, cat="vlees", up=2.18, unit="stuk"),
              pp("j2", "jumbo", "Perfect Fit kattenvoer 12x85g", 4.5, 7.99, cat="huisdier",
                 multi_buy_quantity=2, multi_buy_price=9.0, promotion_type="multi_buy")]
             + [pp(f"jx{i}", "jumbo", f"Product {i}", 2, 3) for i in range(25)],
    "lidl": [pp("l1", "lidl", "Red Bull Energy Drink 4x250ml", 3.99, 5.49, loyalty_price=3.79, loyalty_program="Lidl Plus"),
             pp("l2", "lidl", "Milbona Magere kwark 500 g", 0.89, 1.19)],
    "aldi": [], "plus": [],
}
de_rows = {"rewe": [{"id": 1, "product": {"name": "Red Bull Energy Drink 24x0,25l"}, "price": 6.99, "oldPrice": 12.99,
                     "validFrom": "2026-12-14", "validTo": "2026-12-19"}],
           "kaufland": [{"id": 2, "product": {"name": "Perfect Fit Katzenfutter 44x85g"}, "price": 11.99,
                         "oldPrice": 21.99, "validFrom": "2026-12-11", "validTo": "2026-12-17"}]}

TMP = Path(tempfile.mkdtemp())
os.environ["RADAR_DATA"] = str(TMP)
raw = TMP / "raw"
raw.mkdir(parents=True, exist_ok=True)
(raw / "nl.json").write_text(json.dumps({"errors": {}, "chains": {c: [normalize_nl(r) for r in v] for c, v in nl_rows.items()}}))
(raw / "de.json").write_text(json.dumps({"errors": {}, "chains": {c: [normalize_de(r, c) for r in v] for c, v in de_rows.items()}}))

subprocess.run([sys.executable, str(ROOT / "scripts" / "pipeline.py")], check=True,
               env={**os.environ, "RADAR_TODAY": "2026-12-14"})
c = json.loads((TMP / "candidates.json").read_text())

assert c["week"] == "2026-W51", c["week"]
assert [o["id"] for o in c["staples_on_offer"]["Kipfilet"]][:2] == ["j1", "ah1"], "eenheidsprijs-sortering"
assert "ah2" not in json.dumps(c), "chips moet eruit"
assert "j3" not in json.dumps(c) and "j4" not in json.dumps(c), "valse treffers"
assert "j5" not in json.dumps(c), "Pampers hoort niet bij de kansen"
assert [o["id"] for o in c["staples_on_offer"]["Kipfilet"]][-1] == "j6", "per-stuk achteraan"
assert (TMP / "offers-index.json").exists()
assert c["staples_on_offer"]["Kattenvoer"][0]["mechanism"] == "2 voor €9,00"
assert c["staples_on_offer"]["Energiedrank"][0]["loyalty_program"] == "Lidl Plus"
assert [o["id"] for o in c["staples_on_offer"]["Magere kwark"]] == ["ah3"], "Lidl-kwark mag niet meetellen"
fx = c["fixed_items"][0]
assert fx["store"] == "albert_heijn" and fx["weekly_qty"] == 14 and fx["offer"]["id"] == "ah3"
assert set(c["health"]["degraded"]) == {"lidl", "aldi", "plus"}
assert {m["staple"] for m in c["germany"]["mega_deals"]} == {"Energiedrank", "Kattenvoer"}
assert c["germany"]["trip"]["est_saving_single_units_eur"] == 16.0
print("OK —", json.dumps(c["staples_not_on_offer"], ensure_ascii=False))
