# Tegelcontract voor het homescherm "Thuis"

Thuis: https://claude.ai/artifact/2MeNSdtnTkPHUFtbutL7sU (artefact `0afb0b40-468e-4eef-aef5-83702c4b61ef`), bron in `thuis/index.html`.

Losse pagina's (elk een eigen artefact met eigen database):
- Boodschappen-radar `4d0744d7-…` (bron `artifact/`): lijst, recepten, kookboek, voorraad.
- Afval `899be85c-04ec-47d3-900a-3be1e552e228` (bron `afval/`): `afval/kalender`, gevuld door de wekelijkse taak.
- Ideeën `49eae2f7-4bb3-4eff-a268-d2fcd41ab8a6` (bron `ideeen/`): `ideas/<n>` met besluit, antwoorden en done-markering.

Wie schrijft wat:
- Dagelijkse taak **Thuis bijwerken** (06:31): `tiles/boodschappen`, `tiles/vanavond`, `tiles/voorraad`, en kopieert `afval/kalender` uit Afval; ruimt verlopen `codes/*` op.
- Dagelijkse taak **Mail naar Thuis** (06:20): `mail/latest` en `codes/<code>`.
- Thuis rekent de tegels Afval, Mail en Kortingscodes zelf uit die gegevens uit, zodat "morgen" en "verloopt over 2 dagen" altijd kloppen.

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
