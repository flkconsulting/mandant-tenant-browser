# MTB: Ändern von Anwender und Kunde, Favoriten je Anwender: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anwender (Name, Kürzel, Start-Adresse) und Kunden (Name, Kürzel, Farbe, Download-Ordner) lassen sich nachträglich ändern, über denselben Dialog wie beim Anlegen (D-5, F-2). Jeder Anwender hat eigene Favoriten, als Leiste unter der Adresszeile, im Export der Kundenliste enthalten (D-6).

**Architecture:** Wie in `docs/superpowers/plans/2026-12-09-kunden-browser.md`: Der Hauptprozess hält den Zustand in reinen Funktionen (`src/main/model.ts`), die Oberfläche spricht nur über `Befehl`en (`src/shared/api.ts`, geprüft in `src/main/ipc.ts`). Neue Befehle: `anwenderAendern`, `kundeAendern`, `downloadOrdnerWaehlen`, `favoritUmschalten`. Die Dialoge `dlg-kunde` und `dlg-anwender` bekommen einen Änderungsmodus. Die Favoriten-Leiste ist Teil der Oberfläche; die Höhe der Seitenfläche ergibt sich über das bestehende `seitenBereich` (`ResizeObserver`), im Hauptprozess ändert sich dafür nichts.

**Entscheidungen (nicht neu diskutieren):** D-5 und D-6 in `planning/DECISIONS.md` (Frank, 09.12.2026: „Q-4: A“, „Q-5: A“).

**Vorprüfung (pre-check, 09.12.2026):** 1 teilweise: `umbenennen` (Name, Kürzel) und `downloadOrdnerSetzen` (nur Testhook in `main.ts`) existieren, `adresseAus`, `befehlPruefen`, die Dialoge und der Adressen-Prüfer in `austausch.ts` werden wiederverwendet · 2 ja, AGENTS.md (Isolation, `textContent`), Partition hängt nur an IDs (Task 2 des ersten Plans) · 3 ja, `dialog.showOpenDialog` wird in `main.ts` schon für den Import benutzt · 4 entfällt · 5 ja, D-5 und D-6.

## Global Constraints

- Ändern berührt nie die Partition: `partitionFuer` nimmt nur IDs. Der Test dazu ist Pflicht (Task 1). Weicht etwas davon ab, braucht es einen D-Eintrag (AGENTS.md).
- Favoriten gehören dem Anwender (`Anwender.favoriten`), nicht dem Kunden und nicht dem Tab. Wegwerf-Tabs haben keine Favoriten und zeigen keine Leiste.
- Favoriten-URLs: nur `http:`/`https:` ohne Benutzername und Passwort, höchstens 2048 Zeichen; Titel höchstens 200 Zeichen; höchstens 50 je Anwender. Dieselbe Prüffunktion gilt beim Umschalten, beim Laden und beim Import.
- Titel und URL aus Webseiten in der Oberfläche nur über `textContent`/`title`-Attribut, nie über `innerHTML`.
- Der Hauptprozess nimmt Titel und URL eines Favoriten aus dem Tab im eigenen Zustand, nicht aus dem Befehl des Renderers. Der Befehl trägt nur `tabId`.
- Befehle werden in `ipc.ts` wie beim Anlegen geprüft (Länge, Typ, Farbe `#rrggbb`); Fehler loggen nur die Fehlerklasse.
- Download-Ordner wählt nur der Hauptprozess über den nativen Dialog; der Renderer kann keinen Pfad vorgeben. Abbruch = keine Änderung, „Standard“ setzt `''`.
- Tests und Demos nur mit synthetischen Daten, lokalem Testserver und `KB_TESTSEED=1`. Keine echten URLs von Kunden in Tests oder Export-Beispielen.
- Oberflächentexte auf Deutsch.

## Review Focus

1. **Ändern verschiebt keine Anmeldung:** Name und Kürzel ändern, Farbe wechseln, Neustart: Cookie des Anwenders ist noch da. Test in Task 1 (Unit) und Task 2 (E2E).
2. **Fremde Tab-Titel als Favorit** (`<img onerror=…>`): erscheinen als Text. Test in Task 4.
3. **Alte Zustandsdatei ohne `favoriten`** lädt, ohne den Zustand zu verwerfen. Test in Task 3.
4. **Favoriten im Import** von fremder Hand (`javascript:`, `file:`, Zugangsdaten in der URL, mehr als 50): werden verworfen oder gekappt. Test in Task 3.
5. **Zwei Anwender, gleiche Seite:** Stern und Leiste folgen dem Anwender des aktiven Tabs, nicht dem Kunden. Test in Task 4.

