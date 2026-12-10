# Releases

`line` is the work branch of the version. `state` is one of: planned, testing, accepted, released. Test builds (`-test.N`) are listed in `notes`.

## Versions

| version | line | state | train | notes |
| --- | --- | --- | --- | --- |
<!-- | 1.0.0 | release/1.0 | planned | | | -->
| 1.0.0 | main | released | | Versionsnummer gesetzt 10.12. (Frank: „setz die Anwendung bitte auf Version 1.0.0“); Tag v1.0.0; enthält T-1; Pakete Mac und Windows gebaut und im Einsatz 10.12. (Frank: „Pakete gebaut, 1.0.0 ist im Einsatz“); öffentliches GitHub-Release v1.0.0 am 10.12. mit Mac-ZIP (arm64) und Windows-Setup (Frank: „erstell bitte ein Release v1.0.0 mit den Paketen“), Repo öffentlich unter MIT (D-18), Beitrag auf flk-consulting.de/mandant-tenant-browser/ |
| 1.1.0 | main | testing | | Vorbereitet 10.12. (Frank: „A, dann B“), Zweig feature/release-1.1.0 auf Basis von PR #13. Neu für Anwender: Passkey-Anmeldung unter Windows per Handy (QR), USB-Sicherheitsschlüssel und Windows Hello (D-20, D-21); am Mac weiter keine Passkeys (D-1, F-8). Keine neuen Einstellungen, keine Datenumstellung, Abhängigkeiten unverändert. Prüfung: Build ok, unit 253/2 übersprungen, e2e 70; npm audit 1 hoch, 11 mittel, alle nur im Paketbau (electron-builder, tar), Laufzeit ohne Abhängigkeiten, Lockfile seit 1.0.0 unverändert. Offen: Merge #13, Tag v1.1.0, Pakete Mac/Windows (lokal, Frank). |

## Deliveries

Columns: `customer` (anonymized, e.g. "customer A"), `version`, `planned` and `done` (YYYY-MM-DD), `notes`.

| customer | version | planned | done | notes |
| --- | --- | --- | --- | --- |
<!-- | customer A | 1.0.0 | 2026-02-01 | | | -->
