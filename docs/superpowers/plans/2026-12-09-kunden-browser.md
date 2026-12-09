# Kunden-Browser, erste Fassung: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein Electron-Browser für Mac und Windows, in dem jeder Anwender eines Kunden eine eigene, abgeschottete Anmeldung hat. Kunden, Anwender, Tabs und Anmeldungen sind nach dem Neustart wieder da. Die Oberfläche ist Variante A mit einklappbarer Seitenleiste.

**Architecture:** Der Hauptprozess hält den Zustand (reine Funktionen in `model.ts`) und speichert ihn verschlüsselt mit `safeStorage` (asynchron). Jeder Tab ist eine `WebContentsView` mit der Partition seines Anwenders (`persist:…`). Ein Wegwerf-Tab bekommt eine Partition ohne `persist:` und damit nur Speicher im RAM. Die Oberfläche (Seitenleiste, Tab-Leiste, Adressleiste) ist eine eigene, abgeschottete Renderer-Seite. Sie spricht nur über eine schmale IPC-Schnittstelle mit dem Hauptprozess und meldet ihm den Seitenbereich, in den er die aktive Tab-Ansicht legt.

**Tech Stack:** Electron 45 (aktuell 45.6.2), TypeScript, Node 26, esbuild (Bündeln), Vitest (Einheitstests), Playwright `_electron` (E2E), electron-builder und @electron/fuses (Paketierung). Kein UI-Framework: Der Entwurf ist reines HTML/CSS/TS und wird so übernommen.

**Spec:** `docs/superpowers/specs/2026-12-09-kunden-browser-design.md` (freigegeben 09.12.2026). Approved draft: `docs/superpowers/specs/2026-12-09-kunden-browser-entwuerfe/hauptfenster.html#A`

**Vorprüfung (pre-check, 09.12.2026):** 1 nein, es gibt noch keinen Code · 2 ja, AGENTS.md und Konzept §4–§8 · 3 ja, Electron-Doku v45: `session.fromPartition`, `webPreferences.partition`, Fuse `cookieEncryption` (nur in eine Richtung; Mac nur signiert), `safeStorage` synchron entfällt in 46 · 4 entfällt, Weg in §4 abgewogen · 5 ja, Freigabe Frank 09.12.2026.

## Global Constraints

- Trennung: je Anwender `persist:`-Partition, je Wegwerf-Tab eine neue Partition ohne `persist:` (§6). Eine Änderung, die die Trennung schwächt, braucht einen D-Eintrag (AGENTS.md).
- Partitionsnamen nur aus unveränderlichen IDs, nie aus Anzeigenamen (§6).
- Keine Geheimnisse im Repo, in Logs oder Fehlermeldungen; das gilt auch für Cookies, Tokens, Tab-URLs mit Query und Inhalte der Zustandsdatei (AGENTS.md).
- Tests und Demos nur mit synthetischen Daten, lokalem Testserver (127.0.0.1) und Test-Tenants, nie mit Kundentenants (AGENTS.md, §12a).
- `safeStorage` nur asynchron: `isAsyncEncryptionAvailable`, `encryptStringAsync`, `decryptStringAsync` (§8).
- Fuse `EnableCookieEncryption` an; auf dem Mac jede Fassung mit demselben selbst erstellten Zertifikat signieren (§8, §11).
- Kein Google-Konto, kein Sync, keine Erweiterungen, Rechtschreibprüfung aus, keine Sperrliste (§10).
- Nicht als Standardbrowser registrieren (§6).
- User-Agent wie Chrome derselben Chromium-Version, ohne `Electron/…` und ohne App-Namen (§12a).
- Renderer der Oberfläche: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. Tab-Ansichten haben nur den WebAuthn-Ablehn-Preload aus Task 4 (F-1), sonst nichts; kein `contextBridge`-API für Webseiten.
- Texte aus Webseiten (Titel, URL) in der Oberfläche nur über `textContent`, nie über `innerHTML`.
- Oberflächentexte auf Deutsch, Wortlaut wie im Entwurf (Ruhen, Fortsetzen, Wegwerf-Tab, Anwender anlegen …).

## Review Focus

1. **Fremde Seitentitel mit HTML oder Skript** (`<img onerror=…>`): Die Oberfläche zeigt sie als Text an und führt nichts aus. Test in Task 6.
2. **Zustandsdatei nicht lesbar** (Schlüsselbund verloren, Datei beschädigt, Absturz beim Schreiben): Der Start klappt trotzdem mit leerem Zustand und einem Hinweis. Die alte Datei bleibt als `.defekt-<zeitstempel>` liegen und wird nie still überschrieben. Tests in Task 3.
3. **Anmelde-Pop-up per `window.open`** (MFA, OAuth): Das Pop-up läuft in der Partition des Ursprungs-Tabs, `opener` bleibt erhalten. Test in Task 4.
4. **Harter Abbruch mit offenem Wegwerf-Tab:** Auf der Platte bleibt nichts zurück. Test in Task 5.
5. **Gleiche oder seltsame Namen** (zwei Anwender „Admin“, Emoji, Schrägstrich): Partitionen bleiben getrennt, Umbenennen verändert keine Partition. Tests in Task 2.

