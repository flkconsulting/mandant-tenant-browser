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

## Lizenz

[MIT](LICENSE)
