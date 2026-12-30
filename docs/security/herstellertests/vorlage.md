# Herstellertests <version>, <JJJJ-MM-TT>

Anleitung: `docs/herstellertests.md`. Nie eintragen: Namen von Tenants, Anwendern oder Zertifikaten, Passwörter, Cookies, Tokens, Request-IDs.

## Kopf

| Angabe | Wert |
| --- | --- |
| Datum | |
| Version (`package.json`) | |
| Mac: Rechner / macOS | |
| Windows: Rechner / Windows-Version | |
| Durchführender (Rolle) | |
| Windows-Paket | unsigniert (Sollzustand) |

Ergebnis je Prüfpunkt: bestanden / Befund / nicht geprüft.

## Test a: Mac-Paket bauen und signieren

| Prüfpunkt | Ergebnis | Bemerkung |
| --- | --- | --- |
| `npm run paket:mac` endet ohne Fehler | | |
| Zip in `out/` vorhanden | | |
| `codesign -dv` zeigt Signatur des Zertifikats | | |
| `codesign --verify --deep --strict` ohne Fehler | | |
| Erster Start nach Gatekeeper-Bestätigung | | |

## Test b: Fuses Mac

| Prüfpunkt | Ergebnis | Bemerkung |
| --- | --- | --- |
| Automatischer Test `fuses` (2 von 2) | | |
| Installiert: EnableCookieEncryption Enabled | | |
| Installiert: RunAsNode Disabled | | |
| Installiert: EnableNodeOptionsEnvironmentVariable Disabled | | |
| Installiert: EnableNodeCliInspectArguments Disabled | | |
| Installiert: OnlyLoadAppFromAsar Enabled | | |
| Installiert: EnableEmbeddedAsarIntegrityValidation Enabled | | |

## Test c: Windows-Paket (unsigniert)

| Prüfpunkt | Ergebnis | Bemerkung |
| --- | --- | --- |
| `npm run paket:win` endet ohne Fehler | | |
| Installation, SmartScreen bestätigt | | |
| App startet ohne Fehlermeldung (Asar-Integrität) | | |
| Fuses am installierten Paket wie Test b (alle sechs) | | |

## Test d: Anmelde-Probe

Je Zeile Mac und Windows getrennt eintragen.

| Prüfpunkt | Ergebnis Mac | Ergebnis Windows | Bemerkung |
| --- | --- | --- | --- |
| Zwei Anwender gleichzeitig angemeldet | | | |
| MFA-Pop-up öffnet und schließt ab | | | |
| Nach Neustart weiter angemeldet | | | |
| Anwender A sieht nichts von B (und umgekehrt) | | | |
| Wegwerf-Tab startet ohne Anmeldung | | | |
| Zugangsdaten werden nur auf Klick eingesetzt | | | |
| Anwender löschen entfernt die Anmeldung | | | |
| Schlüsselbund-Abfrage einmal je Fassung (nur Mac) | | nicht zutreffend | |

## Test e: Passkey unter Windows

| Prüfpunkt | Ergebnis | Bemerkung |
| --- | --- | --- |
| Anmeldung mit Handy per QR-Code | | |
| Anmeldung mit USB-Sicherheitsschlüssel (PIN) | | |
| Anmeldung mit Windows Hello | | |
| Neuer Passkey (Handy oder USB-Schlüssel) | | |

## Test f: Tasten und Menüs (ab 1.4.0)

| Prüfpunkt | Ergebnis Mac | Ergebnis Windows | Bemerkung |
| --- | --- | --- | --- |
| Suche, neuer Tab, Tab wechseln | | | |
| W schließt den Tab, Umschalt+W das Fenster | | | |
| Suche auf der Seite | | | |
| Zoom je Tab (Windows auch Strg+Mausrad) | | | |
| Rechtsklickmenü auf Link, Textfeld, Fläche | | | |
| Seite als PDF sichern | | | |
| Excel-Datei aus SharePoint in genau einem Tab (ab 1.4.1) | | | |
| Tab in eigenem Fenster und zurück (ab 1.5.0) | | | |

## Befunde

| Nr. | Test / Prüfpunkt | Beschreibung | Schwere (schwer / mittel / gering) | Weiteres Vorgehen |
| --- | --- | --- | --- | --- |
| | | | | |

## Für den Nachtrag zur Kundenfassung

Je Zeile ein Satz, den die Kundenfassung übernehmen kann (nur Rollen und Ergebnisse, keine Namen).

| Thema | Aussage |
| --- | --- |
| Signatur Mac | |
| Fuses | |
| Windows-Paket (unsigniert) | |
| Anmeldung und Trennung der Anwender | |
| Passkey Windows | |
| Offene Befunde | |
