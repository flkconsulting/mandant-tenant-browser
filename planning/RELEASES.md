# Releases

`line` is the work branch of the version. `state` is one of: planned, testing, accepted, released. Test builds (`-test.N`) are listed in `notes`.

## Versions

| version | line | state | train | notes |
| --- | --- | --- | --- | --- |
<!-- | 1.0.0 | release/1.0 | planned | | | -->
| 1.0.0 | main | released | | Versionsnummer gesetzt 10.12. (Frank: „setz die Anwendung bitte auf Version 1.0.0“); Tag v1.0.0; enthält T-1; Pakete Mac und Windows gebaut und im Einsatz 10.12. (Frank: „Pakete gebaut, 1.0.0 ist im Einsatz“); öffentliches GitHub-Release v1.0.0 am 10.12. mit Mac-ZIP (arm64) und Windows-Setup (Frank: „erstell bitte ein Release v1.0.0 mit den Paketen“), Repo öffentlich unter MIT (D-18), Beitrag auf flk-consulting.de/mandant-tenant-browser/ |
| 1.1.0 | main | released | | Passkey unter Windows per Handy (QR), USB-Schlüssel und Windows Hello (D-20, D-21); Mac unverändert (D-1, F-8). Keine neuen Einstellungen, keine Datenumstellung. Prüfung 10.12.: Build ok, unit 253/2 übersprungen, e2e 70; npm audit 1 hoch, 11 mittel nur im Paketbau, Lockfile seit 1.0.0 unverändert. PRs #13–#15 gemergt (Frank: „mach das Du bitte PR #13 mergen, dann #14, dann #15“), Tag v1.1.0 auf 214da19 (Frank: „ja, Tag v1.1.0 setzen und pushen“); Pakete Mac (signiert „MTB Code Signing“) und Windows von Frank gebaut; öffentliches GitHub-Release v1.1.0 am 10.12. mit Mac-ZIP und Windows-Setup (Frank: „exe liegt in out/, bitte Release anlegen“) |

## Deliveries

Columns: `customer` (anonymized, e.g. "customer A"), `version`, `planned` and `done` (YYYY-MM-DD), `notes`.

| customer | version | planned | done | notes |
| --- | --- | --- | --- | --- |
<!-- | customer A | 1.0.0 | 2026-02-01 | | | -->
