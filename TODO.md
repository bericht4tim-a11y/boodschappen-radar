# TODO

## Openstaand
- [ ] Repo vullen: zip pushen naar `bericht4tim-a11y/boodschappen-radar` en de workflow één keer handmatig draaien
- [ ] Productlijst aanleveren en de voorbeelden in `config/profile.yaml` (staples) vervangen
- [ ] Zoekterm "active fit" controleren tegen de echte productnaam op de verpakking
- [ ] DE-drempels bijstellen: `min_trip_saving_eur` (nu €25) en `trip_cost_eur` (nu €12)
- [ ] Na de eerste echte run: `data/health.json` en de kandidaten nalopen, valse treffers wegfilteren

## Idee: voorraad (samen een keer invoeren)
Doel: geen precieze voorraadadministratie, maar weten wat er thuis ruim ligt, zodat dat niet op de lijst komt en recepten er rekening mee houden.

Opzet:
- Nieuw tabblad **Voorraad** in het artefact, met per product alleen een status: **ruim** / **bijna op** / **op**. Geen aantallen.
- Opslag in de artefact-database: collectie `pantry`, één document per product (`name`, `status`, `category`, `updated`).
- Eenmalig samen invoeren: rijst, pasta, havermout, blikken tomaat, olie, kruiden, kattenvoer, energiedrank enz.
- Wekelijkse taak:
  - `ruim` → niet op de lijst; in recepten `home: true`
  - `bijna op` → op de lijst als er een actie is (en bij houdbaar: inslaan)
  - `op` → altijd op de lijst, ook zonder actie
- Afvinken in de boodschappenlijst van een voorraadproduct zet het automatisch terug op `ruim`.
- Recepten mogen de basisvoorraad uit `pantry` gebruiken in plaats van de vaste lijst in de taakprompt.
