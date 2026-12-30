# Security profile: Mandant-Tenant-Browser (MTB)

Checked in with the project. Read by the `security-check` skill. No secrets here: credentials come from the project's configuration mechanism.

Der MTB ist eine Electron-Desktop-App ohne eigenen Server. Die Prüfung läuft deshalb vor allem als Codeprüfung und als Unit- und E2E-Tests gegen den lokalen Testserver (`tests/e2e/testserver.ts`). Netzwerkscans gegen fremde Hosts gibt es nicht.

## Modules

- base
- uploads

`uploads` deckt nur den Import der Kundenliste (`src/main/austausch.ts`) und die Downloads (`src/main/downloads.ts`, D-22) ab; der MTB nimmt sonst keine Dateien an. `web` und `api` entfallen, weil der MTB keine eigene HTTP-Oberfläche hat.

## Targets

Allowed scan targets, one per line. Anything not listed is refused. Production systems never belong here. How the local stack is started: `npm run build`, then `npm run e2e` (the test server listens on 127.0.0.1 on a random port).

- 127.0.0.1
- localhost

## Forbidden targets

Echte Anmelde- und Verwaltungsseiten, die der MTB im Alltag öffnet. Sie werden nie gescannt, auch wenn sie erreichbar sind.

- login.microsoftonline.com
- login.live.com
- login.microsoft.com
- portal.azure.com
- entra.microsoft.com
- admin.microsoft.com
- accounts.google.com

## Test accounts

Roles only, no names or passwords. Credentials come from: keine im Repository. Automatische Tests nutzen nur erfundene Kunden, Anwender und Zugangsdaten. Für lokale Schritte gibt Frank die Zugangsdaten des Test-Tenants von Hand in der App ein; sie liegen dann nur in der mit safeStorage verschlüsselten Zustandsdatei (D-11).

- Testkunde A und B, je zwei Anwender: Trennung zwischen Kunden und zwischen Anwendern (synthetisch, E2E)
- Anwender eines Test-Tenants: nur für lokale Schritte, z. B. die Anmelde-Probe; nie ein echter Kunden-Tenant

## Project checks

Trennung (harte Grenze aus AGENTS.md; jede Abschwächung braucht einen D-Eintrag):

- Jeder Anwender hat seine eigene Partition `persist:k-<kunde>-a-<anwender>`, Wegwerf-Tabs eine nicht dauerhafte (`src/main/partition.ts`). Keine zwei Anwender teilen eine Partition; die Namen werden streng geprüft.
- Cookies, localStorage, IndexedDB, Cache und Service Worker eines Anwenders sind in keinem anderen Kundenbereich, Tab oder Wegwerf-Tab sichtbar (`tests/e2e/trennung.spec.ts`, `wegwerf.spec.ts`, `sitzungscookies.spec.ts`).
- Pop-ups bleiben in der Partition des Tabs, der sie geöffnet hat (`src/main/popup.ts`, `tabs.ts`).
- Beim Löschen von Kunde oder Anwender verschwinden Partition, gesicherte Sitzungscookies und Zustand vollständig, auch wenn das Löschen nach einem Absturz beim nächsten Start nachgeholt wird (`src/main/loeschen.ts`, `tests/e2e/loeschen.spec.ts`).
- Downloads landen nur im Ordner des eigenen Kunden; Dateinamen mit Pfadteilen oder Steuerzeichen bestimmen nicht den Ablageort (`src/main/downloads.ts`, `downloadliste.ts`).

Zugangsdaten (D-11 bis D-16):

- Anmeldename und Passwort stehen nur in der verschlüsselten Zustandsdatei, nie im Export der Kundenliste, in Logs, Fehlermeldungen oder `planning/ERRORS.jsonl`.
- Eingesetzt wird nur auf Klick, nur in das fokussierte Feld des aktiven Tabs bzw. Pop-ups genau dieses Anwenders. Das Passwort geht nur in ein echtes Passwortfeld; in Rahmen ohne erkennbare Herkunft wird kein Passwort eingesetzt (`src/main/einsetzen.ts`, `anmeldedaten.ts`).
- Favoriten und Export enthalten keine Token-Parameter (D-8).

Electron-Härtung:

- Alle Fenster und Ansichten laufen mit `contextIsolation`, `sandbox` und ohne `nodeIntegration`. `nodeIntegrationInSubFrames: true` in `src/main/tabs.ts` wird geprüft: Begründung vorhanden, Preload in Unterrahmen gibt nur die nötigen Funktionen frei.
- Preloads (`src/preload/*.ts`) geben nur einzelne, benannte Funktionen frei, keine rohen `ipcRenderer`-Objekte.
- IPC nimmt nur Befehle vom Hauptframe der eigenen Oberfläche bzw. Blase an (`src/main/ipc.ts`); Tab-Seiten können keine Befehle an die Oberfläche schicken. Alle Eingaben aus IPC werden geprüft.
- Oberfläche und Blase können nicht navigieren und keine Fenster öffnen; Tabs öffnen neue Fenster nur über die eigene Regel.
- Rechte sind standardmäßig abgelehnt (D-4); externe Programme nur nach Rückfrage und nicht für gesperrte Schemata (`src/main/sitzung.ts`, `berechtigung.ts`). WebAuthn nur wie in D-19 bis D-21 entschieden.
- DevTools nur für die Seite im aktiven Tab, nie für die Oberfläche (D-7, `tests/e2e/devtools.spec.ts`).
- Fuses im Paket: Cookie-Verschlüsselung an; RunAsNode, NODE_OPTIONS und Inspect-Argumente aus; nur aus asar laden, mit Integritätsprüfung (`scripts/fuses.mjs`; lokaler Schritt „Fuses-Test“ in AGENTS.md).
- Die Content-Security-Policy der Oberfläche (`src/renderer/*.html`) erlaubt keine fremden Skripte und kein `unsafe-eval`.

Import der Kundenliste:

- Der Import prüft Format, Größen und Anzahlen (`src/main/austausch.ts`). Eine manipulierte Datei kann weder Partitionen anderer Anwender treffen noch Zugangsdaten setzen oder Code ausführen.

## Known exceptions

| ID | Reason | Until | Decided by |
| --- | --- | --- | --- |
| npm-audit-high-11b96d9a | tar im Paketbau (electron-builder), nicht in der App; Behebung erst mit tar 8, das electron-builder noch nicht unterstützt (Q-24) | 2027-03-11 | Projektleitung |
| npm-audit-moderate-4b7e9065 | elf mittlere Schwachstellen im Paketbau (electron-builder), nicht in der App; Fix nur per Rückschritt auf electron-builder 25 (Q-25) | 2027-03-11 | Projektleitung |
| npm-audit-high-ebf0e7fb | plist im Paketbau (electron-builder), nicht in der App; der betroffene Leser für Binärdateien ist in der verwendeten Fassung 3.1.0 nicht enthalten (Q-36) | 2027-03-11 | Projektleitung |

## Customer report

- Customer report: yes
- Recipient (role only, no name): Ansprechpartner IT-Sicherheit beim Kunden
- Language: de