---

### Task 0: Anmelde-Probe (lokal, mit Frank)

**Erledigt 09.12.2026: Ergebnis B, Sicherung wirkt (F-1).** Wegwerfbar, nicht Teil der App. Klärt das größte Risiko (§12a) und entscheidet, ob Task 9 gebaut wird.

**Files:**
- Create: `probe/anmeldung/main.js`, `probe/anmeldung/package.json` (Ordner wird nach der Probe gelöscht)
- Modify: `planning/FINDINGS.md` (Ergebnis als F-1)

- [x] **Step 1:** Minimale Electron-45-App: ein Fenster, zwei `WebContentsView` nebeneinander, Partitionen `persist:probe-a` und `persist:probe-b`, beide laden `https://portal.office.com`. `setWindowOpenHandler` gibt `{action:'allow'}` zurück. `app.userAgentFallback` ohne `Electron/…` und App-Namen. Fuse `EnableCookieEncryption` an, Mac-Fassung mit dem selbst erstellten Zertifikat signiert.
- [x] **Step 2 (Frank, lokal):** In Franks eigenem Tenant oder einem Entwickler-Tenant zwei Anwender anmelden, inklusive MFA-Pop-up, mit „Angemeldet bleiben“ = Ja.
  Expected: Beide sind gleichzeitig angemeldet, jede Ansicht zeigt ihren Anwender.
- [x] **Step 3 (Frank, lokal):** App beenden und neu starten.
  Ergebnis A: Beide sind noch angemeldet, Task 9 entfällt. Ergebnis B: Mindestens einer ist abgemeldet, Task 9 wird gebaut.
- [x] **Step 4:** Bei Ergebnis B die Sitzungs-Cookies vor dem Beenden mit `session.cookies.get({})` sichern und beim Start mit `cookies.set` zurückschreiben. Neustart wiederholen und notieren, ob das hilft.
- [x] **Step 5:** F-1 in `planning/FINDINGS.md`: Ergebnis A oder B, ob die Sicherung hilft, beobachtete Weiterleitungen und Pop-ups. Keine Anwendernamen, keine Tenant-Namen, keine Cookie-Werte.
- [x] **Step 6:** `probe/` löschen, F-1 committen.

---

### Task 1: Projektgerüst

**Files:**
- Create: `package.json`, `tsconfig.json`, `scripts/build.mjs`, `vitest.config.ts`, `playwright.config.ts`, `src/main/main.ts`, `src/preload/preload.ts`, `src/renderer/index.html`, `tests/e2e/start.spec.ts`
- Modify: `.gitignore` (`node_modules/`, `dist/`, `out/`, `test-results/`), `AGENTS.md` (Abschnitt Commands und Tabelle der lokalen Schritte)

**Interfaces:**
- Produces: `npm run build` → `dist/main.js` (CJS), `dist/preload.js` (CJS), `dist/renderer/` (IIFE + HTML + CSS); `npm test` (Vitest, `tests/unit`); `npm run e2e` (Playwright, `tests/e2e`); `npm start` (build + electron).
- E2E-Hilfe `tests/e2e/app.ts`: `starteApp(userDataDir: string): Promise<{app: ElectronApplication, fenster: Page}>` übergibt `--user-data-dir=<userDataDir>`. Jeder Test bekommt ein frisches Temp-Verzeichnis.

- [ ] **Step 1: Failing E2E** `start.spec.ts`: `starteApp` → `await fenster.title()` ist `"Kunden-Browser"`.
- [ ] **Step 2:** `npm run e2e` → FAIL (keine App).
- [ ] **Step 3:** Gerüst anlegen. `main.ts` öffnet ein `BrowserWindow` (1440×900, `title: 'Kunden-Browser'`) mit der Oberfläche und den Renderer-Vorgaben aus den Global Constraints. `build.mjs` bündelt mit esbuild drei Einstiege.
- [ ] **Step 4:** `npm run build && npm run e2e` → PASS. `npm test` läuft ohne Tests grün (`passWithNoTests`).
- [ ] **Step 5:** AGENTS.md: Befehle `npm ci`, `npm run build`, `npm test`, `npm run e2e`, `npm start` eintragen. In die Tabelle der lokalen Schritte: „Anmelde-Probe | local | siehe Plan Task 0“, „Mac-Paket signieren | local | `npm run paket:mac`“, „Windows-Paket | local | `npm run paket:win`“.
- [ ] **Step 6:** Commit `build(geruest): Electron-Projekt mit Build, Vitest und Playwright`

---

### Task 2: Datenmodell und Partitionen

**Files:**
- Create: `src/shared/model.ts` (Typen), `src/main/model.ts` (reine Funktionen), `src/main/partition.ts`, `tests/unit/model.test.ts`, `tests/unit/partition.test.ts`

