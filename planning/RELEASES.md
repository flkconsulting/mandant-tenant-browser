# Releases

`line` is the work branch of the version. `state` is one of: planned, testing, accepted, released. Test builds (`-test.N`) are listed in `notes`.

## Versions

| version | line | state | train | notes |
| --- | --- | --- | --- | --- |
<!-- | 1.0.0 | release/1.0 | planned | | | -->
| 1.0.0 | main | released | | Versionsnummer gesetzt 10.12. (Frank: „setz die Anwendung bitte auf Version 1.0.0“); Tag v1.0.0; enthält T-1; Pakete Mac und Windows gebaut und im Einsatz 10.12. (Frank: „Pakete gebaut, 1.0.0 ist im Einsatz“); öffentliches GitHub-Release v1.0.0 am 10.12. mit Mac-ZIP (arm64) und Windows-Setup (Frank: „erstell bitte ein Release v1.0.0 mit den Paketen“), Repo öffentlich unter MIT (D-18), Beitrag auf flk-consulting.de/mandant-tenant-browser/ |
| 1.1.0 | main | released | | Passkey unter Windows per Handy (QR), USB-Schlüssel und Windows Hello (D-20, D-21); Mac unverändert (D-1, F-8). Keine neuen Einstellungen, keine Datenumstellung. Prüfung 10.12.: Build ok, unit 253/2 übersprungen, e2e 70; npm audit 1 hoch, 11 mittel nur im Paketbau, Lockfile seit 1.0.0 unverändert. PRs #13–#15 gemergt (Frank: „mach das Du bitte PR #13 mergen, dann #14, dann #15“), Tag v1.1.0 auf 214da19 (Frank: „ja, Tag v1.1.0 setzen und pushen“); Pakete Mac (signiert „MTB Code Signing“) und Windows von Frank gebaut; öffentliches GitHub-Release v1.1.0 am 10.12. mit Mac-ZIP und Windows-Setup (Frank: „exe liegt in out/, bitte Release anlegen“) |
| 1.2.0 | main | testing | | Vorbereitet 11.12. (Frank: „ja, Version 1.2.0 vorbereiten“), Zweig feature/release-1.2.0 auf origin/main (4b8c313). Neu für Anwender: Download-Anzeige – Symbol in der Werkzeugleiste und Blase über der Seite mit Fortschritt, „Öffnen“, „Im Ordner zeigen“ (T-3, D-22). Keine neuen Einstellungen, keine Datenumstellung, Abhängigkeiten unverändert. Prüfung 11.12.: Build ok, unit 269/2 übersprungen, e2e 70; npm audit 1 hoch, 11 mittel, alle nur im Paketbau, Laufzeit 0, gleich wie 1.1.0; Lockfile seit 1.1.0 nur Versionsnummer geändert. Merge und Tag v1.2.0 am 11.12. (be88ebb), Mac-Paket gebaut. Wird nicht veröffentlicht: Die Korrekturen aus dem deep-Lauf (bf9a866, nach dem Tag) fehlen darin; ersetzt durch 1.2.1 (Q-28, Frank 12.12.: „Q-28: B“). |
| 1.2.1 | main | testing | | Vorbereitet 12.12. (Frank: „Q-28: B“), Zweig feature/release-1.2.1 auf origin/main (7ee3238). Wie 1.2.0 (Download-Anzeige, T-3, D-22), dazu die Korrekturen aus dem deep-Lauf 11.12.: Richtungs- und Steuerzeichen in Download-Dateinamen werden entfernt, lange Namen behalten ihre Endung (bf9a866), Beleg für den Preload in eingebetteten Rahmen (6ec5d34). Keine neuen Einstellungen, keine Datenumstellung, Abhängigkeiten unverändert. Prüfung 12.12.: Build ok, unit 277/2 übersprungen, e2e 71; npm audit 1 hoch, 11 mittel, alle nur im Paketbau (D-25, D-26), Laufzeit 0; Lockfile seit 1.2.0 nur Versionsnummer geändert. PR #26 gemergt, Tag v1.2.1 auf 0ecf9b0 (Frank: „ja, PR #26 mergen und Tag v1.2.1 setzen“). Wird nicht veröffentlicht: Die Versionsanzeige kam nach dem Tag; ersetzt durch 1.2.2 (Q-29, Frank 12.12.: „Q-29: Version 1.2.2“). |
| 1.2.2 | main | testing | | Vorbereitet 12.12. (Frank: „Q-29: Version 1.2.2“), Zweig feature/release-1.2.2 auf origin/main (e704201). Wie 1.2.1 (Download-Anzeige mit den Korrekturen aus dem deep-Lauf), dazu die Version unten links in der Seitenleiste (PR #28). Keine neuen Einstellungen, keine Datenumstellung, Abhängigkeiten unverändert. Prüfung 12.12.: Build ok, unit 277/2 übersprungen, e2e 72; npm audit 1 hoch, 11 mittel, alle nur im Paketbau (D-25, D-26), Laufzeit 0; Lockfile seit 1.2.1 nur Versionsnummer geändert. Offen: Merge, Tag v1.2.2, Pakete Mac/Windows (lokal, Frank), GitHub-Release, Kundenbericht auf 1.2.2. |

## Deliveries

Columns: `customer` (anonymized, e.g. "customer A"), `version`, `planned` and `done` (YYYY-MM-DD), `notes`.

| customer | version | planned | done | notes |
| --- | --- | --- | --- | --- |
<!-- | customer A | 1.0.0 | 2026-02-01 | | | -->
