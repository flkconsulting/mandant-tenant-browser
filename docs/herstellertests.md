# Herstellertests: Anleitung

Diese Anleitung führt Frank durch die Tests, die nur lokal auf Mac und Windows laufen können (Server kann sie nicht). Sie gehören vor jede Auslieferung einer neuen Fassung. Vorläufig wird kein Windows-Installer ausgeliefert (D-31): Test c, Test e und die Windows-Teile von d und f entfallen, bis es wieder ein Windows-Paket gibt; im Protokoll stehen sie dann als „nicht geprüft“. Das Ergebnis kommt in ein Protokoll (siehe Abschnitt „Protokoll anlegen“). Hintergründe: `docs/installation.md`, Bedienung: `docs/bedienung.md`, Befunde `planning/FINDINGS.md` (F-1, F-5, F-10), Entscheidungen `planning/DECISIONS.md` (D-1, D-20, D-21, D-31).

Grundregeln:
- Getestet wird mit einem **Test-Tenant** und Testkonten, nie mit echten Kundendaten.
- Es wird das **installierte Paket** geprüft, nicht `npm start` (Ausnahme: Test a und b zu Beginn laufen im Repo).
- Jede Abweichung ins Protokoll schreiben, nicht aus dem Gedächtnis später.
- Ergebnisse im Protokoll: „bestanden“, „Befund“ oder „nicht geprüft“.

Vorbereitung auf jedem Rechner:
```bash
git status
npm ci
```
Die Version steht in `package.json` (Feld `version`); sie kommt in den Protokollkopf.

---

## Test a: Mac-Paket bauen und signieren

**Zweck:** Sicherstellen, dass das Mac-Paket entsteht und mit dem selbstsignierten Zertifikat signiert ist.

**Voraussetzung:** Mac; Zertifikat „Code-Signatur“ ist angelegt und vertraut (Einrichtung: `docs/installation.md`, Abschnitt Mac). Prüfen:
```bash
security find-identity -v -p codesigning
```
Der Name des Zertifikats muss in der Liste stehen.

**Schritte:**
1. Zertifikatsnamen in der Sitzung setzen (nie ins Repo schreiben):
```bash
export KB_MAC_IDENTITY="<Name des Zertifikats>"
```
2. Bauen:
```bash
npm run paket:mac
```
3. Das Ergebnis liegt in `out/` als `Mandant-Tenant-Browser-<version>-arm64-mac.zip`. Entpacken und die App in „Programme“ ablegen.
4. Signatur anzeigen und prüfen (Pfad zur App anpassen):
```bash
codesign -dv --verbose=2 /Applications/Mandant-Tenant-Browser.app
codesign --verify --deep --strict --verbose=2 /Applications/Mandant-Tenant-Browser.app
```
5. Beim ersten Start Gatekeeper bestätigen (Rechtsklick → Öffnen).

**Erwartet:** Der Build endet ohne Fehler. `codesign -dv` zeigt eine Signatur mit dem Namen des Zertifikats (Zeile „Authority“); `codesign --verify` endet ohne Fehlermeldung (bei Erfolg kommt nur „valid on disk“ und „satisfies its Designated Requirement“). Eine Notarisierung gibt es nicht und wird nicht erwartet.

**Bei Abweichung:**
- Build bricht ab mit Hinweis auf die Identität: `KB_MAC_IDENTITY` nicht gesetzt oder Zertifikat nicht vertraut; `security find-identity` prüfen, Vertrauen „Code-Signatur: Immer vertrauen“ setzen.
- `codesign --verify` meldet einen Fehler: Befund ins Protokoll, Paket nicht ausliefern.
- Wichtig: immer dasselbe Zertifikat verwenden, sonst sind gespeicherte Anmeldungen unlesbar.

---

## Test b: Fuses am Mac

**Zweck:** Prüfen, dass die Sicherheitsschalter (Fuses) im Paket richtig gesetzt sind.

**Voraussetzung:** Mac, `npm ci` gelaufen. Für den zweiten Teil die installierte App aus Test a.

**Schritte:**
1. Verzeichnispaket bauen und den automatischen Test starten:
```bash
npm run paket:mac -- --dir
KB_PAKET_TEST=1 npx vitest run fuses
```
2. Am installierten Paket von Hand lesen:
```bash
npx @electron/fuses read --app /Applications/Mandant-Tenant-Browser.app
```

**Erwartet:**
- Der Test meldet 2 von 2 bestanden.
- Die Ausgabe von `read` enthält diese Zeilen (andere Zeilen dürfen anders sein):

| Fuse | Soll |
| --- | --- |
| EnableCookieEncryption | Enabled |
| RunAsNode | Disabled |
| EnableNodeOptionsEnvironmentVariable | Disabled |
| EnableNodeCliInspectArguments | Disabled |
| OnlyLoadAppFromAsar | Enabled |
| EnableEmbeddedAsarIntegrityValidation | Enabled |

**Bei Abweichung:** Nicht ausliefern. Befund mit der betroffenen Zeile ins Protokoll; `scripts/fuses.mjs` und der Paketbau werden vom Entwickler geprüft. Stimmt nur das installierte Paket nicht, das Verzeichnispaket aber schon, wurde vermutlich eine andere Fassung installiert: neu entpacken und wiederholen.