---

### Task 1: Modell: Anwender und Kunde ändern (D-5)

**Files:**
- Modify: `src/main/model.ts`, `tests/unit/model.test.ts`

**Interfaces:**
- Produces:
  ```ts
  anwenderAendern(z, anwenderId, p: {name: string; kuerzel: string; startAdressen: string[]}): AppZustand
  kundeAendern(z, kundeId, p: {name: string; kuerzel: string; farbe: string; downloadOrdner: string}): AppZustand
  ```
  Beide geben bei unbekannter ID den unveränderten Zustand zurück. Alle anderen Felder (Tabs, `favoriten`, `ruhend`, IDs) bleiben. `umbenennen` bleibt für bestehende Aufrufer unverändert.

- [ ] **Step 1: Failing Tests** in `tests/unit/model.test.ts`:
  - `anwenderAendern` setzt Name, Kürzel und `startAdressen`; die Liste ist eine Kopie (spätere Änderung am Eingabe-Array wirkt nicht).
  - `kundeAendern` setzt Name, Kürzel, Farbe und `downloadOrdner`; `ruhend` und die Anwender des Kunden bleiben.
  - Nach beiden Änderungen liefert `partitionFuer(kundeId, anwenderId)` denselben Namen wie vorher, und `tabs` und `ausstehendeLoeschungen` sind unverändert.
  - Unbekannte ID → derselbe Zustand (Referenzgleichheit).
  - Der alte Zustand bleibt unverändert (wie bei allen Modellfunktionen).
