# Google-freie Konfiguration

Spec: `docs/superpowers/specs/2026-12-09-kunden-browser-design.md` §10. Stand: 09.12.2026, Electron 45.6.2 (Chromium 156).

Strenge (Frank): abschalten, was Electron erlaubt; den Rest einmal nachweisen. Keine Sperrliste für Google-Domains, damit Kundenseiten, die selbst Google-Dienste einbinden (z. B. Schriften), nicht brechen.

## Abgeschaltet oder entschärft

| Dienst | Maßnahme | Wo | Quelle |
| --- | --- | --- | --- |
| Rechtschreibprüfung | `setSpellCheckerEnabled(false)`, `setSpellCheckerLanguages([])` | `src/main/sitzung.ts`, jede Session (Anwender und Wegwerf-Tab) | Electron-Doku `session.md`, `tutorial/spellchecker.md` |
| Wörterbuch-Download (Standard: Chromium-CDN, ein Google-Host) | `setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/')` (Loopback ohne Dienst) | `src/main/sitzung.ts` | Electron-Doku `tutorial/spellchecker.md` (dort ausdrücklich als Mittel gegen Google-Anfragen genannt); auf macOS ein No-op, dort gilt die System-Rechtschreibung (nicht aktiv) |
| DNS-over-HTTPS | `app.configureHostResolver({ secureDnsMode: 'off' })` nach `ready` | `src/main/googlefrei.ts`, aufgerufen in `main.ts` | Electron-Doku `api/app.md`: Standard ist `automatic`, und „für manche DNS-Anbieter stellt der Resolver automatisch auf DoH um“; `'off'` verhindert jede DoH-Abfrage |
| Absturzberichte | `crashReporter.start()` wird nirgends aufgerufen; es gibt keinen `submitURL` | (Code) | Electron-Doku `tutorial/crash-reporting.md`: Berichte entstehen nur nach `start()` |
| Updates | kein `autoUpdater`, kein Update-Server | (Code) | Spec §11 |
| Sync, Konto, Erweiterungen | nicht Teil von Electron und nicht eingebaut | (Code) | Spec §10 |

## Chromium-Schalter: geprüft, nicht gesetzt

Electron nimmt Chromium-Schalter über `app.commandLine.appendSwitch` vor `ready` an (Electron-Doku `api/command-line-switches.md`). Wirksam ist ein Schalter aber nur, wenn der Code dazu in Electron steckt. Die Binärprüfung unten legt nahe, dass die Browser-Schicht von Chrome (Hintergrunddienste, Komponenten-Updater, Sync) in Electron fehlt (Schluss aus dem Befund, keine Herstellerangabe).

Prüfung: Zeichenketten der Datei `Electron Framework` (Electron 45.6.2, macOS) nach dem Schaltername durchsucht (`strings`). Nicht enthalten, also ohne Wirkung und deshalb nicht gesetzt:

- `disable-background-networking`
- `disable-component-update`
- `disable-sync`
- `no-pings`
- `disable-domain-reliability`
- `disable-client-side-phishing-detection`
- `metrics-recording-only`

Der Schalter `disable-features` ist enthalten. Welche benannte Funktion Google-Verkehr erzeugt, ließ sich aber weder aus der Electron-Doku noch aus dem Mitschnitt (unten) belegen; ohne Beleg wird keine gesetzt. Zeigt ein späterer Mitschnitt einen Google-Host, den der Browser selbst aufbaut, wird dort gezielt nachgezogen.

Die Binärdatei enthält Google-Endpunkte (Rechtschreibdienst `googleapis.com/spelling`, Domain-Reliability-Upload `clients2.google.com/domainreliability/upload`, Erweiterungs-Updates `clients2.google.com/service/update2/crx`). Sie sind nur Code-Pfade; im Mitschnitt wurde keiner davon angefragt. Der Rechtschreibdienst ist durch die abgeschaltete Prüfung ausgeschlossen, Erweiterungen gibt es nicht.

## Client Hints (offener Punkt aus Task 4)

Geprüft in einem Tab mit synthetischer lokaler Seite: `navigator.userAgentData.brands` enthält nur `Not:A-Brand` und `Chromium`, die Plattform ist `macOS`. Weder „Electron“ noch der App-Name tauchen auf. Der User-Agent selbst wird in `src/main/sitzung.ts` (`bereinigterUserAgent`) bereinigt. Kein Handlungsbedarf. Hinweis: Es fehlt die Marke „Google Chrome“, die echtes Chrome sendet; nur falls ein Tenant daran Anstoß nimmt, wäre das ein Thema für eine eigene Entscheidung.

## Netzmitschnitt

Werkzeug: `node scripts/netzmitschnitt.mjs <netlog.json>` liest ein Chromium-NetLog und listet die angefragten Hosts (nur Hostnamen, nie Pfad oder Query), getrennt nach Google-Domains (`google`, `gstatic`, `googleapis`, `gvt1`, `doubleclick`, `googleusercontent`) und Rest. Die Prüfung trifft jeden Hostnamen, in dem ein Label genau `google`, `gstatic` usw. heißt; Fehltreffer sind möglich (z. B. `google.example.org`), das Ergebnis ist von Hand zu lesen.

### Mitschnitt ohne Tenant (Entwicklungslauf, 09.12.2026)

Start der App mit leerem Datenordner, ein Tab auf einen lokalen Testserver (127.0.0.1), 30 Sekunden Laufzeit, vor und nach den obigen Maßnahmen:

| Lauf | Google-Domains | Übrige Hosts |
| --- | --- | --- |
| ohne Maßnahmen | 0 | 127.0.0.1 |
| mit Maßnahmen | 0 | 127.0.0.1 |

Chromium in Electron baut im Leerlauf also von sich aus keine Google-Verbindung auf; die Maßnahmen sichern das gegen die Fälle ab, die erst bei Rechtschreibung (Windows, Linux) oder DNS-Umstellung auftreten.

### Mitschnitt mit Anmeldung am Test-Tenant

Ergebnis: **offen – lokaler Schritt (Frank).** Nicht auf dem Server und nicht mit einem Kundentenant ausführen; nur Franks eigener oder ein Entwickler-Tenant.

1. Aus dem Projektordner, jeweils mit eigenem Datenordner:
   - Nur Start: `npx electron . --user-data-dir=/tmp/kb-netlog-start --log-net-log=/tmp/kb-start.json`, nach etwa einer Minute beenden.
   - Mit Anmeldung: `npx electron . --user-data-dir=/tmp/kb-netlog-login --log-net-log=/tmp/kb-login.json`, Kunde und Anwender für den Test-Tenant anlegen, anmelden (auch MFA), beenden.
2. Auswerten: `node scripts/netzmitschnitt.mjs /tmp/kb-start.json` und dasselbe für `/tmp/kb-login.json`.
3. Ergebnis hier eintragen: Datum, Anzahl, Hostnamen. Google-Hosts, die die **Kundenseite** (Microsoft-Anmeldung, eingebundene Schriften) selbst anfordert, getrennt von Hosts des Browsers auflisten; erstere gelten nicht als Fehler (Spec §10). Keine Tenant-Namen, keine URLs mit Query. Das NetLog selbst enthält Anmeldedaten und gehört nicht ins Repository; danach löschen.

### Restverkehr des Browsers, der sich nicht abschalten lässt

Bisher keiner festgestellt (siehe Entwicklungslauf). Nach dem lokalen Mitschnitt hier mit Host und Grund ergänzen.

DevTools (D-7): Der Netzverkehr der DevTools wird im nächsten Mitschnitt mit geprüft.