---

## Test c: Windows-Paket

**Zweck:** Prüfen, dass das Windows-Paket baut, installiert, ohne Fehler startet (Asar-Integrität) und die Fuses stimmen.

**Voraussetzung:** Windows-Rechner mit Repo und `npm ci`. Das Paket ist **unsigniert**; das wird im Protokoll so festgehalten (kein Befund, sondern der Sollzustand).

**Schritte:**
1. Bauen:
```bash
npm run paket:win
```
2. Ergebnis: `out\Mandant-Tenant-Browser Setup <version>.exe`. Ausführen und installieren. SmartScreen bestätigen („Weitere Informationen“ → „Trotzdem ausführen“).
3. Die installierte App starten.
4. Fuses an der installierten App lesen (Pfad zur installierten .exe einsetzen; er steht im Verknüpfungs-Eigenschaftenfenster unter „Ziel“):
```bash
npx @electron/fuses read --app "<Pfad zur installierten .exe>"
```

**Erwartet:** Der Build endet ohne Fehler. Die App öffnet ohne Fehlermeldung. Die Fuses entsprechen der Tabelle aus Test b.

**Bei Abweichung:**
- App startet nicht oder zeigt eine Fehlermeldung: vermutlich Asar-Integrität oder Paketierung. Meldung wörtlich ins Protokoll (ohne Namen), Paket nicht ausliefern.
- Fuses weichen ab: wie Test b.

---

## Test d: Anmelde-Probe mit dem installierten Paket

**Zweck:** Prüfen, dass Anmeldung, Trennung der Anwender und gespeicherte Anmeldedaten im installierten Paket wie vorgesehen funktionieren (F-1, F-5).

**Voraussetzung:** Test-Tenant mit zwei Testkonten (Anwender A und B), MFA für mindestens ein Konto eingerichtet. Installiertes Paket aus Test a (Mac) bzw. c (Windows). Der Test läuft auf **Mac und Windows**, jeweils getrennt im Protokoll. Im MTB einen Kunden und die beiden Anwender anlegen (`docs/bedienung.md`, Abschnitte 3 und 4).

**Schritte:**
1. **Zwei Anwender gleichzeitig:** Für A und B je einen Tab öffnen (in der Zeile des Anwenders „+“) und beide am Test-Tenant anmelden. Beide Tabs müssen gleichzeitig angemeldet bleiben.
2. **MFA-Pop-up:** Bei der Anmeldung die MFA-Abfrage auslösen. Das Pop-up öffnet sich in einem eigenen Fenster; im Fenstertitel stehen Kunde und Kürzel des Anwenders. MFA abschließen.
3. **Neustart:** „Angemeldet bleiben = Ja“ wählen, App vollständig beenden und neu starten. A und B sind weiterhin angemeldet. (Blendet der Tenant die Frage aus, ist das Abmelden nach dem Neustart bekannt, F-1; im Protokoll vermerken.)
4. **Trennung:** In Tab A prüfen, dass B nicht zu sehen ist (anderes Konto angemeldet, keine Daten von B). Umgekehrt ebenso.
5. **Wegwerf-Tab:** In der Seitenleiste „Wegwerf-Tab öffnen“. Er startet auf `https://login.microsoftonline.com` ohne Anmeldung, auch wenn A und B angemeldet sind. Tab schließen, erneut öffnen: wieder ohne Anmeldung.
6. **Zugangsdaten nur auf Klick:** Bei Anwender A im Dialog „Anwender ändern“, Reiter „Anmeldedaten“, Anmeldename und Standard-Passwort des Testkontos hinterlegen. Eine Anmeldeseite öffnen: nichts wird von selbst ausgefüllt. Dann das Feld anklicken und über den Schlüssel-Knopf „Anmeldename einsetzen“ bzw. „Passwort einsetzen“ wählen: der Wert erscheint nur dann im Feld. Im Wegwerf-Tab geht es nicht (Hinweis „Im Wegwerf-Tab nicht möglich.“).
7. **Anwender löschen:** Anwender B in der Seitenleiste mit „×“ löschen und bestätigen. Dann B neu anlegen und einen Tab öffnen: keine Anmeldung mehr vorhanden.
8. **Schlüsselbund (nur Mac):** Beim ersten Start der Fassung fragt macOS nach dem Zugriff auf „Mandant-Tenant-Browser Safe Storage“. „Immer erlauben“ wählen. Erwartet ist eine Abfrage pro neuer Fassung, danach keine weitere (F-5). Mit „Verweigern“ wären die Anmeldungen für diesen Start unlesbar; dann App neu starten und erlauben.

**Erwartet:** Alle acht Punkte wie beschrieben. Unter Windows entfällt Punkt 8.

