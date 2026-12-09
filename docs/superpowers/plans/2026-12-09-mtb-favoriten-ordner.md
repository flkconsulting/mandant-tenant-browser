# MTB: Favoritenleiste mit Umbenennen und Ordnern: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Favoriten eines Anwenders lassen sich umbenennen und in Ordnern (eine Ebene) ablegen; der Stern öffnet ein Fenster mit Name und Ordner, Rechtsklick öffnet ein natives Menü.

**Architecture:** Wie bisher: Zustand in reinen Funktionen (`src/main/model.ts`), die Oberfläche spricht nur über geprüfte `Befehl`e (`src/shared/api.ts`, `src/main/ipc.ts`). Neu: Menüvorlagen als reine Funktion (`src/main/favoritenmenue.ts`), vom Hauptprozess mit `Menu.popup` gezeigt; braucht ein Menüpunkt einen Namen, schickt der Hauptprozess über einen neuen Kanal eine `Aufforderung` an die Oberfläche, die das Namensfenster öffnet und das Ergebnis als Befehl zurückschickt.

**Tech Stack:** Electron 45, TypeScript, esbuild, Vitest, Playwright (`_electron`).

**Spec:** `docs/superpowers/specs/2026-12-09-mtb-favoriten-ordner-design.md` (freigegeben, Frank 09.12.2026: „Freigegeben, schreib den Umsetzungsplan“). Abschnitt 11 enthält Festlegungen, die hier nicht neu diskutiert werden.

**Vorprüfung (pre-check, 09.12.2026):** 1 nein, „ordner“ nur als `downloadOrdner`, kein `Menu` in `src/main` · 2 ja, Dialog-Muster `zeigen()` in `src/renderer/dialoge.ts`, Befehl-Union + `befehlPruefen` · 3 ja, Electron 45 `menu.md`: `menu.popup({ window, x, y, callback })`, `menu-item.md`: `enabled: false`, `submenu` · 4 ja, Lesezeichenleisten mit Ordnern in gängigen Browsern · 5 ja, Konzept freigegeben.

**Abweichung vom Konzept (von Frank angenommen, 09.12.: „Untermenü am Ordner-Chip, mit Hilfsagenten umsetzen“):** Native Menüs erkennen keinen Rechtsklick auf einzelne Menüpunkte. Favoriten **in** einem Ordner werden deshalb über das Rechtsklickmenü des Ordners bearbeitet: dort steht je Favorit ein Untermenü mit „Umbenennen …“, „Verschieben nach“, „Entfernen“ (Task 2). Lose Favoriten in der Leiste haben das Rechtsklickmenü direkt.

## Global Constraints

- Höchstens 50 Favoriten je Anwender (alle, auch in Ordnern), höchstens 20 Ordner je Anwender, Ordnername 1–40 Zeichen (getrimmt), Favoritentitel höchstens 200 Zeichen, leer = Host der Adresse.
- Ordnernamen sind je Anwender eindeutig ohne Rücksicht auf Groß-/Kleinschreibung; Umbenennen nur in der Schreibweise ist erlaubt.
- Eine Adresse ist je Anwender nur einmal Favorit (normalisierte URL, `favoritAdresse`, D-8 unverändert).
- Verschieben (auch über „Favorit setzen“ mit anderem Ordner) hängt den Favoriten ans Ende der Liste; Ordner entfernen legt seine Favoriten in ihrer Reihenfolge ans Ende der Leiste.
- Die Adresse eines Favoriten stammt nur aus dem Tab-Zustand des Hauptprozesses; Befehle tragen beim Setzen nur `tabId`, Titel und Ordner.
- Hinweistexte wörtlich: „Höchstens 50 Favoriten“, „Höchstens 20 Ordner“, „Diesen Ordner gibt es schon“, „Diese Seite lässt sich nicht als Favorit speichern“.
- Titel und Ordnernamen in der Oberfläche nur über `textContent`/Attribute, nie `innerHTML`.
- Exportformat bleibt `version: 1`; Store-Format bleibt `version: 1`. Alte Dateien ohne die neuen Felder laden ohne Verlust.
- Tests nur mit synthetischen Daten (`*.example.test`, `beispiel.test`).
- Oberflächentexte auf Deutsch.

