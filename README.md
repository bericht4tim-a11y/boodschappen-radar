# Boodschappen-radar

Wekelijkse boodschappenlijst op basis van supermarktaanbiedingen en een persoonlijk profiel.

```
GitHub Actions (ma 06:15)            Claude scheduled task (ma ~07:45)       Artefact
┌───────────────────────────┐        ┌──────────────────────────────┐        ┌──────────────────┐
│ fetch_nl.py  PrijsProfeet │──┐     │ leest candidates.json +      │        │ lijst per winkel │
│ fetch_de.py  marktguru    │──┼──►  │ profile.yaml + prefs (db)    │ ─────► │ afvinken         │
│ pipeline.py  voorselectie │──┘     │ kiest winkels, schrijft week │        │ altijd / nooit   │
└───────────────────────────┘        └──────────────────────────────┘        │ Duitsland-check  │
   data/candidates.json                                                       └──────────────────┘
```

- **NL**: Albert Heijn, Jumbo, Lidl, Aldi, PLUS via de gratis [PrijsProfeet-API](https://github.com/PrijsProfeet/supermarkt-api). Bronvermelding is verplicht (staat in het artefact).
- **DE**: REWE en Kaufland rond postcode 47533 (Kleve) via de open-source [marktguru-CLI](https://github.com/udondan/marktguru). Alleen gezocht op de Duitse zoektermen van je basisproducten.
- **Deterministisch vs. LLM**: ophalen, filteren en sorteren gebeuren in Python. Claude kiest alleen de winkels en schrijft de lijst.

## Profiel aanpassen
`config/profile.yaml` → `staples`. Per product Nederlandse (`nl`) en Duitse (`de`) zoektermen, als deelstring in kleine letters. Let op valse treffers: `rijst` vindt ook `rijstwafels`. Maak een term dan specifieker.

## Lokaal testen
```bash
pip install pyyaml
python tests/test_pipeline.py          # nepdata, geen netwerk
python scripts/fetch_nl.py && python scripts/pipeline.py
```

## Optioneel
- `PRIJSPROFEET_KEY` als repo-secret: gratis key van prijsprofeet.nl/api, ruimere limiet (150/min in plaats van 30/min).

## Bekende risico's
- marktguru is onofficieel: de CLI haalt een key uit hun site. Breekt dat, dan faalt alleen de DE-stap (`continue-on-error`).
- Health-check: een keten met minder dan 20 acties in de week wordt gemarkeerd in de lijst.
- Prijzen kunnen per filiaal afwijken, vooral bij franchise-AH's en REWE.
