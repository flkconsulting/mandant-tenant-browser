# Kunden-Browser – Konzept

Stand: 09.12.2026 · Status: **Freigegeben** von Frank am 09.12.2026 („Freigegeben, schreib den Umsetzungsplan für Variante A mit der Kürzelleiste im eingeklappten Zustand“)
Grundlage: Gespräch mit Frank vom 09.12.2026. Festlegungen, die nicht aus dem Gespräch stammen, sind als **Annahme (Claude)** markiert.

## 1. Zweck und Warum

Frank arbeitet als Berater in den Microsoft-365-/Entra-Tenants seiner Kunden. Dabei braucht er im selben Tenant zwei Anwender gleichzeitig in zwei Tabs. Kein Browser leistet das, weil Profile ihre Cookies je Profil teilen.

Chrome kann vieles, ist aber „zu eng an Google“. Chromium als Motor ist gewollt, Chrome als Produkt nicht: kein Google-Konto, kein Sync, keine Google-Dienste.

Der Kunden-Browser ordnet die Arbeit nach **Kunde → Anwender → Tabs**. Jeder Anwender hat eine eigene, abgeschottete Anmeldung.

Nutzer: zunächst nur Frank, auf Mac und Windows (zwei Rechner). Keine Verteilung an andere, kein Update-Server.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Mehrere Anwender desselben Tenants gleichzeitig in getrennten Tabs.
- Einmal anmelden je Anwender; alle Tabs dieses Anwenders teilen die Anmeldung.
- Nach dem Neustart ist alles wieder da: Kunden, Anwender, Tabs, Anmeldungen.
- Kunden ruhen lassen können (Speicher sparen, Ordnung).
- Verwechslungen zwischen Kunden und Anwendern sind sichtbar vermieden.
- Keine Google-Dienste im Betrieb.

**Nicht-Ziele**
- Kein Ersatz für den Alltagsbrowser.
- Keine Erweiterungen.
- Kein Sync.
- Keine Verteilung an andere, kein Update-Server.
- Keine Sperre mit Touch ID / Windows Hello in der ersten Fassung (siehe Abschnitt 13).

**Anti-Ziele** (dürfen nie eintreten)
- Anmeldung oder Daten wandern zwischen Anwendern.
- Anmeldung oder Daten wandern zwischen Kunden. Kunden sehen nichts voneinander, erst recht nicht.
- Ein Wegwerf-Tab hinterlässt Daten nach dem Schließen.

## 3. Randbedingungen

- Plattformen: macOS und Windows.
- Ein Nutzer, ein Entwickler; Frank kennt Electron aus dem ERP-Projekt.
- Kein kostenpflichtiges Apple-Entwicklerkonto.
- Kundenliste zwischen den Rechnern: vorerst Export/Import als Datei (Vorschlag Claude, von Frank angenommen).
- Gerätebasiertes SSO (macOS/Windows, Microsoft-Erweiterungen) bewusst **aus**. Anmeldung nur über die normale Microsoft-Anmeldeseite je Anwender.

## 4. Lösungswege

| Weg | Kern | Bewertung |
| --- | --- | --- |
| **A Electron** | Partition je Anwender, `WebContentsView` je Tab | **gewählt** |
| B CEF | gleiches Prinzip (Request Contexts) | C++, plattformabhängig, viel mehr Aufwand |
| C Eigener Chromium-Build (wie ungoogled-chromium) | Trennung tief in Chromium | Stunden-Builds, Patches alle 4 Wochen; für einen Nutzer zu teuer |
| Verworfen: Tauri | – | Auf dem Mac WebKit, nicht Chromium |
| Verworfen: Chrome-Erweiterung | – | wieder Chrome; keine saubere Trennung je Tab |

**Gewählt: A (Electron).** Begründung:
- Electron liefert Chromium als Motor und Partitionen als fertigen Trennungsmechanismus; es ist keine Chromium-Pflege nötig.
- Frank kennt Electron aus dem ERP-Projekt.
- Eine Codebasis für Mac und Windows.
- Frank hat A mit Electron ausdrücklich gewählt.

## 5. Datenmodell

Die Felder sind **Annahme (Claude)**; das Gespräch legt nur die Struktur fest.

```text
Kunde        id, name, farbe, ruhend (bool), downloadOrdner
  Anwender   id, kundeId, name, kuerzel, startAdressen[] (optional)
    Tab      id, anwenderId, url, titel, zuletztAngesehen, geschlafen (bool)
  WegwerfTab id, kundeId, url            (nicht gespeichert, nur zur Laufzeit)
```