- [ ] **Step 2:** `npx vitest run tests/unit/model.test.ts` → FAIL.
- [ ] **Step 3:** Implementieren, im Stil von `umbenennen` (`map` über `kunden`).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(modell): Anwender und Kunde nachträglich ändern (D-5)`

---

### Task 2: IPC und Oberfläche: Ändern-Dialoge, Download-Ordner wählen (D-5)

**Files:**
- Modify: `src/shared/api.ts`, `src/main/ipc.ts`, `src/main/main.ts`, `src/renderer/index.html`, `src/renderer/dialoge.ts`, `src/renderer/ui.ts`, `src/renderer/styles.css`, `tests/unit/ipc.test.ts`, `tests/e2e/oberflaeche.spec.ts`

**Interfaces:**
- Consumes: `anwenderAendern`, `kundeAendern` (Task 1), `adresseAus` (`tabs.ts`)
- Produces (`api.ts`, zu `Befehl` hinzufügen):
  ```ts
  | {art:'anwenderAendern'; anwenderId: string; name: string; kuerzel: string; startAdresse: string}
  | {art:'kundeAendern'; kundeId: string; name: string; kuerzel: string; farbe: string; downloadOrdner?: ''}
  | {art:'downloadOrdnerWaehlen'; kundeId: string}
  ```
  `downloadOrdner: ''` im Befehl bedeutet „Standard“; ein Pfad kommt nie vom Renderer. Ohne das Feld bleibt der Ordner, wie er ist.
- Verhalten im Hauptprozess (`befehlAusfuehren`):
  - `anwenderAendern`: `startAdresse` leer → `startAdressen: []`; sonst `adresseAus(...)`, bei `null` Hinweis „Keine Adresse“ (`hinweisZeigen`) und keine Änderung. Offene Tabs bleiben, wie sie sind. Danach `aenderung()`.
  - `kundeAendern`: Name, Kürzel, Farbe; `downloadOrdner` nur bei `''` auf `''` setzen. Danach `aenderung()`.
  - `downloadOrdnerWaehlen`: `dialog.showOpenDialog(ui, {properties: ['openDirectory','createDirectory']})`; Abbruch oder kein Ergebnis → nichts; sonst `downloadOrdner` des Kunden auf den gewählten Pfad. Läuft asynchron wie `importDialog`, Fehler mit Klasse loggen.
- Oberfläche:
  - Einstieg: ein Stift-Knopf (`mini`, „Ändern“) in `kundenZeile` und in jeder Anwenderzeile, direkt vor dem „×“, `aria-label` `<Name> ändern`.
  - `dlg-kunde` im Änderungsmodus: Titel „Kunde ändern“, Knopf „Speichern“, Felder vorbelegt (Name, Kürzel, Farbe). Das Kürzel wird nicht mehr vom Namen überschrieben (`kuerzelKoppeln` entfällt im Änderungsmodus). Zusätzlich eine Zeile „Download-Ordner“ mit dem aktuellen Ordner (leer = „Standard“), Knopf „Wählen …“ (sendet `downloadOrdnerWaehlen`) und Knopf „Standard“ (sendet `kundeAendern` mit `downloadOrdner: ''` beim Speichern). Die Zeile ist beim Anlegen ausgeblendet.
  - `dlg-anwender` im Änderungsmodus: Titel „Anwender ändern“, Knopf „Speichern“, Felder vorbelegt; Start-Adresse zeigt die erste Adresse (`startAdressen[0]`, sonst leer).
  - Dialogfunktionen: `kundeDialog(ueber, farbe, vorbelegung?)` und `anwenderDialog(ueber, kunde, vorbelegung?)`; ohne Vorbelegung verhalten sie sich wie bisher.

- [ ] **Step 1: Failing Tests.**
  - Unit `tests/unit/ipc.test.ts`: `befehlPruefen` nimmt gültige `anwenderAendern`/`kundeAendern`/`downloadOrdnerWaehlen` an und verwirft: leeren Namen, Name über 100 Zeichen, Kürzel über 3, Farbe ohne `#rrggbb`, fehlende ID, `downloadOrdner` mit anderem Wert als `''`, zusätzliche Pfadfelder werden nicht durchgereicht.
  - E2E `oberflaeche.spec.ts` (mit `KB_TESTSEED=1`, Aufbau wie der Löschen-Test):
    - Stift am Anwender → Dialog zeigt „Anwender ändern“ mit vorbelegtem Namen; Name auf „Neuer Name“, Kürzel „NN“, Start-Adresse `http://127.0.0.1:<port>/zeige` → „Speichern“ → Zeile zeigt „Neuer Name“, Kürzel `NN`; die Zahl der Tabs bleibt.
    - Tab des Anwenders ruft `/setze?w=eins`, dann Anwender ändern, danach neuer Tab desselben Anwenders auf `/zeige` → enthält `eins` (Partition blieb). App beenden, neu starten: Name ist noch geändert.
    - Ungültige Start-Adresse („zwei Wörter“) → Hinweis „Keine Adresse“, Name bleibt alt.
    - Stift am Kunden → „Kunde ändern“; Name und Farbe ändern → Zeile, `.chip.k` und CSS-Variable `--c` übernehmen sie.
    - Download-Ordner: über `app.evaluate` den `dialog.showOpenDialog` auf einen Temp-Ordner stubben → „Wählen …“ → Dialog zeigt den Ordner; nach „Speichern“ steht `downloadOrdner` im Zustand (über den bestehenden Testhook lesen). Stub liefert `canceled: true` → Ordner bleibt. „Standard“ → `''`.
    - „Abbrechen“ im Änderungsdialog ändert nichts; danach ein neuer Dialog „Anwender anlegen“ ist wieder leer und mit Titel „Anwender für … anlegen“ (der Änderungsmodus bleibt nicht hängen).
- [ ] **Step 2:** `npx vitest run tests/unit/ipc.test.ts` und `npm run build && npm run e2e -- oberflaeche` → FAIL.
- [ ] **Step 3:** Implementieren: `api.ts`, `ipc.ts` (gleiche Hilfsfunktionen `istText`, `istFarbe`, `id`), `main.ts`, Dialoge, Stift-Knöpfe. Den Download-Ordner-Dialog-Stub über ein kleines, nur bei `!app.isPackaged` erreichbares Testhaken-Feld in `__kbTest` lösen, falls `app.evaluate` den Dialog nicht ersetzen kann.
- [ ] **Step 4:** Beide Läufe → PASS. Bestehende E2E (`loeschen`, `oberflaeche`) laufen weiter grün.
- [ ] **Step 5:** Commit `feat(ui): Anwender und Kunde ändern, Download-Ordner wählen (D-5)`