## Review Focus

1. **Ordner umbenennen, der Favoriten enthält:** alle Favoriten wandern mit, auch bei reiner Änderung der Schreibweise. Test in Task 1.
2. **Beschädigte oder fremde Datei:** Favorit verweist auf unbekannten Ordner, mehr als 20 Ordner, Ordnername nur aus Leerzeichen oder über 40 Zeichen, Ordner doppelt in anderer Schreibweise → Ordner entfallen, Favoriten landen in der Leiste, nichts anderes geht verloren. Test in Task 1.
3. **Alte Zustands- und Exportdatei ohne `favoritenOrdner`/`ordner`** lädt unverändert; neue Exportdatei bleibt mit `version: 1` lesbar. Test in Task 1.
4. **Stern auf einer Seite, die schon Favorit in einem Ordner ist:** das Fenster zeigt den aktuellen Ordner; Speichern ohne Änderung lässt die Position unverändert. Test in Task 1 (Modell) und Task 3 (E2E).
5. **`&` in Namen:** Electron deutet `&` in Menübeschriftungen unter Windows als Tastenkürzel; Namen wie „Test & Prod“ müssen im Menü wörtlich erscheinen (`&` → `&&`). Test in Task 2.

---

### Task 1: Datenmodell, Speichern, Export/Import

**Files:**
- Modify: `src/shared/model.ts` (Favorit, Anwender), `src/main/model.ts` (Favoriten-Abschnitt ab `MAX_FAVORITEN`, `anwenderAnlegen`), `src/main/store.ts` (`favoritenNormalisieren`), `src/main/austausch.ts` (`exportieren`, Import, `mitFavoriten`)
- Test: `tests/unit/model.test.ts`, `tests/unit/store.test.ts`, `tests/unit/austausch.test.ts`

**Interfaces:**
- Produces (`src/shared/model.ts`): `Favorit { titel: string; url: string; ordner?: string }`, `Anwender.favoritenOrdner: string[]`
- Produces (`src/main/model.ts`):
  - `MAX_ORDNER = 20`, `MAX_ORDNERNAME = 40`
  - `type FavoritErgebnis = { z: AppZustand; hinweis: string | null }`
  - `ordnerName(v: unknown): string | null`
  - `ordnerBereinigen(v: unknown): string[]`
  - `favoritenBereinigen(v: unknown, ordner: string[]): Favorit[]` (zweiter Parameter neu)
  - `favoritSetzen(z, anwenderId: Id, p: { titel: string; url: string; ordner: string | null }): FavoritErgebnis`
  - `favoritUmbenennen(z, anwenderId: Id, url: string, titel: string): AppZustand`
  - `favoritVerschieben(z, anwenderId: Id, url: string, ordner: string | null): AppZustand`
  - `favoritEntfernen(z, anwenderId: Id, url: string): AppZustand`
  - `ordnerAnlegen(z, anwenderId: Id, name: string): FavoritErgebnis`
  - `ordnerUmbenennen(z, anwenderId: Id, alt: string, neu: string): FavoritErgebnis`
  - `ordnerEntfernen(z, anwenderId: Id, name: string): AppZustand`
- `favoritUmschalten` bleibt in diesem Task bestehen (Task 2 entfernt ihn).