Regeln:
- Ein **Kunde** hat beliebig viele Anwender und Wegwerf-Tabs.
- Ein **Anwender** gehört zu genau einem Kunden und besitzt Tabs. Er hat eine eigene Anmeldung (Partition).
- Ein **Tab** gehört zu genau einem Anwender und teilt dessen Anmeldung.
- Ein **Wegwerf-Tab** gehört zum Kunden, keinem Anwender. Jedes Mal frischer In-Memory-Speicher, weg beim Schließen. Er wird nicht über den Neustart hinweg wiederhergestellt (Annahme Claude).
- **Farbe** je Kunde, **Kürzel** je Anwender: Grundlage des Verwechslungsschutzes (Abschnitt 9).
- **Start-Adressen** je Anwender sind optional (z. B. Admin-Center, Entra).
- **Downloads** je Kunde in einen eigenen Ordner.

## 6. Technische Trennung

- Je Anwender eine eigene Partition: `session.fromPartition('persist:<kunde>-<anwender>')`. Cookies, Speicher und Cache sind damit je Anwender getrennt.
- Wegwerf-Tab: Partition **ohne** `persist:` (In-Memory), je Öffnen eine neue.
- Je Tab eine `WebContentsView` mit `webPreferences.partition`.
- Benennung (Annahme Claude): Partitionsname aus unveränderlichen IDs statt aus Anzeigenamen, damit Umbenennen nichts trennt oder vermischt; Wegwerf-Partitionen mit zufälliger, einmaliger Kennung.
- **Löschen eines Anwenders = Löschen seiner Partition.** Damit sind Anmeldung, Cookies, Speicher und Cache weg. Löschen eines Kunden löscht alle seine Anwender so.
- Alle Navigationen eines Tabs laufen in dessen Partition, auch Adressen, die in die Adressleiste getippt werden. Neue Fenster/Tabs, die aus einem Tab geöffnet werden, erben die Partition des Ursprungs (Annahme Claude).
- Pop-ups mit `window.open` (z. B. OAuth- und MFA-Fenster) bleiben in derselben Partition und behalten die `opener`-Beziehung; sonst bricht die Anmeldung (Annahme Claude).
- Der Kunden-Browser wird **nicht** als Standardbrowser registriert; Links aus anderen Programmen kommen also nicht an (Annahme Claude, folgt aus „kein Ersatz für den Alltagsbrowser“).
- Löschen eines Kunden oder Anwenders wird mit einem Dialog bestätigt, der nennt, was verloren geht (Anmeldung, Tabs). Es ist nicht umkehrbar. Der Download-Ordner des Kunden bleibt stehen, denn die Dateien gehören Frank (Annahme Claude).

## 7. Starten, Ruhen, Fortsetzen, Tab-Schlaf

**Starten:** Beim Neustart sind Kunden, Anwender, Tabs und Anmeldungen wieder da.

Entra arbeitet teils mit Sitzungs-Cookies ohne Ablaufdatum, die Chromium beim Beenden verwirft. Damit „Anmeldungen wieder da“ hält, sichert der Browser auch Sitzungs-Cookies je Anwender verschlüsselt und stellt sie beim Start wieder her, falls die Anmelde-Probe (Abschnitt 12a) zeigt, dass „Angemeldet bleiben“ allein nicht reicht (Annahme Claude).

**Wegwerf-Tabs** hinterlassen nichts auf der Platte, auch nicht nach Absturz oder Abbruch des Prozesses (In-Memory-Partition); der Test prüft das mit einem harten Abbruch (Annahme Claude).

**Ruhen / Fortsetzen:** Ein Schalter je Kunde.
- Ruhen entlädt alle Tabs des Kunden: kein Speicher, kein Hintergrundbetrieb.
- Anmeldungen und Tab-Liste bleiben erhalten.
- Fortsetzen lädt die Tabs aus der Liste wieder.
- Anlass: kein Auftrag beim Kunden **und** Speichermanagement.
- Ruhende Kunden sind in der Oberfläche sichtbar abgesetzt.

**Tab-Schlaf:** Auch bei aktiven Kunden schlafen lange nicht angesehene Tabs (wie in Chrome/Edge). Die Schwelle ist offen (Abschnitt 12).

Ob Anmeldungen nach dem Ruhen noch gültig sind, entscheidet der Microsoft-Dienst (Token-Laufzeit); siehe Abschnitt 11.

## 8. Speicherung und Verschlüsselung