**Interfaces:**
- Produces (Typen, `src/shared/model.ts`):
  ```ts
  type Id = string; // crypto.randomUUID()
  interface Anwender { id: Id; kundeId: Id; name: string; kuerzel: string; startAdressen: string[] }
  interface Kunde { id: Id; name: string; kuerzel: string; farbe: string; ruhend: boolean; downloadOrdner: string; anwender: Anwender[] }
  interface Tab { id: Id; anwenderId: Id; url: string; titel: string; zuletztAngesehen: number; geschlafen: boolean }
  interface AppZustand { version: 1; kunden: Kunde[]; tabs: Tab[]; aktiverKundeId: Id | null; aktiverTabId: Id | null;
    seitenleisteEingeklappt: boolean; ausstehendeLoeschungen: string[] /* Partitionsnamen */;
    einstellungen: { tabSchlafMinuten: number } /* Standard 30, Task 7 */ }
  ```
  `Kunde.kuerzel` (z. B. „CO“) braucht die eingeklappte Leiste. Es wird beim Anlegen vorgeschlagen und ist änderbar. Wegwerf-Tabs stehen nicht in `AppZustand`, sie leben nur im TabManager (Task 5).
- Produces (Funktionen, `src/main/model.ts`; jede gibt einen neuen Zustand zurück, der alte bleibt unverändert):
  `leererZustand(): AppZustand` · `kundeAnlegen(z, {name, farbe, downloadOrdner}): {z, kunde}` · `anwenderAnlegen(z, kundeId, {name, kuerzel, startAdressen}): {z, anwender}` · `tabHinzufuegen(z, anwenderId, url, titel): {z, tab}` (fügt hinter dem letzten Tab desselben Anwenders ein, wie im Entwurf) · `tabSchliessen(z, tabId): AppZustand` · `tabWaehlen(z, tabId): AppZustand` · `kundeWaehlen(z, kundeId)` · `ruhenUmschalten(z, kundeId)` · `seitenleisteUmschalten(z)` · `umbenennen(z, {art:'kunde'|'anwender', id, name, kuerzel?})` · `anwenderLoeschen(z, anwenderId)` · `kundeLoeschen(z, kundeId)` · `kuerzelVorschlag(name: string): string`
- Produces (`src/main/partition.ts`): `partitionFuer(kundeId: Id, anwenderId: Id): string` → `persist:k-<kundeId>-a-<anwenderId>` · `wegwerfPartition(): string` → `wegwerf-<randomUUID>` (ohne `persist:`). Beide werfen bei IDs außerhalb `[0-9a-f-]`.

- [ ] **Step 1: Failing Tests** mit diesen Zusicherungen:
  - `kuerzelVorschlag('Testbenutzer Meier') === 'TM'`, `kuerzelVorschlag('Admin') === 'AD'`, `kuerzelVorschlag('Contoso') === 'CO'`
  - Zwei Anwender „Admin“ im selben Kunden → `partitionFuer` liefert verschiedene Namen.
  - Anwendername `'a/b 😀'` → Partitionsname enthält nur `[a-z0-9:-]`.
  - `umbenennen` eines Anwenders → `partitionFuer` bleibt gleich.
  - `partitionFuer('x', '../a')` wirft.
  - `wegwerfPartition()` beginnt nicht mit `persist:` und liefert bei zwei Aufrufen verschiedene Werte.
  - `anwenderLoeschen` entfernt seine Tabs und hängt seine Partition an `ausstehendeLoeschungen` an. `kundeLoeschen` tut das für alle Anwender des Kunden.
  - `ruhenUmschalten` zweimal → `ruhend` wie vorher; Tabs bleiben in beiden Zuständen erhalten.
  - `tabSchliessen` des aktiven Tabs → aktiv wird ein Tab desselben Anwenders, sonst der linke Nachbar, sonst `null`.
- [ ] **Step 2:** `npx vitest run tests/unit` → FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** `npx vitest run tests/unit` → PASS.
- [ ] **Step 5:** Commit `feat(modell): Kunden, Anwender, Tabs und Partitionsnamen`

---

### Task 3: Verschlüsselte Speicherung

**Files:**
- Create: `src/main/store.ts`, `tests/unit/store.test.ts`

**Interfaces:**
- Consumes: `AppZustand`, `leererZustand` (Task 2)
- Produces:
  ```ts
  interface Verschluesselung { verfuegbar(): Promise<boolean>; verschluesseln(t: string): Promise<Buffer>; entschluesseln(b: Buffer): Promise<{text: string; neuVerschluesseln: boolean}> }
  function safeStorageVerschluesselung(): Verschluesselung // Adapter auf safeStorage.*Async
  class ZustandsSpeicher {
    constructor(datei: string, v: Verschluesselung)
    laden(): Promise<{zustand: AppZustand; hinweis: string | null}>
    speichern(z: AppZustand): Promise<void>      // atomar: <datei>.tmp schreiben, dann rename
    speichernVerzoegert(z: AppZustand): void     // 500 ms Entprellung
    leeren(): Promise<void>                       // vor dem Beenden ausstehende Speicherung abschließen
  }
  ```
  Datei: `<userData>/zustand.bin`, ganz verschlüsselt, weil Tab-URLs Tokens enthalten können.