- [ ] **Step 1: Failing tests in `tests/unit/model.test.ts`, `describe('Favoriten-Ordner')`**
  - `ordnerName`: `'  Test '` → `'Test'`; `''`, `'   '`, `'x'.repeat(41)`, `3` → `null`; `'x'.repeat(40)` gültig.
  - `ordnerAnlegen`: legt an (`favoritenOrdner` `['Test']`); `'test'` danach → `hinweis: 'Diesen Ordner gibt es schon'`, `z` unverändert (`toBe`); 21. Ordner → `'Höchstens 20 Ordner'`.
  - `favoritSetzen` neu mit `ordner: 'Test'` (Ordner existiert nicht) → Ordner angelegt, Favorit mit `ordner: 'Test'`; mit `ordner: 'test'` bei vorhandenem `'Test'` → `ordner: 'Test'` (Schreibweise des Ordners).
  - `favoritSetzen` auf vorhandene Adresse, gleicher Ordner, neuer Titel → Titel geändert, Index unverändert; anderer Ordner → Eintrag steht am Ende.
  - `favoritSetzen` 51. Favorit → `hinweis: 'Höchstens 50 Favoriten'`, `z` unverändert; ungültige Adresse (`https://beispiel.test/p?code=fake`) → `hinweis: 'Diese Seite lässt sich nicht als Favorit speichern'`.
  - `favoritUmbenennen` ändert nur `titel` (`url` gleich); leerer Titel → Host.
  - `favoritVerschieben` nach `'Test'` und zurück nach `null` → steht jeweils am Ende; unbekannter Ordner → `toBe(z)`.
  - `ordnerUmbenennen('Test','TEST')` erlaubt, alle Favoriten haben danach `ordner: 'TEST'`; `ordnerUmbenennen('Test','Prod')` bei vorhandenem `'prod'` → `'Diesen Ordner gibt es schon'`.
  - `ordnerEntfernen('Test')` → Ordner weg, seine Favoriten ohne `ordner`, in alter Reihenfolge am Ende.
  - `favoritEntfernen` entfernt genau einen; unbekannte Adresse → `toBe(z)`.
  - `favoritenBereinigen([{titel:'a',url:'https://beispiel.test/1',ordner:'Weg'}], ['Test'])` → ohne `ordner`; `ordner: 'test'` bei Liste `['Test']` → `'Test'`.
  - `ordnerBereinigen(['Test','test',' ','x'.repeat(41), ...21 gültige])` → ohne Doppelte und Ungültige, höchstens 20.

- [ ] **Step 2: Run** `npx vitest run tests/unit/model.test.ts` → FAIL (Funktionen fehlen)

- [ ] **Step 3: Implement** Typen in `src/shared/model.ts`, Funktionen in `src/main/model.ts` neben den bestehenden Favoritenfunktionen; `anwenderAnlegen` setzt `favoritenOrdner: []`. Ein Ordner wird über `name.toLowerCase()` gefunden; gespeichert wird die Schreibweise aus `favoritenOrdner`. Bei `hinweis !== null` ist `z` immer das unveränderte Eingabeobjekt.

- [ ] **Step 4: Run** `npx vitest run tests/unit/model.test.ts` → PASS

- [ ] **Step 5: Failing tests Store und Austausch**
  - `tests/unit/store.test.ts`: Zustandsdatei mit Anwender ohne `favoritenOrdner` lädt, `favoritenOrdner` ist `[]`, Favoriten unverändert; Datei mit `favoritenOrdner: ['Test','test', 5]` und Favorit `ordner: 'Weg'` → `['Test']`, Favorit ohne `ordner`.
  - `tests/unit/austausch.test.ts`: Export enthält `favoritenOrdner` je Anwender und `ordner` nur bei Favoriten in einem Ordner, `version: 1`; Rundreise Export → Import ergibt dieselben Ordner und Favoriten; Import einer Datei ohne die neuen Felder wie bisher (bestehender Test bleibt grün); Import mit 25 Ordnern → 20, Favoriten der verworfenen Ordner in der Leiste.

- [ ] **Step 6: Implement** `favoritenNormalisieren` in `store.ts` (erst `favoritenOrdner = ordnerBereinigen(…)`, dann `favoriten = favoritenBereinigen(…, favoritenOrdner)`), Export/Import in `austausch.ts` entsprechend; `mitFavoriten` setzt beide Felder.

- [ ] **Step 7: Run** `npm test` und `npm run build` → alle grün, Build ohne Fehler

- [ ] **Step 8: Commit** `feat(favoriten): Ordner im Datenmodell, Speichern und Export`

### Task 2: Befehle, Menüs, Aufforderungen im Hauptprozess

**Files:**
- Create: `src/main/favoritenmenue.ts`, `tests/unit/favoritenmenue.test.ts`
- Modify: `src/shared/api.ts`, `src/main/ipc.ts`, `src/main/main.ts` (Fälle `favoritUmschalten`/`favoritEntfernen`, Testhook `favoritenFuellen`), `src/preload/` (Datei mit `contextBridge.exposeInMainWorld('kb', …)`), `src/main/model.ts` (`favoritUmschalten` entfernen)
- Test: `tests/unit/ipc.test.ts`, `tests/unit/model.test.ts`, `tests/unit/austausch.test.ts` (Aufrufe von `favoritUmschalten` auf `favoritSetzen(...).z` umstellen)