---

### Task 3: Modell, Speicher, Export und Import: Favoriten (D-6)

**Files:**
- Modify: `src/shared/model.ts`, `src/main/model.ts`, `src/main/store.ts`, `src/main/austausch.ts`, `tests/unit/model.test.ts`, `tests/unit/store.test.ts`, `tests/unit/austausch.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // shared/model.ts
  interface Favorit { titel: string; url: string }
  interface Anwender { …; favoriten: Favorit[] }
  // main/model.ts
  const MAX_FAVORITEN = 50
  favoritAdresse(url: string): string | null   // http/https, ohne Zugangsdaten, ≤ 2048 Zeichen; liefert u.href
  favoritUmschalten(z, anwenderId, {titel, url}): AppZustand
  ```
  `favoritUmschalten`: Ist die normalisierte URL schon Favorit, wird sie entfernt. Sonst angehängt, wenn sie gültig ist und weniger als 50 Favoriten da sind; sonst Zustand unverändert. Titel wird auf 200 Zeichen gekürzt; leerer Titel → Host der URL. `anwenderAnlegen` setzt `favoriten: []`. `favoritAdresse` wird von `austausch.ts` statt der dortigen `adresse()` benutzt (eine Prüfung, kein Duplikat); die Grenzen `MAX_URL` und `MAX_NAME` bleiben wie dort.
- Speicher (`store.ts`): `laden` normalisiert nach `istZustand`: fehlt `favoriten` an einem Anwender (oder ist es kein Array), wird `[]` gesetzt; Einträge ohne gültige URL werden verworfen, mehr als 50 gekappt. Das ist reine Normalisierung, `istZustand` verwirft deshalb nicht.
- Export: je Anwender `favoriten: [{titel, url}]`. Import: je Anwender höchstens 50 Einträge, jeder mit `favoritAdresse` geprüft, Titel gekürzt, Doppelte (gleiche URL) einmal. Das Format bleibt `version: 1`, weil ein fehlendes Feld beim Import `[]` heißt.

- [ ] **Step 1: Failing Tests.**
  - `model.test.ts`: `favoritUmschalten` fügt hinzu; gleiche URL (auch mit Fragment- oder Groß-/Kleinschreibung im Host, soweit `URL` normalisiert) noch einmal → entfernt. Nur dieser Anwender ändert sich, andere Anwender desselben Kunden nicht. 50 voll → 51. wird abgelehnt (Zustand gleich). `javascript:alert(1)`, `file:///x`, `https://u:p@host/` und `ftp://…` werden abgelehnt. Titel 300 Zeichen → 200. `anwenderAnlegen` liefert `favoriten: []`. `anwenderLoeschen` entfernt die Favoriten mit dem Anwender (sie hängen an ihm).
  - `store.test.ts`: Zustandsdatei im alten Format (Anwender ohne `favoriten`) → `laden` liefert den Zustand mit `favoriten: []`, `hinweis === null`, die Datei bleibt liegen (kein `.defekt-…`). Anwender mit `favoriten: 'x'` oder Einträgen ohne `url` → bereinigt. speichern → laden ergibt dieselben Favoriten.
  - `austausch.test.ts`: Export enthält die Favoriten; Export → Import in leeren Zustand ergibt dieselben Favoriten für den neuen Anwender. Import mit `javascript:`, `file:`, Zugangsdaten, 60 Einträgen und Dubletten → nur gültige, höchstens 50, ohne Dubletten. Import einer Liste ohne `favoriten` funktioniert wie bisher. Keine echten Kunden-URLs im Test.
- [ ] **Step 2:** `npx vitest run tests/unit` → FAIL.
- [ ] **Step 3:** Implementieren. Alle Stellen, die einen `Anwender` bauen (`anwenderAnlegen`, Saat in `main.ts` über `anwenderAnlegen`), müssen `favoriten` mitbringen; `npm run build` und `tsc` zeigen verbliebene Stellen.
- [ ] **Step 4:** `npx vitest run tests/unit` → PASS.
- [ ] **Step 5:** Commit `feat(favoriten): Favoriten je Anwender, Speicher und Export (D-6)`