- [ ] **Step 1: Failing Tests** mit einer Fake-`Verschluesselung` (z. B. base64 mit Präfix) in einem Temp-Ordner:
  - speichern → laden ergibt denselben Zustand, `hinweis === null`.
  - Datei fehlt → `leererZustand()`, `hinweis === null`.
  - Datei beschädigt oder `entschluesseln` wirft → `leererZustand()`, `hinweis` enthält „konnte nicht gelesen werden“, die Datei liegt danach als `zustand.bin.defekt-<zeitstempel>` daneben und `zustand.bin` ist weg.
  - `verfuegbar()` ist `false` → `speichern` wirft mit einer Meldung ohne Inhalt des Zustands.
  - `neuVerschluesseln: true` → nach `laden` ist die Datei neu geschrieben.
  - Eine liegengebliebene `zustand.bin.tmp` (Absturz beim Schreiben) wird beim `laden` ignoriert und gelöscht.
- [ ] **Step 2:** `npx vitest run tests/unit/store.test.ts` → FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(speicher): Zustand verschlüsselt und atomar speichern`

---

### Task 4: Tab-Ansichten mit Partition je Anwender

**Files:**
- Create: `src/main/tabs.ts`, `src/main/sitzung.ts`, `tests/e2e/trennung.spec.ts`, `tests/e2e/testserver.ts`
- Modify: `src/main/main.ts`

**Interfaces:**
- Consumes: `partitionFuer` (Task 2)
- Produces:
  ```ts
  // sitzung.ts: richtet jede Session einmal ein (User-Agent, Rechtschreibung aus, Downloads s. Task 10)
  function sitzungFuer(partition: string): Electron.Session
  // tabs.ts
  class TabManager {
    constructor(fenster: BaseWindow, ereignis: (e: TabEreignis) => void)
    oeffnen(tabId: string, partition: string, url: string): void
    zeigen(tabId: string | null): void            // nur die aktive Ansicht ist sichtbar
    seitenBereich(b: Electron.Rectangle): void    // vom Renderer gemeldet
    navigieren(tabId: string, eingabe: string): void
    zurueck(tabId: string): void; vor(tabId: string): void; neuLaden(tabId: string): void
    entladen(tabId: string): void                 // View zerstören, Metadaten bleiben (Ruhen/Schlaf)
    schliessen(tabId: string): void
    istGeladen(tabId: string): boolean
  }
  type TabEreignis = { art: 'titel' | 'url'; tabId: string; wert: string }
                   | { art: 'neuerTab'; ursprungTabId: string; url: string }
  ```
- Verhalten:
  - `navigieren`: Eingaben ohne Schema bekommen `https://`. Eingaben ohne Punkt oder mit Leerzeichen bleiben im Tab und werden nicht an eine Suchmaschine geschickt; es kommt ein Hinweis „Keine Adresse“ (Annahme Claude: keine Google-Suche, §10).
  - `setWindowOpenHandler`:
    - Aufruf mit Fenster-Features (Pop-up, z. B. MFA): `action:'allow'` als eigenes Fenster in **derselben** Partition.
    - Links mit `target=_blank` ohne Features: `action:'deny'` und Ereignis `neuerTab`; `main.ts` legt dafür einen Tab desselben Anwenders an.

- WebAuthn (F-1): `src/preload/tab-preload.ts` wird als `preload` jeder Tab-Ansicht und jedes Pop-ups gesetzt. Er ruft nur `contextBridge.executeInMainWorld` auf und ersetzt dort `navigator.credentials.get` und `create` durch eine sofortige Ablehnung mit `DOMException('…', 'NotAllowedError')`. `PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable` und `isConditionalMediationAvailable` liefern `false`.

- [ ] **Step 1: Failing E2E** `trennung.spec.ts` mit `testserver.ts`, einem lokalen HTTP-Server auf 127.0.0.1: `/setze?w=X` setzt das Cookie `t=X` mit `Max-Age`, `/zeige` gibt das Cookie aus. Für die Tests legt `main.ts` bei `KB_TESTSEED=1` zwei Kunden mit je zwei Anwendern an.
  - Tab Anwender 1 (Kunde 1) ruft `/setze?w=eins` → Tab Anwender 2 (Kunde 1) `/zeige` enthält nicht `eins`.
  - Ein Tab von Kunde 2 enthält nicht `eins`.
  - Ein zweiter Tab von Anwender 1 enthält `eins` (geteilte Anmeldung).
  - `window.open('/zeige','p','width=400,height=500')` aus Tab Anwender 1 → das neue Fenster zeigt `eins`, und `window.opener` ist im Pop-up nicht `null`.
  - App beenden und mit demselben `userDataDir` neu starten → Tab Anwender 1 `/zeige` enthält `eins`.
  - `navigator.userAgent` im Tab enthält nicht `Electron` und nicht `Kunden-Browser`.
  - `await navigator.credentials.get({publicKey:{challenge:new Uint8Array(32)}}).catch(e=>e.name)` im Tab und im Pop-up ergibt innerhalb einer Sekunde `NotAllowedError`.