**Interfaces:**
- Consumes: Funktionen aus Task 1.
- Produces (`src/shared/api.ts`):
  - `type MenueZiel = { art: 'favorit'; url: string } | { art: 'ordner'; name: string } | { art: 'ordnerOeffnen'; name: string } | { art: 'leiste' }`
  - neue `Befehl`e: `{ art: 'favoritSetzen'; tabId: string; titel: string; ordner: string | null }` (ersetzt `favoritUmschalten`), `{ art: 'favoritUmbenennen'; anwenderId: string; url: string; titel: string }`, `{ art: 'favoritVerschieben'; anwenderId: string; url: string; ordner: string | null }`, `{ art: 'ordnerAnlegen'; anwenderId: string; name: string }`, `{ art: 'ordnerUmbenennen'; anwenderId: string; alt: string; neu: string }`, `{ art: 'ordnerEntfernen'; anwenderId: string; name: string }`, `{ art: 'favoritenMenue'; anwenderId: string; ziel: MenueZiel; x: number; y: number }`; `favoritEntfernen` bleibt.
  - `type Aufforderung = { art: 'favoritUmbenennen'; anwenderId: string; url: string; titel: string } | { art: 'ordnerUmbenennen'; anwenderId: string; name: string } | { art: 'ordnerAnlegen'; anwenderId: string }`
  - `KANAL_AUFFORDERUNG = 'kb:aufforderung'`; `KbApi.beiAufforderung(f: (a: Aufforderung) => void): void`
- Produces (`src/main/favoritenmenue.ts`): `menueVorlage(anwender: Anwender, ziel: MenueZiel, h: { befehl(b: Befehl): void; auffordern(a: Aufforderung): void; oeffnen(url: string): void }): MenuItemConstructorOptions[]`, `menueText(s: string): string` (`&` → `&&`).

- [ ] **Step 1: Failing tests `tests/unit/favoritenmenue.test.ts`** (Vorlage als Daten prüfen, `click` mit Fakes aufrufen)
  - `favorit` (loser Favorit): Beschriftungen `['Umbenennen …', 'Verschieben nach', <separator>, 'Entfernen']`; Untermenü „Verschieben nach“: `'Leiste'` (`enabled: false`, weil schon dort), dann die Ordner; Klick auf `'Test'` → `befehl({ art: 'favoritVerschieben', anwenderId, url, ordner: 'Test' })`; „Umbenennen …“ → `auffordern({ art: 'favoritUmbenennen', anwenderId, url, titel })`; „Entfernen“ → `befehl({ art: 'favoritEntfernen', anwenderId, url })`.
  - `ordner`: `['Umbenennen …', 'Neuer Ordner …', 'Ordner entfernen', <separator>, …je Favorit im Ordner ein Untermenü mit Titel als Beschriftung und denselben drei Punkten wie oben]`; „Verschieben nach“ dort hat den eigenen Ordner `enabled: false`.
  - `ordnerOeffnen`: je Favorit ein Punkt mit Titel, Klick → `oeffnen(url)`; leerer Ordner → genau `[{ label: '(leer)', enabled: false }]`.
  - `leiste`: `['Neuer Ordner …']` → `auffordern({ art: 'ordnerAnlegen', anwenderId })`.
  - Ordner `'Test & Prod'` und Titel `'A & B'` erscheinen als `'Test && Prod'` bzw. `'A && B'`.

- [ ] **Step 2: Failing tests `tests/unit/ipc.test.ts`**: jeder neue Befehl wird mit gültigen Werten unverändert durchgelassen und mit überzähligen Feldern auf die bekannten reduziert; abgelehnt (`null`): `titel` über 200 Zeichen oder kein String, `name`/`alt`/`neu`/`ordner` über 40 Zeichen oder kein String (bei `ordner` ist `null` erlaubt), `url` über 2048 Zeichen, `x`/`y` nicht endlich, `ziel.art` unbekannt; `favoritUmschalten` wird abgelehnt.