---

### Task 4: Oberfläche: Stern und Favoriten-Leiste (D-6)

**Files:**
- Modify: `src/shared/api.ts`, `src/main/ipc.ts`, `src/main/main.ts`, `src/renderer/ui.ts`, `src/renderer/styles.css`, `tests/unit/ipc.test.ts`, `tests/e2e/oberflaeche.spec.ts` (alternativ neu `tests/e2e/favoriten.spec.ts`, wenn die Datei zu lang wird)

**Interfaces:**
- Consumes: `favoritUmschalten` (Task 3), `seitenBereich`/`ResizeObserver` (erster Plan, Task 6)
- Produces (`api.ts`): `| {art:'favoritUmschalten'; tabId: string}`. Der Hauptprozess liest Titel und URL des Tabs aus `zustand.tabs`, findet dessen Anwender und ruft `favoritUmschalten`. Unbekannter Tab, Wegwerf-Tab, `about:blank` → nichts. Keine Beschränkung der URL im Renderer: die Prüfung steckt im Modell.
- Oberfläche:
  - Stern `★`/`☆` (`knopf('star', …)`) in der Adresszeile (`omni`, rechts neben dem URL-Feld), `aria-label` „Favorit setzen“ bzw. „Favorit entfernen“, gefüllt, wenn die URL des aktiven Tabs schon Favorit seines Anwenders ist. Nicht im Wegwerf-Tab, nicht bei ruhendem Kunden, nicht ohne Tab.
  - Leiste `div.favleiste` zwischen `toolbar` und `hinweis`/`page`: ein Knopf je Favorit des Anwenders des aktiven Tabs, Beschriftung Titel (Fallback Host), `title`-Attribut URL, nur `textContent`. Klick sendet `navigieren` mit `tabId` des aktiven Tabs und der Favoriten-URL. Rechtsklick/Entfernen: ein kleines „×“ je Favorit (`mini`, Beschriftung `<Titel> entfernen`) sendet `favoritUmschalten` mit dem aktiven Tab nur dann, wenn dessen URL die des Favoriten ist; sonst eigener Befehl nicht nötig: der Entfernen-Knopf sendet `{art:'favoritEntfernen', anwenderId, url}`.
  - Die Leiste fehlt (Element wird nicht gerendert), wenn der Anwender keine Favoriten hat oder der aktive Tab ein Wegwerf-Tab ist. Beim Erscheinen und Verschwinden ändert sich die Höhe von `.page`; der bestehende `ResizeObserver` meldet den neuen Bereich, die aktive `WebContentsView` folgt.
  - Style: eine Zeile, `overflow-x:auto`, Höhe ca. 30 px, Farbe des Kunden als Akzent (`--c`), Lesbarkeit wie `.toolbar`.
- Zusatz in `api.ts`/`ipc.ts`: `| {art:'favoritEntfernen'; anwenderId: string; url: string}` (Text bis 2048, ID bis 100). Der Hauptprozess entfernt nur, wenn die URL in den Favoriten des Anwenders steht (über `favoritUmschalten` mit gleicher URL; vorher geprüft, damit „Entfernen“ nie versehentlich hinzufügt).