- [ ] **Step 2:** `npm run e2e -- trennung` → FAIL.
- [ ] **Step 3:** Implementieren. `KB_TESTSEED` wird nur ausgewertet, wenn `app.isPackaged === false`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(tabs): Tab-Ansichten mit Partition je Anwender`

---

### Task 5: Wegwerf-Tab

**Files:**
- Modify: `src/main/tabs.ts`, `src/main/main.ts`
- Create: `tests/e2e/wegwerf.spec.ts`

**Interfaces:**
- Consumes: `wegwerfPartition` (Task 2), `TabManager.oeffnen/schliessen` (Task 4)
- Produces: Wegwerf-Tabs gibt es nur im Hauptprozess, als `Map<tabId, {kundeId, partition}>`. Sie kommen nie in den `AppZustand`, also auch nicht in die gespeicherte Datei. Ruhen schließt sie (§7).

- [ ] **Step 1: Failing E2E:**
  - Wegwerf-Tab setzt `/setze?w=weg` → ein Anwender-Tab desselben Kunden sieht `weg` nicht.
  - Ein zweiter Wegwerf-Tab sieht `weg` ebenfalls nicht.
  - Wegwerf-Tab offen, Prozess hart beenden (`app.process().kill('SIGKILL')`) → im `userDataDir` gibt es keine Datei und keinen Ordner, dessen Name `wegwerf-` enthält. Nach dem Neustart ist kein Wegwerf-Tab da.
  - Kunde ruhen → seine Wegwerf-Tabs sind geschlossen.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(wegwerf): Wegwerf-Tab mit Speicher nur im RAM`

---

### Task 6: Oberfläche Variante A mit einklappbarer Seitenleiste

**Files:**
- Create: `src/shared/api.ts`, `src/main/ipc.ts`, `src/renderer/ui.ts`, `src/renderer/styles.css`, `src/renderer/dialoge.ts`, `tests/e2e/oberflaeche.spec.ts`
- Modify: `src/preload/preload.ts`, `src/main/main.ts`

**Interfaces:**
- Consumes: alle Modellfunktionen (Task 2), `ZustandsSpeicher` (Task 3), `TabManager` (Task 4), Wegwerf (Task 5)
- Produces (`src/shared/api.ts`; der Preload stellt es als `window.kb` bereit):
  ```ts
  interface OberflaechenStand { kunden: Kunde[]; tabs: Tab[]; wegwerfTabs: {id: string; kundeId: string; titel: string; url: string}[];
    aktiverKundeId: string | null; aktiverTabId: string | null; seitenleisteEingeklappt: boolean; hinweis: string | null }
  type Befehl =
    | {art:'kundeAnlegen'; name: string; farbe: string} | {art:'anwenderAnlegen'; kundeId: string; name: string; kuerzel: string; startAdresse?: string}
    | {art:'kundeWaehlen'; kundeId: string} | {art:'tabOeffnen'; anwenderId: string | 'wegwerf'; kundeId: string}
    | {art:'tabWaehlen' | 'tabSchliessen' | 'zurueck' | 'vor' | 'neuLaden'; tabId: string} | {art:'navigieren'; tabId: string; eingabe: string}
    | {art:'ruhenUmschalten'; kundeId: string} | {art:'seitenleisteUmschalten'}
    | {art:'seitenBereich'; x: number; y: number; width: number; height: number}
    | {art:'anwenderLoeschen'; anwenderId: string} | {art:'kundeLoeschen'; kundeId: string}
    | {art:'exportieren'} | {art:'importieren'}
  interface KbApi { senden(b: Befehl): Promise<void>; beiStand(f: (s: OberflaechenStand) => void): void }
  ```
  Die IPC-Kanäle heißen `kb:befehl` und `kb:stand`. `ipc.ts` prüft jeden Befehl auf `art` und Feldtypen; unbekannte oder fehlerhafte Befehle werden verworfen und geloggt, ohne Inhalt.
