# Tickets

One row per ticket. Columns: `nr` (T-x), `since` (YYYY-MM-DD), `kind` (bug, feature), `rank` (bug: critical, high, normal; feature: high, normal, low), `effort` (S, M, L or empty), `state` (new, assessed, planned, in-progress, in-train, shipped, deferred, rejected), `version` (target version; required from state planned on), `source` (anonymized, e.g. "customer A, mail"), `summary`.

| nr | since | kind | rank | effort | state | version | source | summary |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
<!-- | T-1 | 2026-01-01 | bug | normal | S | new | | customer A, mail | example | -->
| T-1 | 2026-12-10 | feature | high | M | shipped | 1.0.0 | Frank, eigene Nutzung | Anmeldename und Passwort je Anwender in der Seitenleiste hinterlegen; zwei kleine Schaltflächen am Anwender setzen Anmeldename bzw. Passwort in das Feld der aktiven Seite ein, kein automatisches Ausfüllen. Grund: viele Sites melden nach Inaktivität ab und verlangen eine vollständige neue Anmeldung. Hängt an Q-10. |
| T-2 | 2026-12-10 | feature | high | | deferred | | Frank, eigene Nutzung | Rollen-Spiegel: dieselbe Seite gleichzeitig als zwei bis drei Anwender eines Kunden nebeneinander, Navigation und Scrollen laufen mit; z. B. Berechtigungen in SharePoint prüfen (was sieht Admin, Mitarbeiter, Gast). Bedingung (Frank 10.12.: „wenn sichergestellt ist, dass Rollen normale von mir wählbare Benutzerkonten sein können“): Rollen sind normale, frei gewählte Anwender, keine festen Rollentypen; jede Spalte behält ihre eigene Partition. Zurückgestellt (Frank 10.12.: „den ganzen Rollenspiegel erstmal verwerfen“); Entwürfe A/B/C in docs/superpowers/specs/2026-12-10-mtb-rollen-spiegel-entwuerfe/, gewählt war B. |