**Bei Abweichung:**
- Anmeldung geht nach Neustart verloren, obwohl „Angemeldet bleiben“ gewählt war: Befund, Zeitpunkt und Betriebssystem notieren.
- Anwender A sieht etwas von B: **schwerer Befund**; sofort stoppen, nicht ausliefern, den Entwickler benachrichtigen (Trennung ist eine harte Grenze).
- Schlüsselbund-Abfrage erscheint bei jedem Start: Befund (Zertifikat gewechselt? dann wie in `docs/installation.md` beschrieben).

---

## Test e: Passkey unter Windows (installiertes Paket)

**Zweck:** Prüfen, dass die Anmeldung mit Passkey unter Windows über den Windows-Dialog funktioniert (D-1, D-20, D-21, F-10).

**Voraussetzung:** Windows-Rechner mit installiertem Paket aus Test c. Testkonto mit Passkey auf dem Handy, mit einem USB-Sicherheitsschlüssel (FIDO2, PIN) und mit Windows Hello. Am Mac ist Passkey bewusst abgelehnt (F-8) und wird hier nicht geprüft.

**Schritte:** Je Variante beim Test-Tenant anmelden und „Passkey“ bzw. „Sicherheitsschlüssel“ wählen:
1. **Handy per QR-Code:** Im Windows-Dialog den QR-Code mit dem Handy scannen und bestätigen.
2. **USB-Schlüssel:** Schlüssel einstecken, PIN eingeben, Schlüssel berühren.
3. **Windows Hello:** Im Windows-Dialog Windows Hello wählen (Gesicht, Fingerabdruck oder PIN).
4. Zusätzlich, wenn möglich: einen neuen Passkey anlegen (nur Handy oder USB-Schlüssel).

**Erwartet:** Alle Varianten melden an. Windows Hello erscheint möglicherweise im Dialog; das ist erlaubt (D-21). Bei Hello auf das richtige Konto achten, weil die Hello-Passkeys in jedem Kundenbereich wählbar sind.

**Bei Abweichung:** Seite hängt oder Dialog erscheint nicht: Befund mit Variante ins Protokoll. Ist nur eine Variante betroffen, die anderen trotzdem prüfen.

---

## Test f: Tasten und Menüs (ab 1.4.0)

**Zweck:** Prüfen, was die automatischen Tests nicht können: echte Tasten und das sichtbare Rechtsklickmenü im installierten Paket.

**Voraussetzung:** Installiertes Paket, ein Kunde mit zwei offenen Tabs. Auf **Mac und Windows**, jeweils getrennt im Protokoll.

**Schritte:** Zuerst in die Seite klicken, dann (Mac Cmd, Windows Strg):
1. Mit K die Suche öffnen, mit T einen neuen Tab, mit Ctrl+Tab wechseln.
2. Mit W den Tab schließen: Das Fenster bleibt offen. Mit Umschalt+W schließt das Fenster.
3. Mit F auf der Seite suchen, mit G zum nächsten Treffer.
4. Mit Plus, Minus und 0 zoomen, unter Windows zusätzlich Strg+Mausrad. Der andere Tab behält seine Stufe.
5. Rechtsklick auf einen Link, in ein Textfeld und auf eine leere Fläche: Das Menü erscheint passend.
6. Mit Umschalt+P die Seite als PDF sichern: Die Datei liegt im Download-Ordner des Kunden.
7. Ab 1.4.1: Im Test-Tenant in SharePoint eine Excel-Datei im Browser öffnen: Es entsteht genau ein neuer Tab, kein leerer daneben (T-12).
8. Ab 1.5.0: Rechtsklick auf einen Tab, „In eigenem Fenster öffnen“: Die Seite zieht ohne Neuladen um, die Leiste zeigt den richtigen Kunden und Anwender. Das Fenster auf einen zweiten Monitor ziehen, dann schließen: Der Tab steht wieder in der Tab-Leiste (T-13).

**Erwartet:** Alle acht Punkte wie beschrieben.

**Bei Abweichung:** Befund mit Taste und Betriebssystem ins Protokoll.

---

## Protokoll anlegen

1. Vorlage kopieren (Datum und Version einsetzen):
```bash
cp docs/security/herstellertests/vorlage.md docs/security/herstellertests/<JJJJ-MM-TT>-<version>.md
```
2. Während der Tests ausfüllen: Kopf, je Prüfpunkt Ergebnis und Bemerkung, Befunde.
3. Die Tabelle „Für den Nachtrag zur Kundenfassung“ füllen (kurzer Satz je Test, den die Kundenfassung übernehmen kann).

**Nie ins Protokoll:** Namen von Tenants, Anwendern oder Zertifikaten, Passwörter, Cookies, Tokens, Request-IDs, Seriennummern von Schlüsseln, Screenshots mit solchen Angaben. Stattdessen Rollen („Testkonto A“, „Test-Tenant“, „Signatur-Zertifikat“).

**Ablage und Commit:** Die Datei liegt unter `docs/security/herstellertests/`. Vor dem Einchecken kurz auf die Liste oben prüfen. Commit auf dem eigenen Zweig, zum Beispiel:
```bash
git add docs/security/herstellertests/<JJJJ-MM-TT>-<version>.md
git commit -m "docs(security): Herstellertests <version>"
```
Das Pre-Push-Prüfen auf Geheimnisse (gitleaks) läuft beim Push automatisch.