- Aussehen: CSS und Aufbau aus `hauptfenster.html`, Abschnitt `/* ===== A … */` und Funktion `vA()`, samt Einklappen (`.A.folded`, `.side.slim`, `.ctile`). Die gemeinsamen Klassen werden mit übernommen, dabei heißt das Ruhe-Panel `restpanel`.
- Die Seitenfläche (`.page`) ist im Renderer leer. Ein `ResizeObserver` meldet ihre Lage als Befehl `seitenBereich`, und der Hauptprozess legt die aktive `WebContentsView` genau dorthin.
- Ein neuer Anwender bekommt sofort einen Tab mit seiner ersten Start-Adresse, ohne Start-Adresse mit `https://admin.microsoft.com` (wie im Entwurf), damit er sich gleich anmelden kann.
- Dialoge im Renderer: „Kunde anlegen“ (Name, Farbe, Kürzel mit Vorschlag) · „Anwender anlegen“ (wie im Entwurf) · „Löschen bestätigen“ mit dem Text „<Name> löschen? Anmeldung, Cookies und <n> Tabs gehen verloren. Das lässt sich nicht rückgängig machen. Der Download-Ordner bleibt erhalten.“ (§6).
- Tastenkürzel Seitenleiste: `CmdOrCtrl+Shift+S` (Annahme Claude, §9 überlässt es dem Umsetzer).

- [ ] **Step 1: Failing E2E** `oberflaeche.spec.ts` (mit `KB_TESTSEED=1`):
  - Klick auf `.fold` → `.A` hat die Klasse `folded`, die Seitenleiste ist 56 px breit und zeigt je Kunde eine `.ctile` mit seinem Kürzel. Ruhende Kunden haben `.ctile.rest` und stehen hinter `.mdiv`.
  - Eingeklappt: Klick auf die Kachel von Kunde 2 → der Adress-Chip `.chip.k` zeigt den Namen von Kunde 2.
  - Neustart → die Seitenleiste ist weiter eingeklappt (§9).
  - `CmdOrCtrl+Shift+S` klappt die Leiste aus.
  - Testserver-Seite mit `<title>&lt;img src=x onerror=window.__xss=1&gt;</title>` → der Tab zeigt den Titel als Text, und im Renderer ist `window.__xss` `undefined`.
  - Adressleiste zeigt Kunde und Anwender des aktiven Tabs (`.chip.k`, `.chip.u`).
  - Bei Hinweis aus `laden` (Task 3) ist ein Hinweistext sichtbar.
  - Löschen-Dialog: „Abbrechen“ → Anwender bleibt; „Löschen“ → Anwender weg.
  - Anwender anlegen mit Start-Adresse `http://127.0.0.1:<port>/zeige` → ein Tab dieses Anwenders mit dieser Adresse ist aktiv.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS.
- [ ] **Step 5:** Sichtprüfung: Bildschirmfoto bei 1440×900, aus- und eingeklappt, neben `hauptfenster.html#A` legen. Abweichungen beheben oder im Bericht nennen.
- [ ] **Step 6:** Commit `feat(oberflaeche): Variante A mit einklappbarer Seitenleiste`

---

### Task 7: Ruhen, Fortsetzen, Tab-Schlaf

**Files:**
- Create: `src/main/schlaf.ts`, `tests/unit/schlaf.test.ts`, `tests/e2e/ruhen.spec.ts`
- Modify: `src/main/main.ts`

**Interfaces:**
- Consumes: `ruhenUmschalten` (Task 2), `TabManager.entladen/oeffnen/istGeladen` (Task 4)
- Produces: `zuSchlafen(tabs: Tab[], aktiverTabId: string | null, jetzt: number, schwelleMs: number): string[]` (rein). Schwelle: Einstellung `tabSchlafMinuten`, Standard 30 (Annahme Claude, §12), aus `AppZustand.einstellungen` (Task 2). Prüfung jede Minute.

- [ ] **Step 1: Failing Tests:**
  - Unit: Tab 31 min nicht angesehen → in der Liste; der aktive Tab nie; ruhende Kunden nicht (die sind schon entladen).
  - E2E: Ruhen → `istGeladen` ist für alle Tabs des Kunden `false`, die Tab-Liste ist unverändert, Cookies bleiben. Fortsetzen → nur der aktive Tab lädt sofort, die übrigen beim Anwählen.
  - E2E: Neustart mit ruhendem Kunden → dessen Tabs sind nicht geladen.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(ruhen): Kunden ruhen lassen und Tab-Schlaf`

---

### Task 8: Löschen von Anwendern und Kunden

**Files:**
- Create: `src/main/loeschen.ts`, `tests/e2e/loeschen.spec.ts`
- Modify: `src/main/main.ts`

**Interfaces:**
- Consumes: `anwenderLoeschen`, `kundeLoeschen`, `ausstehendeLoeschungen` (Task 2)
- Produces: `sofortLeeren(partition: string): Promise<void>` (`clearStorageData()` und `clearCache()` der Session) · `ausstehendeEntfernen(userData: string, partitionen: string[]): Promise<string[]>` löscht beim Start, bevor eine Session erzeugt wird, die Ordner `Partitions/<name ohne persist:>` und gibt die erledigten Namen zurück.

- [ ] **Step 1: Failing E2E:**
  - Anwender 1 setzt Cookie, Anwender löschen → ein neuer Anwender mit gleichem Namen sieht das Cookie nicht.
  - Nach dem Neustart gibt es den Partitionsordner des gelöschten Anwenders nicht mehr, und `ausstehendeLoeschungen` ist leer.
  - Kunde löschen → alle Partitionsordner seiner Anwender sind nach dem Neustart weg, der Download-Ordner des Kunden besteht weiter.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(loeschen): Anwender und Kunden samt Partition löschen`

