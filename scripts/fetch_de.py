#!/usr/bin/env python3
"""Zoekt mega deals bij REWE en Kaufland rond de ingestelde Duitse postcode.

Bron: marktguru (onofficieel) via de open-source CLI @udondan/marktguru.
Zoekt alleen op de Duitse zoektermen van je basisproducten: we willen geen
volledige folder, alleen weten of er iets is dat een ritje waard is.
"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import DATA, load_profile, normalize_de  # noqa: E402

CLI = ["npx", "--yes", "@udondan/marktguru@latest"]


def run(*args: str, timeout=120) -> str:
    p = subprocess.run([*CLI, *args], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.strip()[-400:] or f"exit {p.returncode}")
    return p.stdout


def as_list(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for k in ("results", "offers", "items", "data"):
            if isinstance(payload.get(k), list):
                return payload[k]
    return []


def main() -> int:
    profile = load_profile()
    de = profile["stores"].get("de", {})
    if not de.get("enabled"):
        print("DE uitgeschakeld")
        return 0

    run("set-country", "de")
    run("login")  # haalt de API-key uit marktguru.de
    terms = sorted({t for s in profile["staples"] for t in s.get("de", [])})

    result, errors, seen = {}, {}, set()
    for retailer in de["retailers"]:
        chain = retailer.lower()
        result[chain] = []
        for term in terms:
            try:
                out = run("search", "raw", term, "--retailer", retailer, "--zip", str(de["zip"]),
                          "--limit", "25", "--json")
                for r in as_list(json.loads(out or "[]")):
                    n = normalize_de(r, chain)
                    if n["id"] in seen:
                        continue
                    seen.add(n["id"])
                    n["matched_term"] = term
                    result[chain].append(n)
            except Exception as e:
                errors[f"{chain}:{term}"] = str(e)
        print(f"{retailer}: {len(result[chain])} treffers")

    out = DATA / "raw" / "de.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"source": "marktguru", "zip": de["zip"], "errors": errors, "chains": result},
                              ensure_ascii=False))
    return 0  # DE is optioneel: nooit de hele run laten falen


if __name__ == "__main__":
    sys.exit(main())