- **Browserdaten (Cookies):** Electron-Fuse `cookieEncryption`; der Schlüssel liegt im Schlüsselbund bzw. in der OS-Krypto.
- **Eigene Daten** (Kunden, Anwender, Tab-Liste, Einstellungen): Schutz sensibler Werte mit `safeStorage`, **nur mit der asynchronen API** (die synchrone entfällt in Electron 46).
- **Mac-Signatur:** Der Schlüsselbund braucht eine feste Signatur. Dafür ein selbst erstelltes Zertifikat im eigenen Schlüsselbund (kostenlos), kein Apple-Entwicklerkonto.
- **Windows:** unsigniert; SmartScreen wird einmal bestätigt.
- Ablageort und Dateiformat der eigenen Daten (z. B. JSON im Anwenderverzeichnis) sind Annahme (Claude); Details beim Umsetzer (Abschnitt 12).
- Der Export der Kundenliste (Abschnitt 3) enthält Kunden (Name, Farbe), Anwender (Name, Kürzel) und Start-Adressen, aber **keine** Tab-Listen, Anmeldungen oder Cookies (Annahme Claude); auf dem zweiten Rechner meldet sich Frank neu an.

## 9. Oberfläche und Verwechslungsschutz

Entwürfe: `docs/superpowers/specs/2026-12-09-kunden-browser-entwuerfe/`

Approved draft: docs/superpowers/specs/2026-12-09-kunden-browser-entwuerfe/hauptfenster.html#A

Frank hat am 09.12.2026 Variante A gewählt: links eine Seitenleiste mit dem Baum Kunde → Anwender, oben die Tabs des gewählten Kunden. Die Varianten B und C bleiben in der Datei nur zum Vergleich.

Vorgabe von Frank für A:
- **Die Seitenleiste ist einklappbar.** Ein Schalter oben in der Leiste klappt sie ein und wieder aus.

Annahmen (Claude) zum Einklappen, im Entwurf so umgesetzt:
- Eingeklappt bleibt eine schmale Leiste (56 statt 276 px). Sie zeigt das Kürzel jedes Kunden in seiner Farbe; ruhende Kunden stehen gestrichelt unter einem Trennstrich. Ein Klick wechselt den Kunden, so bleibt der Verwechslungsschutz auch eingeklappt erhalten.
- Anwender, Ruhen und „Anwender anlegen“ gibt es nur in der ausgeklappten Leiste. Neue Tabs für einen Anwender öffnet eingeklappt das +-Menü der Tab-Leiste.
- Der Zustand (ein- oder ausgeklappt) bleibt über einen Neustart erhalten (Abschnitt 7). Ein Tastenkürzel dafür legt der Umsetzer fest.

Von Frank angenommene Vorgaben für die Oberfläche:
- Farbe je Kunde.
- Kürzel je Anwender im Tab.
- Die Adressleiste zeigt immer Kunde und Anwender.
- Ruhende Kunden sind sichtbar abgesetzt.
- Der Wegwerf-Tab ist als solcher erkennbar (Annahme Claude).

## 10. Google-freie Konfiguration

- Kein Google-Konto, kein Sync, keine Google-Dienste.
- Rechtschreibprüfung: Der Wörterbuch-Download geht sonst an ein Google-CDN. Entweder abschalten oder mit `setSpellCheckerDictionaryDownloadURL` auf eine andere Quelle umleiten.
- Weitere Chromium-Dienste mit Google-Bezug (Sicherheitsabfragen, Updates, Fehlerberichte u. a.) schaltet der Umsetzer ab, soweit Electron das zulässt.
- **Strenge (Frank, 09.12.2026):** Abschalten, was Electron erlaubt, und den Rest einmal nachweisen. Keine Sperrliste für Google-Domains, damit Kundenseiten, die selbst Google-Dienste einbinden (z. B. Schriften), nicht brechen.
- **Nachweis:** Einmal den Netzverkehr mitschneiden, beim Start und bei einer Anmeldung an einem Test-Tenant, und alle Verbindungen zu Google-Adressen auflisten, die der Browser selbst aufbaut (nicht die Kundenseite). Ergebnis und abgeschaltete Dienste stehen in `docs/`. Bleibt ein Restverkehr, der sich nicht abschalten lässt, wird er dort mit Grund genannt.
- Keine Erweiterungen.

## 11. Bekannte Grenzen und Risiken