- [ ] **Step 3: Run** `npx vitest run tests/unit/favoritenmenue.test.ts tests/unit/ipc.test.ts` → FAIL

- [ ] **Step 4: Implement** Typen und Kanal in `api.ts`, Prüfung in `ipc.ts` (Muster der bestehenden Fälle), `menueVorlage` in `favoritenmenue.ts`. In `main.ts`:
  - `favoritSetzen`: Tab und Anwender wie heute im Fall `favoritUmschalten` ermitteln, `about:blank` ignorieren, `favoritSetzen(zustand, anwender.id, { titel: b.titel, url: t.url, ordner: b.ordner })`, `hinweis` über `hinweisZeigen`, sonst `aenderung()`.
  - `favoritUmbenennen`, `favoritVerschieben`, `favoritEntfernen`, `ordnerAnlegen`, `ordnerUmbenennen`, `ordnerEntfernen`: Modellfunktion aufrufen, Hinweis zeigen oder `aenderung()`.
  - `favoritenMenue`: Anwender suchen, sonst nichts tun; `Menu.buildFromTemplate(menueVorlage(…)).popup({ window: ui, x: Math.round(b.x), y: Math.round(b.y) })`; `befehl` ruft dieselbe Befehlsverarbeitung auf, `auffordern` sendet über `KANAL_AUFFORDERUNG` an die Oberfläche (gleiche Prüfung auf zerstörtes Fenster wie beim Stand), `oeffnen` navigiert den aktiven normalen Tab nur, wenn er diesem Anwender gehört.
  - Testhook `favoritenFuellen` auf `favoritSetzen(...).z` umstellen; `favoritUmschalten` aus `model.ts` und allen Tests entfernen.
  - Preload: `beiAufforderung` über `ipcRenderer.on(KANAL_AUFFORDERUNG, …)`, Kommentar „nur senden und Stand empfangen“ anpassen.

- [ ] **Step 5: Run** `npm test` und `npm run build` → grün. Die Oberfläche sendet noch `favoritUmschalten`; das bricht nur E2E, bis Task 3 fertig ist.

- [ ] **Step 6: Commit** `feat(favoriten): Befehle und Menüs für Ordner`

### Task 3: Oberfläche, E2E, Bedienungsanleitung

**Files:**
- Modify: `src/renderer/index.html` (neue Dialoge `dlg-favorit`, `dlg-name`), `src/renderer/dialoge.ts`, `src/renderer/ui.ts` (Stern, Favoritenleiste), `src/renderer/renderer.ts` (Aufforderungen empfangen), `src/renderer/styles.css` (Ordner-Chip), `src/main/main.ts` (zwei Testhooks, nur bei `KB_TESTSEED=1`: `letztesMenue(): Befehl | null` statt `popup`, `auffordern(a: Aufforderung): void`), `docs/bedienung.md` (Abschnitt 6)
- Test: `tests/e2e/favoriten.spec.ts`

**Interfaces:**
- Consumes: Befehle, `MenueZiel`, `Aufforderung`, `window.kb.beiAufforderung` aus Task 2.
- Produces (`src/renderer/dialoge.ts`):
  - `favoritDialog(ueber: Ueber, farbe: string, v: { titel: string; ordner: string | null; ordnerListe: string[]; vorhanden: boolean }): Promise<{ titel: string; ordner: string | null } | 'entfernen' | null>`
  - `namensDialog(ueber: Ueber, farbe: string, ueberschrift: string, wert: string): Promise<string | null>`

