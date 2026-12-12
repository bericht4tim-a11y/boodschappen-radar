# Tegelcontract voor het homescherm "Thuis"

Elke module schrijft één document naar de database van het Thuis-artefact: `tiles/<module-id>`.
Thuis rendert alle tegels generiek; een nieuwe module vraagt geen aanpassing aan Thuis.

```json
{
  "id": "boodschappen",
  "title": "Boodschappen",
  "link": "https://claude.ai/artifact/<slug>#lijst",
  "order": 10,
  "status": "ok | attention | alert",
  "headline": "7 open · 3 winkels",
  "lines": ["€ 39 voordeel deze week", "Duitsland: niet rijden"],
  "badge": "€ 39",
  "updated": "2026-12-12T06:31:00+01:00",
  "stale_after_hours": 30,
  "alerts": [{"text": "PMD morgen aan de straat", "level": "attention", "from": "2026-12-12T12:00", "until": "2026-12-13T09:00"}],
  "data": {}
}
```

- `status`: kleur van de tegel; `alert` komt ook in de actiebalk.
- `alerts`: tijdsgebonden meldingen; Thuis toont ze alleen tussen `from` en `until`. Zo kan "morgen" kloppen zonder dat er elk uur ververst wordt.
- `stale_after_hours`: daarna toont Thuis "verouderd".
- `data`: optioneel, voor tegels die iets zelf uitrekenen (bijv. ophaaldagen).
- Teksten zijn platte tekst; Thuis rendert nooit HTML uit een tegel.
