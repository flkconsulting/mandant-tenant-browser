# Mandant-Tenant-Browser (MTB)

Ein Chromium-basierter Desktop-Browser (Electron) für alle, die täglich in mehreren Kunden-Tenants arbeiten, etwa in Microsoft 365, Entra ID oder SharePoint.

Jeder Kunde bekommt einen streng getrennten Bereich. Innerhalb eines Kunden ist auch jeder Anwender (jedes Konto) getrennt. So lässt sich derselbe Tenant mit mehreren Konten gleichzeitig nutzen, ohne Abmelden, ohne private Fenster und ohne Browser-Profile.

![App-Icon](build/icon.png)

## Funktionen

- **Kunden und Anwender:** Kunden mit Name, Kürzel und Farbe; darunter beliebig viele Anwender mit eigener Anmeldung und optionaler Start-Adresse.
- **Strikte Trennung:** Jeder Anwender hat eine eigene Chromium-Partition mit eigenen Cookies, eigenem Speicher und eigenem Cache. Kunden und Anwender sehen nichts voneinander.
- **Verwechslungsschutz:** Die Kundenfarbe und das Anwender-Kürzel stehen in Seitenleiste, Tab-Leiste und Adresszeile.
- **Wegwerf-Tab:** Ein Tab ohne Anwender, der jedes Mal ohne Anmeldung beginnt und beim Schließen alles vergisst.
- **Sitzungen bleiben erhalten:** Kunden, Anwender, Tabs und Anmeldungen sind nach einem Neustart wieder da.
- **Ruhen und Tab-Schlaf:** Ganze Kunden oder lange nicht angesehene Tabs werden entladen und sparen Speicher.
- **Favoriten je Anwender:** Eine Favoriten-Leiste mit Ordnern, die sich ein- und ausblenden lässt.
- **Anmeldedaten je Anwender:** Anmeldename, Standard-Passwort und Passwörter je Seite lassen sich hinterlegen und per Klick in das gewählte Feld einsetzen. Automatisches Ausfüllen gibt es nicht.
- **Downloads je Kunde:** optional mit eigenem Download-Ordner.
- **Export und Import:** Die Kundenliste lässt sich exportieren und importieren (ohne Anmeldungen und Passwörter).
- **DevTools:** für den aktiven Tab mit F12.

Die vollständige Bedienungsanleitung steht in [docs/bedienung.md](docs/bedienung.md).

## Sicherheit und Datenschutz

- Der gespeicherte Zustand (Kundenliste, Anmeldedaten, Cookies) wird mit `safeStorage` von Electron verschlüsselt, also mit dem Schlüsselbund des Betriebssystems.
- Das Paket setzt die Electron-Fuses: Cookie-Verschlüsselung an, `RunAsNode`, `NODE_OPTIONS` und `--inspect` aus, Laden nur aus der geprüften `app.asar`.
- Kamera, Mikrofon, Standort, Benachrichtigungen und Client-Zertifikate werden abgelehnt.
- Kein Auto-Update, keine Telemetrie, kein Sync, keine Absturzberichte.
- Google-Dienste von Chromium sind so weit abgeschaltet, wie Electron es erlaubt (Rechtschreib-Wörterbücher, DNS-over-HTTPS). Details stehen in [docs/google-frei.md](docs/google-frei.md).

Hast du eine Sicherheitslücke gefunden? Dann melde sie bitte nicht als öffentliches Issue, sondern über „Report a vulnerability“ im Reiter *Security* dieses Repositorys.

## Bekannte Grenzen

- Passkey: Unter Windows mit Handy (QR-Code) oder USB-Sicherheitsschlüssel möglich; bei der Anmeldung kann Windows zusätzlich Windows Hello anbieten. Am Mac werden Passkey, Touch ID und Sicherheitsschlüssel abgelehnt; Tenants, die dort ausschließlich Passkey oder FIDO2 erlauben, sind nicht bedienbar.
- Es gibt keine Browser-Erweiterungen.
- Tenants mit Conditional Access, die ein konformes Gerät verlangen, lehnen den MTB womöglich ab.
- Sicherheitsupdates für Chromium kommen nur mit einer neuen Fassung des MTB.