---

### Task 9: Sitzungs-Cookies sichern

Wird gebaut: F-1 ergab Ergebnis B, und die Sicherung hat in der Probe gewirkt. Wiederherstellen muss vor dem ersten `loadURL` einer Partition fertig sein.

**Files:**
- Create: `src/main/sitzungscookies.ts`, `tests/unit/sitzungscookies.test.ts`
- Modify: `src/main/main.ts`

**Interfaces:**
- Consumes: `Verschluesselung` (Task 3), `partitionFuer` (Task 2)
- Produces: `sichern(partitionen: string[], v: Verschluesselung, datei: string): Promise<void>` sichert alle Cookies ohne `expirationDate` und legt sie verschlüsselt in `<userData>/sitzungscookies.bin` ab · `wiederherstellen(v, datei): Promise<void>` schreibt sie mit `cookies.set` zurück. Läuft vor `app.quit` (`before-quit` mit `preventDefault`, bis gesichert) und beim Start vor dem ersten Laden.

- [ ] **Step 1: Failing Unit-Test** mit Fake-Cookies-API: Nur Cookies ohne Ablaufdatum werden gesichert; `wiederherstellen` setzt `url` aus `secure`, `domain` und `path` richtig zusammen; die Datei enthält keinen Cookie-Wert im Klartext.
- [ ] **Step 2–4:** FAIL → Implementieren → PASS.
- [ ] **Step 5 (Frank, lokal):** Task 0, Step 3 mit der App wiederholen; erwartet: beide Anwender bleiben angemeldet.
  Zusätzlich mit `https://vm-test.flk-cloud.org/`: ein Anwender meldet sich direkt an, ein zweiter per SSO über Entra ID; Neustart → beide bleiben angemeldet (Frank 09.12.2026).
- [ ] **Step 6:** Commit `feat(anmeldung): Sitzungs-Cookies je Anwender sichern`

---

### Task 10: Downloads je Kunde, Export und Import der Kundenliste

**Files:**
- Create: `src/main/downloads.ts`, `src/main/austausch.ts`, `tests/unit/austausch.test.ts`, `tests/e2e/downloads.spec.ts`
- Modify: `src/main/sitzung.ts`, `src/main/main.ts`

**Interfaces:**
- Produces:
  - `downloadZiel(kunde: Kunde, dateiname: string, vorhanden: (p: string) => boolean): string`: Standardordner `<Downloads>/Kunden-Browser/<Kundenname, für Dateinamen bereinigt>`; bei Namensgleichheit `name (2).ext`. Wird in `will-download` mit `setSavePath` gesetzt, der Ordner wird bei Bedarf angelegt.
  - `exportieren(z: AppZustand): string` → JSON `{format: 'kunden-browser-liste', version: 1, kunden: [{name, kuerzel, farbe, anwender: [{name, kuerzel, startAdressen}]}]}`, ohne IDs, Tabs, Anmeldungen oder Cookies (§8).
  - `importieren(z: AppZustand, json: string): {z: AppZustand; neu: number; uebersprungen: number}`: neue IDs; ein Kunde mit gleichem Namen wird übersprungen, nicht zusammengeführt (Annahme Claude). Falsches Format → Fehler „Keine Kundenliste des Kunden-Browsers“.
  - Datei-Dialoge (`dialog.showSaveDialog` / `showOpenDialog`) in `main.ts` für die Befehle `exportieren` und `importieren`.

- [ ] **Step 1: Failing Tests:**
  - Unit: Der Export enthält keinen der Schlüssel `id`, `tabs`, `url`, `cookies`; Export → Import in einen leeren Zustand ergibt dieselben Namen, Kürzel, Farben und Start-Adressen mit neuen IDs; zweimal importieren → beim zweiten Mal `neu === 0`; `importieren(z, '{}')` wirft mit der genannten Meldung.
  - Unit: `downloadZiel` mit Kundenname `'A/B: C'` → Ordnername ohne `/` und `:`; vorhandene `x.pdf` → `x (2).pdf`.
  - E2E: Testserver liefert `/datei.txt` mit `Content-Disposition: attachment` → die Datei landet im Ordner des Kunden (in einem Temp-Downloads-Ordner per `app.setPath('downloads')` im Testmodus).
- [ ] **Step 2–4:** FAIL → Implementieren → PASS.
- [ ] **Step 5:** Commit `feat(austausch): Downloads je Kunde, Export und Import der Kundenliste`

---

### Task 11: Google-freie Einstellungen und Netzmitschnitt

**Files:**
- Modify: `src/main/main.ts`, `src/main/sitzung.ts`
- Create: `scripts/netzmitschnitt.mjs`, `docs/google-frei.md`

