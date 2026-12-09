"""Gedeelde helpers: paden, profiel en het ene schema waar elke bron naartoe gaat.

Genormaliseerd aanbod (dict):
  id, chain, country, name, brand, category, price, was, discount_pct, saving_eur,
  mechanism, multi_qty, multi_price, unit_price, unit, quantity,
  valid_from, valid_until, loyalty_price, loyalty_program, private_label, url, image
"""
from __future__ import annotations

import os
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(os.environ.get("RADAR_DATA") or ROOT / "data")

CHAIN_LABEL = {
    "albert_heijn": "Albert Heijn", "jumbo": "Jumbo", "lidl": "Lidl", "aldi": "Aldi",
    "plus": "PLUS", "rewe": "REWE", "kaufland": "Kaufland",
}

MECHANISM_NL = {
    "percentage": "korting", "multi_buy": "meer kopen", "x_plus_y_free": "gratis erbij",
    "nth_half_price": "2e halve prijs", "fixed_price": "actieprijs",
}


def load_profile() -> dict:
    return yaml.safe_load((ROOT / "config" / "profile.yaml").read_text())


def _num(v):
    try:
        return round(float(v), 2) if v is not None and v != "" else None
    except (TypeError, ValueError):
        return None


def mechanism_text(promotion_type, multi_qty, multi_price, discount_pct, keywords) -> str:
    if multi_qty and multi_price:
        return f"{int(multi_qty)} voor €{multi_price:.2f}".replace(".", ",")
    if promotion_type in ("x_plus_y_free", "nth_half_price"):
        return MECHANISM_NL[promotion_type]
    if discount_pct:
        return f"{round(discount_pct)}% korting"
    if keywords:
        return str(keywords[0])
    return MECHANISM_NL.get(promotion_type or "", promotion_type or "actie")


def normalize_nl(r: dict) -> dict:
    price, was = _num(r.get("price")), _num(r.get("original_price"))
    disc = _num(r.get("savings_percentage")) or _num(r.get("discount_percentage"))
    if disc is None and price and was and was > price:
        disc = round((1 - price / was) * 100, 1)
    mq, mp = _num(r.get("multi_buy_quantity")), _num(r.get("multi_buy_price"))
    return {
        "id": r.get("product_id"),
        "base_id": r.get("base_product_id"),
        "chain": r.get("retailer"),
        "country": "NL",
        "name": (r.get("name") or "").strip(),
        "brand": r.get("brand"),
        "category": r.get("unified_category"),
        "retailer_category": r.get("retailer_category"),
        "price": price,
        "was": was,
        "discount_pct": disc,
        "saving_eur": _num(r.get("savings_amount")),
        "mechanism": mechanism_text(r.get("promotion_type"), mq, mp, disc, r.get("promotional_keywords")),
        "multi_qty": mq,
        "multi_price": mp,
        "unit_price": _num(r.get("unit_price")),
        "unit": r.get("unit"),
        "quantity": r.get("quantity"),
        "valid_from": (r.get("valid_from") or "")[:10] or None,
        "valid_until": (r.get("valid_until") or "")[:10] or None,
        "status": r.get("promotion_status"),
        "loyalty_price": _num(r.get("loyalty_price")),
        "loyalty_program": r.get("loyalty_program"),
        "private_label": r.get("private_label"),
        "url": r.get("product_url"),
        "image": r.get("image_url"),
    }


def _first(d: dict, *keys):
    """Pak het eerste gevulde veld; ondersteunt geneste paden 'a.b'."""
    for k in keys:
        cur = d
        for part in k.split("."):
            cur = cur.get(part) if isinstance(cur, dict) else None
        if cur not in (None, "", []):
            return cur
    return None


def normalize_de(r: dict, chain: str) -> dict:
    """marktguru-JSON is onofficieel; daarom defensief op meerdere veldnamen."""
    price = _num(_first(r, "price", "offerPrice", "newPrice"))
    was = _num(_first(r, "oldPrice", "referencePrice", "regularPrice"))
    disc = _num(_first(r, "discount", "discountPercentage"))
    if disc is None and price and was and was > price:
        disc = round((1 - price / was) * 100, 1)
    name = _first(r, "product.name", "name", "title", "description") or ""
    brand = _first(r, "brand.name", "brand", "product.brand.name")
    vf = _first(r, "validFrom", "validityDates.0.from", "from")
    vu = _first(r, "validTo", "validUntil", "validityDates.0.to", "to")
    return {
        "id": f"{chain}:{_first(r, 'id', 'offerId') or abs(hash(name))}",
        "base_id": None,
        "chain": chain,
        "country": "DE",
        "name": str(name).strip(),
        "brand": brand if isinstance(brand, str) else None,
        "category": _first(r, "category.name", "categories.0.name"),
        "retailer_category": None,
        "price": price,
        "was": was,
        "discount_pct": disc,
        "saving_eur": round(was - price, 2) if price and was and was > price else None,
        "mechanism": f"{round(disc)}% Rabatt" if disc else "Angebot",
        "multi_qty": None,
        "multi_price": None,
        "unit_price": _num(_first(r, "unitPrice", "referencePricePerUnit")),
        "unit": _first(r, "unit.shortName", "unit"),
        "quantity": _first(r, "quantity", "volume"),
        "valid_from": str(vf)[:10] if vf else None,
        "valid_until": str(vu)[:10] if vu else None,
        "status": "active",
        "loyalty_price": None,
        "loyalty_program": None,
        "private_label": None,
        "url": _first(r, "url", "link"),
        "image": _first(r, "imageUrl", "image"),
    }


_ws = re.compile(r"\s+")


def norm_text(s: str | None) -> str:
    return _ws.sub(" ", (s or "").lower()).strip()
