#!/usr/bin/env python3
"""Test fetch_afval.py met een nep-API: python3 tests/test_afval.py"""
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TMP = Path(tempfile.mkdtemp())
os.environ.update(RADAR_DATA=str(TMP), AFVAL_POSTCODE="4191 ab", AFVAL_HUISNUMMER="12")
sys.path.insert(0, str(ROOT / "scripts"))
import fetch_afval  # noqa: E402

calls = []
def fake_post(path, data):
    calls.append((path, data))
    if path == "FetchAdress":
        return {"dataList": [{"UniqueId": "abc", "Community": "Geldermalsen"}]}
    return {"dataList": [
        {"_pickupTypeText": "GREEN", "pickupDates": ["2026-12-15T00:00:00", "2026-12-29T00:00:00"]},
        {"_pickupTypeText": "PACKAGES", "pickupDates": ["2026-12-18T00:00:00"]},
        {"_pickupTypeText": "WEIRD", "description": "iets nieuws", "pickupDates": ["2026-12-20T00:00:00"]},
    ]}
fetch_afval.post = fake_post
assert fetch_afval.main() == 0
out = json.loads((TMP / "afval.json").read_text())
assert calls[0][1]["postCode"] == "4191AB" and calls[1][1]["uniqueAddressID"] == "abc"
assert [i["date"] for i in out["items"]] == ["2026-12-15", "2026-12-18", "2026-12-20", "2026-12-29"]
assert out["items"][0] == {"date": "2026-12-15", "type": "gft", "label": "GFT"}
assert out["items"][1]["label"] == "PMD" and out["items"][2]["label"] == "Iets nieuws"
del os.environ["AFVAL_POSTCODE"]
assert fetch_afval.main() == 0  # zonder secret: netjes overslaan
print("OK afval")