Die vollständige Liste steht in [docs/bedienung.md, Abschnitt 13](docs/bedienung.md#13-bekannte-grenzen).

## Abgleich mit Microsoft 365 Lighthouse

Stand: Dezember 2026. Quelle: [Übersicht über Microsoft 365 Lighthouse](https://learn.microsoft.com/de-de/microsoft-365/lighthouse/m365-lighthouse-overview?view=o365-worldwide) und die [Anforderungen](https://learn.microsoft.com/de-de/microsoft-365/lighthouse/m365-lighthouse-requirements?view=o365-worldwide) auf Microsoft Learn.

**Frage:** Deckt Microsoft 365 Lighthouse ab, wofür der MTB gedacht ist?

**Ergebnis:** Nein, die beiden lösen verschiedene Aufgaben. Lighthouse ist ein Verwaltungsportal für Microsoft-Partner im CSP-Programm (Cloud Solution Provider). Es zeigt Daten vieler Kunden-Tenants zusammen und ändert sie zentral. Der Zugriff läuft über delegierte Administratorrechte (GDAP oder DAP) mit einem einzigen Partnerkonto. Der MTB selbst liest und ändert keine Daten. Er ist der Arbeitsplatz, an dem man sich mit mehreren echten Konten gleichzeitig und streng getrennt in Tenants anmeldet. Die beiden ergänzen sich mehr, als dass sie sich überschneiden.

### Abgleich der Funktionen

| Lighthouse | MTB | Bewertung |
| --- | --- | --- |
| Tenant-Liste mit Suche, Tags, Filtern und Export | Kundenliste mit Name, Kürzel und Farbe, Export und Import; keine Suche, Tags oder Filter | Teilweise abgedeckt |
| „Manage services“: Links in die Admin-Center des gewählten Kunden | Start-Adresse und Favoriten je Anwender, von Hand gepflegt | Ähnlicher Zweck, beim MTB ohne Tenant-ID und ohne fertige Linkliste |
| Notizen und Ansprechpartner je Kunde | fehlt | Kleine Lücke |
| Zugriff über GDAP/DAP mit Partnerkonto und Rollen je Kunde | eigene Anmeldung je Anwender, mit beliebigem Konto | Anderer Ansatz |
| Mehrere Konten im selben Tenant gleichzeitig | nicht vorgesehen (ein Partner-Benutzer) | Stärke des MTB |
| Trennung von Cookies, Speicher und Cache je Kunde und Anwender | nicht relevant (Portal) | Stärke des MTB |
| Übergreifende Ansichten: Benutzer, Geräte, Bedrohungen, riskante Anmeldungen, Service Health, Warnungen | fehlt | Nicht Aufgabe des MTB |
| Baselines, Bereitstellungspläne, Abweichungsberichte, Skripte | fehlt | Nicht Aufgabe des MTB |
| Kennwort zurücksetzen, MFA und SSPR einrichten | im Admin-Center im Tab | Nicht Aufgabe des MTB |
| Verkaufschancen (Sales Advisor), Copilot-Einblicke | fehlt | Nicht Aufgabe des MTB |

### Wo der MTB mehr leistet

- **Ohne CSP-Programm:** Lighthouse steht nur Partnern im CSP-Programm offen. Den MTB kann jeder nutzen, der in mehreren Tenants arbeitet.
- **Ohne delegierte Rechte:** Kunden ohne GDAP oder DAP lassen sich in Lighthouse nicht aufnehmen. Im MTB meldet man sich mit dem Konto an, das der Kunde bereitstellt.
- **Tenants außerhalb der Lighthouse-Grenzen:** Mehr als 2.500 lizenzierte Benutzer, kein passendes Abonnement oder eine andere Region als der Partner: Dann bietet Lighthouse nur GDAP-Verwaltung, Benutzersuche, Tags und Service Health.
- **Lücken bei GDAP:** Microsoft nennt Funktionen, die auch mit GDAP-Rollen in Lighthouse nicht gehen. Der empfohlene Ausweg ist, das Admin-Center im Kunden-Tenant selbst zu öffnen. Genau dafür ist der MTB gebaut.
- **Arbeiten als Konto des Kunden:** Mehrere Konten im selben Tenant gleichzeitig, Testbenutzer und SharePoint aus Sicht der Anwender. GDAP vergibt Adminrollen und keine Sicht als Anwender.

### Wo der MTB an Gewicht verliert

Für einen CSP-Partner mit vollständig eingerichtetem GDAP braucht ein Techniker keine eigenen Konten je Kunde mehr: Ein Partnerkonto und die Admin-Center-Links aus Lighthouse reichen. Dann übernimmt Lighthouse den Kern der täglichen Administration. Für den MTB bleiben die Arbeit aus Sicht der Anwender, mehrere Konten gleichzeitig und alle Kunden, die Lighthouse nicht oder nur eingeschränkt aufnimmt.

## Entwicklung

Voraussetzungen: Node.js (aktuelle LTS-Version) und npm, macOS oder Windows.

Stack: Electron 45, TypeScript, esbuild, Vitest und Playwright (`_electron`).

```bash
npm ci            # Abhängigkeiten installieren
npm start         # bauen und die App starten
npm run build     # nach dist/ bündeln
npm run typecheck # TypeScript prüfen
npm test          # Unit-Tests (Vitest, tests/unit)
npm run e2e       # E2E-Tests (Playwright, tests/e2e); vorher npm run build
```

Projektaufbau:

| Pfad | Inhalt |
| --- | --- |
| `src/main/` | Hauptprozess: Fenster, Tabs, Partitionen, Speicher, Rechte, Downloads |
| `src/preload/` | Preload-Skripte für das Fenster und für die Tabs |
| `src/renderer/` | Oberfläche (Seitenleiste, Tab-Leiste, Dialoge) |
| `src/shared/` | Gemeinsame Typen und reine Logik |
| `tests/` | Unit- und E2E-Tests |
| `scripts/` | Build, Paketierung, Fuses, Icon und Git-Hooks |
| `docs/` | Bedienung, Installation, Konzepte und Pläne |
| `planning/` | Entscheidungen (D-x), Fragen (Q-x), Befunde (F-x) und Tickets (T-x) |

Der Pre-Push-Hook sucht mit [gitleaks](https://github.com/gitleaks/gitleaks) nach Geheimnissen. So aktivierst du ihn in jedem Klon:

```bash
git config core.hooksPath scripts/git-hooks
```

## Pakete bauen

```bash
npm run paket:mac   # macOS: signiertes ZIP in out/ (benötigt KB_MAC_IDENTITY)
npm run paket:win   # Windows: NSIS-Installer in out/ (unsigniert)
```

Signatur, Zertifikat und Fuses-Prüfung sind in [docs/installation.md](docs/installation.md) beschrieben. Das Paket enthält nur `dist/` und `package.json`.

## Mitarbeit

Issues und Pull Requests sind willkommen. Bitte beachte:

- Tests und Demos laufen nur mit synthetischen Daten und Test-Tenants, nie mit echten Kundendaten.
- Keine Geheimnisse im Repository, auch keine Cookies, Tokens oder Passwörter.
- Eine Änderung, die die Trennung zwischen Kunden oder Anwendern schwächt, braucht eine eigene, begründete Entscheidung in `planning/DECISIONS.md`.

Die Arbeitsregeln für Mitwirkende und Coding-Agents stehen in [AGENTS.md](AGENTS.md).

## Warum nicht Firefox Multi-Account Containers?

**Frage:** Reichen die [Multi-Account Containers](https://github.com/mozilla/multi-account-containers) von Firefox nicht aus, um mehrere Kunden-Tenants und mehrere Konten pro Tenant getrennt zu nutzen?

**Kurze Antwort:** Für gelegentliches Arbeiten ohne strenge Anforderungen oft ja. Eine verlässliche Trennung für die Arbeit mit Microsoft 365 und Entra ID bieten sie nicht. Die Erweiterung trennt nur Cookies zugesichert, und bei der Microsoft-Anmeldung sind mehrere Fehler offen.

Stand der Recherche: 12.12.2026, Erweiterung in Version 8.4.1. Quellen sind die MDN-Doku zu [`contextualIdentities`](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/contextualIdentities), das GitHub-Repository der Erweiterung und die [Firefox-Doku für Admins](https://firefox-admin-docs.mozilla.org/). Punkte mit „vermutlich“ sind nicht durch eine offizielle Quelle belegt.

| Punkt | Firefox Multi-Account Containers | MTB |
| --- | --- | --- |
| Was getrennt ist | Zugesichert sind nur Cookies je Container. Speicher und Cache vermutlich auch. Verlauf, Passwörter, Zertifikate und Erweiterungen sind vermutlich gemeinsam. | Eigene Chromium-Partition je Anwender: Cookies, Speicher und Cache getrennt. Anmeldedaten liegen je Anwender. |
| Mehrere Konten pro Tenant | Ein Container je Konto | Ein Anwender je Konto |
| Microsoft-Anmeldung | Offene Fehler: Anmeldefenster hängt ([#2608](https://github.com/mozilla/multi-account-containers/issues/2608)), Fehler im Azure/Entra-Portal ([#2887](https://github.com/mozilla/multi-account-containers/issues/2887)) | Funktioniert |
| Seite öffnet im falschen Bereich | Offene Fehler bei automatischen Regeln wie „Always open in“ ([#1442](https://github.com/mozilla/multi-account-containers/issues/1442), [#2646](https://github.com/mozilla/multi-account-containers/issues/2646)) | Tabs gehören fest zu einem Anwender |
| Conditional Access mit konformem Gerät | Container-Tabs senden keine Gerätekennung ([#2670](https://github.com/mozilla/multi-account-containers/issues/2670)); ein normales Firefox-Fenster kann die Geräte-Anmeldung über die Richtlinien [MicrosoftEntraSSO](https://firefox-admin-docs.mozilla.org/reference/policies/microsoftentrasso/) und [WindowsSSO](https://firefox-admin-docs.mozilla.org/reference/policies/windowssso/) nutzen | Nicht möglich (siehe [Bekannte Grenzen](#bekannte-grenzen)) |
| Passkeys | Firefox kann sie unter macOS und Windows. Ob sie je Container getrennt sind, ist unklar. | Windows ja, Mac nein |
| Wegwerf-Bereich | Nur über die Erweiterung „Temporary Containers“, deren letzte Version von 2021 ist | Wegwerf-Tab eingebaut |
| Kundenliste weitergeben | Kein Export der Container-Liste ([#1282](https://github.com/mozilla/multi-account-containers/issues/1282)); Sync über das Firefox-Konto ist fehleranfällig | Export und Import der Kundenliste |
| Pflege | Aktiv gepflegt, rund 439 000 Nutzer | Eigene Pflege; Chromium-Updates kommen nur mit einer neuen Fassung des MTB |

**Wann Firefox die bessere Wahl ist:**

- **Tenants, die nur Passkeys zulassen, am Mac:** Der MTB lehnt Passkeys am Mac ab.
- **Tenants, die ein konformes Gerät verlangen:** Dafür ein normales Firefox-Profil ohne Container mit Geräte-Anmeldung. Beides kann der MTB nicht.

**Noch nicht geprüft:**

- Fehlerberichte und CVEs von Mozilla zur Isolation der Container.
- Ob getrennte Firefox-Profile eine Alternative sind.

Der Befund steht auch als F-12 in [planning/FINDINGS.md](planning/FINDINGS.md).

## Lizenz

[MIT](LICENSE)