- **Bedingter Zugriff:** Kunden, die „konformes Gerät“ oder „bekannter Browser“ verlangen, könnten den Browser ablehnen. Frank hat das bisher nicht erlebt. Gerätebasiertes SSO ist bewusst aus; solche Kunden sind damit voraussichtlich nicht bedienbar.
- **Mac-Signatur:** Frank hat einen Mac und einen Windows-Rechner. Das selbst erstellte Zertifikat liegt im Schlüsselbund dieses Macs; jede Fassung wird damit signiert, damit der Schlüsselbund-Zugriff über Updates hinweg gleich bleibt. Gatekeeper wird beim ersten Start einmal bestätigt (Annahme Claude).
- **Windows:** SmartScreen-Warnung bei jeder neuen Fassung möglich (Annahme Claude).
- **Electron-Abhängigkeit:** Chromium-Sicherheitsupdates kommen nur mit neuen Electron-Fassungen. Ohne Update-Server muss Frank selbst aktualisieren (Annahme Claude).
- **Verlust der Schlüsselbund-Daten** (z. B. neuer Rechner, neues Zertifikat) macht gespeicherte Anmeldungen unlesbar; neue Anmeldung nötig (Annahme Claude).
- **Speicher:** Viele gleichzeitige Tabs verbrauchen viel RAM; Ruhen und Tab-Schlaf mildern das.
- **Passkey / Touch ID / Windows Hello (Befund F-1, 09.12.2026):** Ohne Apple-Entwicklerkonto kann Electron diese Anmeldung nicht bedienen; die Anfrage hängt sonst und sperrt die Seite. Der Browser lehnt WebAuthn deshalb sofort ab, und Microsoft weicht auf den Authenticator oder Kennwort + MFA aus. Tenants, die nur phishing-resistente Anmeldung (Passkey, FIDO2) zulassen, sind damit nicht bedienbar. Siehe Q-1. **Nachtrag 10.12.2026 (F-9, D-20):** Unter Windows reicht Electron WebAuthn an den Windows-Dialog weiter; der MTB lässt dort Passkey vom Handy (QR-Code) und USB-Sicherheitsschlüssel zu und hält Windows Hello heraus (Anlegen nur `cross-platform`, Hinweise `security-key`/`hybrid`, `isUserVerifyingPlatformAuthenticatorAvailable` = false, keine Vorschlagsliste). Am Mac bleibt die Ablehnung (F-8). Umsetzung: `src/shared/webauthn.ts`. **Nachtrag (F-10, D-21):** Bei der Anmeldung bietet Windows Hello trotz der Hinweise trotzdem an; die Seite kann das nicht verhindern, es bleibt erlaubt.
- **„Angemeldet bleiben“ (Befund F-1):** Viele Tenants blenden die Frage aus. Ohne Sicherung der Sitzungs-Cookies (Abschnitt 7) wäre der Anwender dann nach jedem Neustart abgemeldet; deshalb wird gesichert.

## 12a. Reihenfolge: zuerst die Anmelde-Probe

Bevor Oberfläche und Datenhaltung gebaut werden, klärt eine kurze, wegwerfbare Probe das größte Risiko (Annahme Claude):
- Zwei Anwender desselben Tenants melden sich in einer minimalen Electron-App in zwei Partitionen an, inklusive MFA-Pop-up.
- Beenden, neu starten: Sind beide noch angemeldet? Wenn nicht, mit gesicherten Sitzungs-Cookies (Abschnitt 7) erneut prüfen.
- User-Agent: wie ein aktuelles Chrome derselben Chromium-Version, ohne den Zusatz „Electron/…“, damit Microsoft keinen unbekannten Browser sieht.
- Mit `cookieEncryption` und der Mac-Signatur aus Abschnitt 8.
- Test-Tenant: Franks eigener Tenant oder ein Entwickler-Tenant, kein Kundentenant.

## 12. Dem Umsetzer überlassen

- Technische Gestaltung der Oberfläche nach der von Frank gewählten Entwurfsvariante.
- Schwelle und Ablauf des Tab-Schlafs.
- Dateiformat und Ablageort der eigenen Daten; Format der Export-/Importdatei.
- Aufbau der Partitions-Namen im Detail (Abschnitt 6).
- Welche Google-Bezüge sich wie abschalten lassen, und das Werkzeug für den Mitschnitt (Abschnitt 10).
- Wiederherstellung nach Absturz, Umgang mit Pop-ups, Downloads und Datei-Dialogen im Detail.
- Teststrategie: mindestens ein Test, dass zwei Anwender desselben Tenants sich nicht gegenseitig sehen, und dass ein Wegwerf-Tab nach dem Schließen nichts hinterlässt (Annahme Claude).
- Projektaufbau, Build und Paketierung für Mac und Windows.

## 13. Spätere Ausbaustufen

- **Sperre je Kunde** mit Touch ID / Windows Hello, als Option je Kunde. Nicht Teil der ersten Fassung.
- Sonst keine geplant. Kein Sync, keine Verteilung.