**Interfaces:**
- `sitzung.ts`: `setSpellCheckerEnabled(false)` für jede Session; keine Wörterbuch-Downloads.
- `main.ts`: Electron-Schalter, die Chromium-Dienste mit Google-Bezug abschalten. Welche Schalter in Electron 45 wirken, prüft der Umsetzer in der Electron- und Chromium-Doku und hält es in `docs/google-frei.md` fest.
- `scripts/netzmitschnitt.mjs <netlog.json>`: liest ein Chromium-NetLog (`--log-net-log=<datei>`) und gibt die angefragten Hosts aus, getrennt nach „Google-Domains“ (`google`, `gstatic`, `googleapis`, `gvt1`, `doubleclick`, `googleusercontent`) und Rest.

- [ ] **Step 1: Failing Test** `tests/unit/netzmitschnitt.test.ts` mit einem kleinen synthetischen NetLog: Die Hosts werden richtig getrennt, doppelte zusammengefasst.
- [ ] **Step 2–4:** FAIL → Implementieren → PASS.
- [ ] **Step 5 (lokal):** App mit `--log-net-log` starten; einmal nur den Start, einmal mit einer Anmeldung an einem Test-Tenant. Skript ausführen.
- [ ] **Step 6:** `docs/google-frei.md`: abgeschaltete Dienste und Schalter; Ergebnis des Mitschnitts mit Datum; Google-Verbindungen, die der Browser **selbst** aufbaut, mit Grund. Verbindungen der Kundenseiten stehen getrennt davon und gelten nicht als Fehler (§10). Keine Tenant-Namen, keine URLs mit Query.
- [ ] **Step 7:** Commit `feat(google): Google-Dienste abschalten und Mitschnitt dokumentieren`

---

### Task 12: Paketierung, Fuses, Signatur

**Files:**
- Create: `electron-builder.yml`, `scripts/fuses.mjs`, `docs/installation.md`
- Modify: `package.json` (Skripte `paket:mac`, `paket:win`), `AGENTS.md`

**Interfaces:**
- `scripts/fuses.mjs` als `afterPack`: `@electron/fuses` mit `EnableCookieEncryption: true`, `RunAsNode: false`, `EnableNodeOptionsEnvironmentVariable: false`, `EnableNodeCliInspectArguments: false`, `OnlyLoadAppFromAsar: true`, `EnableEmbeddedAsarIntegrityValidation: true`.
- Mac: `mac.identity` ist der Name des selbst erstellten Zertifikats aus Franks Schlüsselbund. Er kommt aus der Umgebungsvariable `KB_MAC_IDENTITY` und steht nicht im Repo. Ziel `zip` (keine Notarisierung, kein Apple-Konto).
- Windows: Ziel `nsis`, unsigniert.
- Kein `protocols`- oder Standardbrowser-Eintrag (§6). Kein Auto-Update (§2).

- [ ] **Step 1: Failing Test** `tests/unit/fuses.test.ts`: Nach `npm run paket:mac -- --dir` meldet `npx @electron/fuses read --app <pfad>` `EnableCookieEncryption is Enabled` und `RunAsNode is Disabled`. Lokaler Schritt, in Vitest mit `skipIf(!process.env.KB_PAKET_TEST)`.
- [ ] **Step 2–4:** FAIL → Implementieren → PASS.
- [ ] **Step 5:** `docs/installation.md`: Zertifikat einmal erstellen (Schlüsselbundverwaltung → Zertifikatsassistent → Code-Signatur), `KB_MAC_IDENTITY` setzen, bauen, Gatekeeper beim ersten Start bestätigen; unter Windows SmartScreen bestätigen. Hinweis aus §11: Ein neues Zertifikat macht gespeicherte Anmeldungen unlesbar.
- [ ] **Step 6 (Frank, lokal):** Mac-Paket bauen, installieren, Anwender anmelden, Neustart → angemeldet. Danach eine zweite Fassung mit demselben Zertifikat → weiter angemeldet, keine Schlüsselbund-Abfrage. Windows-Paket auf dem Windows-Rechner bauen und genauso prüfen.
- [ ] **Step 7:** Commit `build(paket): Paketierung mit Fuses und Mac-Signatur`

---

## Abdeckung des Konzepts

| Konzept | Task |
| --- | --- |
| §2 Ziele, Anti-Ziele | 4, 5, 7, 8 |
| §3 Export/Import, kein Geräte-SSO | 10; Geräte-SSO: keine Microsoft-Erweiterung, kein Plattform-SSO eingebaut (4) |
| §5 Datenmodell | 2 (ergänzt: `Kunde.kuerzel`, `einstellungen`) |
| §6 Trennung, Pop-ups, Löschen, kein Standardbrowser | 2, 4, 5, 8, 12 |
| §7 Starten, Ruhen, Tab-Schlaf, Sitzungs-Cookies | 3, 4, 7, 9 |
| §8 Verschlüsselung, Signatur | 3, 12 |
| §9 Oberfläche A, einklappbar | 6 |
| §10 Google-frei | 4 (User-Agent, keine Suche), 11 |
| §12a Anmelde-Probe zuerst | 0 |