- [ ] **Step 1: Failing Tests.**
  - Unit `ipc.test.ts`: `favoritUmschalten` mit `tabId` gültig; ohne `tabId`, mit Zahl oder über 100 Zeichen verworfen; `favoritEntfernen` mit `anwenderId`/`url` gültig, URL über 2048 verworfen; zusätzliche Felder (`titel`, `url` am Umschalten) werden nicht durchgereicht.
  - E2E (`KB_TESTSEED=1`, Testserver, Seite mit eigenem `<title>`):
    - Ohne Favoriten gibt es kein `.favleiste`.
    - Tab von Anwender 1 auf `<basis>/zeige`, Stern klicken → `.favleiste` erscheint mit einem Eintrag, dessen Text der Seitentitel ist; Stern ist gefüllt; die Höhe von `.page` ist um die der Leiste kleiner geworden, und die aktive Tab-Ansicht beginnt unterhalb der Leiste (Lage über `app.evaluate` aus dem Tab-Manager-Hook, `y` ≥ Unterkante der Leiste).
    - Stern noch einmal → Eintrag weg, Leiste weg.
    - Favorit anlegen, auf einer anderen Seite des Testservers Klick auf den Eintrag → der aktive Tab navigiert dorthin; die Anzahl der Tabs bleibt gleich.
    - Neustart (gleiches `userDataDir`) → Favorit ist wieder da.
    - Anwender 2 desselben Kunden (eigener Tab gewählt) sieht die Leiste nicht; Anwender 1 wieder gewählt → sieht sie.
    - Wegwerf-Tab: kein Stern, keine Leiste.
    - Titel `<img src=x onerror=window.__xss=1>` (Testserver-Seite) als Favorit → Eintrag zeigt den Titel als Text, `window.__xss` im Renderer ist `undefined`.
    - „× entfernen“ am Eintrag entfernt genau diesen Favoriten.
    - 50 Favoriten über den Testhook angelegt, der 51. per Stern → Hinweis „Höchstens 50 Favoriten“ (über `hinweisZeigen`), Zahl bleibt 50.
- [ ] **Step 2:** `npx vitest run tests/unit/ipc.test.ts` und `npm run build && npm run e2e -- oberflaeche` → FAIL.
- [ ] **Step 3:** Implementieren. Für den Hinweis bei 50: `favoritUmschalten` im Modell gibt bei Ablehnung den Zustand zurück; `main.ts` erkennt „voll“ (Länge vor und nach gleich, URL nicht enthalten) und ruft `hinweisZeigen('Höchstens 50 Favoriten')`; bei ungültiger URL `hinweisZeigen('Diese Seite lässt sich nicht als Favorit speichern')`.
- [ ] **Step 4:** Beide Läufe → PASS, dazu `npm run e2e` insgesamt (Seitenbereich-Änderung darf `trennung`, `ruhen`, `wegwerf`, `downloads` nicht stören).
- [ ] **Step 5:** Commit `feat(favoriten): Stern und Favoriten-Leiste je Anwender (D-6)`

---

### Task 5: Dokumentation, TODO und Schlussprüfung

**Files:**
- Modify: `planning/TODO.md`, `planning/QUESTIONS.md` (Q-4, Q-5 als erledigt), `docs/` (nur wenn dort Anlegen, Export oder Bedienung beschrieben ist; `docs/installation.md` und `docs/google-frei.md` bleiben unberührt), `planning/ERRORS.jsonl` nur bei einem neuen Fehler (Skill `error-index`, ohne Namen oder Secrets)

- [ ] **Step 1:** Prüfen, wo Anlegen/Export/Import dokumentiert sind (`grep -rn "Kundenliste\|Anwender anlegen" docs README* 2>/dev/null`); dort Ändern, Download-Ordner wählen, Favoriten und das erweiterte Exportformat (Feld `favoriten`, Grenzen 50/2048) ergänzen. Veraltetes streichen.
- [ ] **Step 2:** `planning/TODO.md`: Zeile „D-5 …, D-6 …: Plan schreiben und umsetzen“ abhaken mit Verweis auf diesen Plan; Q-4 und Q-5 in `QUESTIONS.md` auf erledigt.
- [ ] **Step 3:** Vollständige Prüfung aus AGENTS.md: `npm ci` (nur bei Änderung der Lockdatei), `npm run build`, `npm test`, `npm run e2e`. Alles muss grün sein; sonst Ursache beheben, nie überspringen.
- [ ] **Step 4:** Diff prüfen: keine Secrets, keine echten Kunden-URLs, keine unbeabsichtigte Neuformatierung; Isolation unverändert (`git diff -- src/main/partition.ts src/main/sitzung.ts` leer).
- [ ] **Step 5:** Commit `docs(planung): Ändern und Favoriten umgesetzt (D-5, D-6)`

---

## Lokale Schritte

Keine. Alle Tests laufen auf dem Server (`Where = server`).

## Offene Punkte für die Umsetzung

- Favoriten-Reihenfolge ist die des Anlegens; Umsortieren, Ordner und Import aus dem Browser sind nicht Teil dieses Plans.
- „Seite ändern“ nach dem Anlegen eines Favoriten (Titel umbenennen) fehlt bewusst; Entfernen und neu setzen genügt.