- [ ] **Step 1: Failing E2E in `tests/e2e/favoriten.spec.ts`**; bestehende Tests, die den Stern klicken, gehen jetzt über das Fenster (`#dlg-favorit`, Speichern bzw. Entfernen); der Test „Entfernen-Knopf entfernt genau einen“ nutzt stattdessen `kb.senden({ art: 'favoritEntfernen', … })`, weil das „×“ entfällt. Neue Tests:
  - Stern → Fenster mit Name = Seitentitel, Ordner „Leiste“; Name ändern, „Neuer Ordner …“ wählen, `Test` eintragen, Speichern → Leiste zeigt Ordner-Chip `Test ▾` und keinen losen Favoriten; Neustart → Ordner und Favorit noch da (`favoritenAnzahl` = 1).
  - Stern auf derselben Seite → Fenster zeigt den Namen und Ordner `Test` und einen Knopf „Entfernen“; Entfernen → Ordner-Chip bleibt (leerer Ordner), `favoritenAnzahl` = 0.
  - `kb.senden({ art: 'ordnerUmbenennen', … alt: 'Test', neu: '<b>Prod</b>' })` → Chip zeigt den Text `<b>Prod</b> ▾` wörtlich.
  - Ordner-Chip anklicken sendet `favoritenMenue` mit `ziel.art: 'ordnerOeffnen'` (über einen Testhook im Hauptprozess, der den letzten Menü-Befehl zurückgibt, statt das native Menü zu öffnen, nur bei `KB_TESTSEED=1`).
  - Aufforderung `ordnerAnlegen` (über Testhook ausgelöst) öffnet `#dlg-name`; `Neu` eintragen, Speichern → Chip `Neu ▾` erscheint.

- [ ] **Step 2: Run** `npm run build && npx playwright test tests/e2e/favoriten.spec.ts` → FAIL

- [ ] **Step 3: Implement**
  - `index.html`: `dlg-favorit` mit Feldern `name` (Text, `maxlength=200`), `ordner` (`select`: „Leiste“ mit Wert `''`, je Ordner eine Option, „Neuer Ordner …“ mit Wert `'*neu'`), `neu` (Text, `maxlength=40`, nur sichtbar bei `'*neu'`), Knöpfe Abbrechen (`data-x`), Entfernen (`data-entf`, nur bei `vorhanden`), Speichern (submit). `dlg-name` mit Feld `name` (`maxlength=40` bzw. 200 für Favoritentitel per Attribut gesetzt), Abbrechen, Speichern. Gleiches Muster und gleiche CSS-Klassen wie `dlg-anwender`.
  - `dialoge.ts`: beide Funktionen über `zeigen()`; Optionen per `document.createElement('option')` und `textContent`.
  - `ui.ts`: Stern öffnet `favoritDialog` (Vorbelegung: vorhandener Favorit, sonst `normal.titel` und `null`) und sendet `favoritSetzen` bzw. `favoritEntfernen`. Leiste erscheint, wenn `favoriten.length > 0 || favoritenOrdner.length > 0` (sonst wie heute). Zuerst Ordner-Chips (`button.ordner`, Text `${name} ▾`, Klick sendet `favoritenMenue` mit `ordnerOeffnen` und `x`/`y` = linke untere Ecke des Chips aus `getBoundingClientRect()`), dann lose Favoriten ohne „×“. `contextmenu` auf Ordner-Chip, losem Favorit und freier Leiste sendet `favoritenMenue` mit `ordner`/`favorit`/`leiste` und `ev.clientX`/`ev.clientY`, `preventDefault()`.
  - `renderer.ts`: `kb.beiAufforderung` öffnet `namensDialog` (Überschriften „Favorit umbenennen“, „Ordner umbenennen“, „Neuer Ordner“) und sendet `favoritUmbenennen`/`ordnerUmbenennen`/`ordnerAnlegen`.
  - `styles.css`: `.A .ordner` wie `.A .fav`, nicht fett (Frank 10.12.: „der Ordnername muss nicht fett geschrieben sein“).
  - `docs/bedienung.md` Abschnitt 6 neu fassen: Stern-Fenster, Ordner, Rechtsklickmenüs, Bearbeiten von Favoriten in Ordnern über das Ordnermenü, Grenzen 50/20/40, „×“ entfällt.

- [ ] **Step 4: Run** `npm run build && npm run e2e` → alle grün; `npm test` → grün

- [ ] **Step 5: Commit** `feat(favoriten): Fenster, Ordner-Chips und Menüs in der Leiste`

### Abschluss

- [ ] Lokal (Frank): auf dem Mac Rechtsklick auf Ordner, losen Favoriten und freie Leiste prüfen; Ordner öffnen; ein Name mit `&` (natives Menü ist in E2E nicht bedienbar).
- [ ] TODO in `planning/TODO.md` nachtragen (Plan umgesetzt, lokaler Prüfschritt offen).
