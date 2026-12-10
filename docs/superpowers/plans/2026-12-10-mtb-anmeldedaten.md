# MTB: Anmeldedaten je Anwender (T-1): Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Je Anwender lassen sich Anmeldename, Standard-Passwort und Seiten-Passwörter hinterlegen; zwei Aktionen setzen sie auf Klick in das fokussierte, passende Feld des Tabs ein.

**Architecture:** Anmeldedaten liegen nur im Hauptprozess (`AppZustand`, verschlüsselt in `zustand.bin`); der Oberflächen-Stand trägt nur Kennzahlen, der Dialog holt die Daten des einen Anwenders gezielt ab. Zum Einsetzen fragt der Hauptprozess den Tab-Preload des fokussierten Rahmens nach der Feldart, wählt das Passwort nach dem Host dieses Rahmens und tippt den Text mit `webContents.insertText` ein. Aufgabe 1 klärt vorab, ob der Aufklapper in der Seitenleiste bleiben kann oder ein natives Menü wird.

**Tech Stack:** Electron 45, TypeScript, esbuild, Vitest, Playwright (`_electron`).

**Spec:** `docs/superpowers/specs/2026-12-10-mtb-anmeldedaten-design.md` (freigegeben, Frank 10.12.2026: „freigegeben, bitte Plan schreiben“); Entwurf `docs/superpowers/specs/2026-12-10-mtb-anmeldedaten-entwuerfe/anmeldedaten.html#C`; Entscheidungen D-11 bis D-14 in `planning/DECISIONS.md`.

**Vorprüfung (pre-check, 10.12.2026):** 1 nein, kein Passwort-/Anmeldedaten-Code in `src` · 2 ja, Dialog-Muster `zeigen()` in `src/renderer/dialoge.ts`, `Befehl`-Union + `befehlPruefen`, `ipcMain.handle` in `ipc.ts`, Menüvorlage in `favoritenmenue.ts` · 3 ja, Electron 45: `contents.focusedFrame` (`WebFrameMain | null`), `frame.send`, `frame.url`, `contents.insertText(text): Promise<void>`, Unterrahmen-IPC nur mit `nodeIntegrationInSubFrames` (gesetzt), `event.senderFrame` prüfen · 4 nicht nachgelesen: außer der Electron-Doku keine Vorbilder gesucht · 5 ja, Konzept freigegeben.

**Festlegungen des Plans (im Konzept §11 dem Umsetzer überlassen):**
- Der Host für die Passwort-Wahl kommt aus dem fokussierten `WebFrameMain` (`new URL(frame.url).hostname`), nicht aus der Antwort des Preloads; der Preload meldet nur die Feldart.
- Kunden-Karten aus dem Entwurf gehören nicht zu T-1.
- Die Zielzeile im Aufklapper wird beim Öffnen, beim Überfahren mit der Maus und nach jeder Aktion neu abgefragt (neue Abfrage `anmeldungZiel`, im Konzept nicht genannt). **Annahme (Claude).**
- Meldungen, die nicht aus dem Konzept stammen: „Hier lässt sich kein Anmeldename einsetzen.“, „Höchstens 50 Seiten“, „Ungültige Seite“. **Annahme (Claude).**
- Anlegen und Ändern zeigen beide Reiter (Konzept §6). Beim Anlegen trägt der Befehl `anwenderAnlegen` die Anmeldedaten optional mit, weil die Oberfläche die neue Anwender-ID vorher nicht kennt.
- Der Hauptprozess fokussiert den Tab (`wc.focus()`), **bevor** er `wc.focusedFrame` liest, denn nach dem Klick in die Seitenleiste hat der Tab den Fokus nicht mehr (Konzept 7.4.5).
- Nach Aufgabe 1 gibt es zwei Zweige für Aufgabe 8: **Zweig A** (Probe: ja, Text landet im Feld) Aufklapper in der Seitenleiste; **Zweig B** (Probe: nein) natives Menü.

## Global Constraints

- Grenzen: Anmeldename höchstens 200 Zeichen, jedes Passwort höchstens 500 Zeichen, höchstens 50 Seiten je Anwender, `host` je Anwender eindeutig; Passwörter werden nicht getrimmt.
- `host`: klein geschrieben, ohne Schema, Pfad und Port, IDN in Punycode (wie `new URL()`); Eingaben mit Benutzer-/Passwortteil in der Adresse sind ungültig.
- Anmeldedaten liegen ausschließlich in `AppZustand` (`Anwender.anmeldedaten?`), nie im Oberflächen-Stand, nie im Export, nie im Import, nie in Logs, Fehlermeldungen oder Fehlerindex; Befehle mit Anmeldedaten werden nie geloggt, auch im Fehlerfall nicht.
- Regel nach D-12: Passwort nur in Feldart `password`; Anmeldename nur in `text` oder `email`; sonst nichts einsetzen. Passwort-Wahl nach D-14: genau dieser Host, sonst Standard-Passwort; kein `www`, keine Subdomänen.
- Ziel nach D-13: zuletzt benutztes Pop-up eines Tabs dieses Anwenders, sonst aktiver Tab; Wegwerf-Tab, Wegwerf-Pop-up oder Tab eines anderen Anwenders: nichts einsetzen.
- Meldungen wörtlich (nie mit dem eingesetzten Wert): „Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.“ · „Anmeldename nicht in ein Passwortfeld.“ · „Hier lässt sich kein Anmeldename einsetzen.“ · „Kein Feld ausgewählt.“ · „Nichts hinterlegt.“ · „Der aktive Tab gehört zu <Name>.“ · „Im Wegwerf-Tab nicht möglich.“ · „Anmeldename eingesetzt.“ · „Passwort eingesetzt (Standard-Passwort).“ · „Passwort eingesetzt (Seiten-Passwort für <host>).“
- Store-Format und Exportformat bleiben `version: 1`; ältere Dateien laden ohne Verlust.
- Tests nur mit erfundenen Daten (`*.example.test`, Passwörter wie `Testwert-1`); Oberflächentexte Deutsch; Namen und Hosts nur über `textContent`/Attribute, nie `innerHTML`.

## Review Focus

1. **Host-Eingabe:** `HTTPS://Portal.Example.test:8443/pfad`, `bücher.example`, `user:pw@host.example`, leer, Leerzeichen, `a b` → je gültiger Host oder `null`, nie ein Absturz. Test in Aufgabe 2.
2. **Beschädigte oder fremde Zustandsdatei:** `anmeldedaten` mit falschen Typen, 60 Seiten, doppelten Hosts, zu langen Werten → bereinigt, Rest des Anwenders bleibt. Test in Aufgabe 2.
3. **Hinterlegt, aber leer:** Standard-Passwort leer und kein Seiten-Passwort passt, Anmeldename leer → Meldung „Nichts hinterlegt.“, kein `insertText` mit leerem Text. Test in Aufgabe 6.
4. **Rahmen reagiert nicht oder ist beim Einsetzen weg:** Antwort bleibt aus (Timeout), Seite navigiert zwischen Abfrage und Einsetzen, Fokus wechselt in anderen Rahmen → nichts eingesetzt, Meldung statt Hängen. Test in Aufgabe 6.
5. **Dialog bei fehlgeschlagener Abfrage oder Abbruch:** Reiter gesperrt, es wird nichts gesendet; Abbrechen verwirft Änderungen beider Reiter; ungeänderter Reiter sendet keinen Befehl (sonst würde ein Fehler Daten löschen). Test in Aufgabe 7.

---

### Task 1: Probe Einsetzen nach Klick in die Seitenleiste (Konzept 7.4.5)

**Files:**
- Create: `tests/e2e/probe-einsetzen.spec.ts`
- Modify: `src/main/main.ts` (Testhaken `probeEinsetzen`), `tests/e2e/testserver.ts` (Route `/feld`), `AGENTS.md` (Zeile in der Tabelle der lokalen Schritte), `planning/FINDINGS.md` (F-Eintrag), `planning/TODO.md`

**Interfaces:**
- Produces: Testhaken `probeEinsetzen(tabId: string, text: string): Promise<{ vorher: string | null; nachher: string | null }>` = URL von `wc.focusedFrame` merken (`vorher`), `wc.focus()`, URL von `wc.focusedFrame` erneut (`nachher`), dann `await wc.insertText(text)` auf dem Tab-`webContents`; Route `/feld` des Testservers: Seite mit `<input id="a">`, `<input id="b" type="password">` und einem iframe auf `/feld?innen=1` (nur `<input id="c">`); F-Eintrag mit Ergebnis `ja` oder `nein` (bestimmt Zweig A oder B in Aufgabe 8).
- Produktivcode ändert sich nicht; Haken und Spec werden in Aufgabe 6 durch die echten E2E-Tests ersetzt und entfernt.

- [ ] **Step 1: Route `/feld` im Testserver** und Testspec `probe-einsetzen.spec.ts` (übersprungen ohne `KB_PROBE=1`; startet die App mit `KB_E2E_UNSICHTBAR: '0'`, sichtbares Fenster): Anwender-Tab auf `${basis}/feld`, Feld `#a` per `auswerten` fokussieren (`document.getElementById('a').focus()`), dann in der Seitenleiste (`fenster`) auf einen `.mini`-Knopf des Anwenders klicken, `probeEinsetzen(tabId, 'Testwert-1')` aufrufen, Wert von `#a` per `auswerten` lesen. Assertion: `toBe('Testwert-1')` und `nachher` ist die URL der Hauptseite; zweiter Durchlauf mit Klick in das Feld der Seitenleiste (Adresszeile) statt des Knopfs; dritter Durchlauf mit Fokus in `#c` im iframe: `nachher` endet auf `?innen=1` und der Text steht in `#c`. Die Probe hält zusätzlich fest, ob `vorher` nach dem Klick in die Seitenleiste `null` ist.
- [ ] **Step 2: Haken `probeEinsetzen` in `testhakenInstallieren`** (`src/main/main.ts`, neben `auswerten`).
- [ ] **Step 3: Tabelle in `AGENTS.md`** um die Zeile `Einsetz-Probe | local | KB_PROBE=1 npx playwright test tests/e2e/probe-einsetzen.spec.ts | Result in planning/FINDINGS.md` ergänzen.
- [ ] **Step 4: Probe ausführen (Where: local, Frank):** `npm run build && KB_PROBE=1 npx playwright test tests/e2e/probe-einsetzen.spec.ts --headed`. Eine Strangsitzung führt den Schritt nicht aus, sondern kündigt ihn an und macht mit Aufgaben 2 bis 7 weiter (die hängen nicht davon ab).
- [ ] **Step 5: Ergebnis als F-Eintrag in `planning/FINDINGS.md`** (nächste freie Nummer, Format der übrigen): Ergebnis der drei Durchläufe (Text im Feld, `vorher`/`nachher`), Plattform, Electron-Version; Folge „Aufgabe 8 Zweig A“ oder „Zweig B“. Zeile in `planning/TODO.md` (T-1, Plan, Probe erledigt). Keine D-Einträge, Ticket-Status unverändert.
- [ ] **Step 6: Commit** `test(anmeldedaten): Einsetz-Probe nach Klick in die Seitenleiste`

### Task 2: Datenmodell, Host-Normalisierung, Speichern

**Files:**
- Create: `src/main/anmeldedaten.ts`, `tests/unit/anmeldedaten.test.ts`
- Modify: `src/shared/model.ts` (Typen, `Anwender.anmeldedaten?`), `src/main/store.ts` (`istZustand` unverändert, Normalisierung neben `favoritenNormalisieren`)
- Test: `tests/unit/anmeldedaten.test.ts`, `tests/unit/store.test.ts`, `tests/unit/model.test.ts`

**Interfaces:**
- Produces (`src/shared/model.ts`): `SeitenPasswort { host: string; passwort: string }`, `Anmeldedaten { anmeldename: string; passwort: string; seiten: SeitenPasswort[] }`, `Anwender.anmeldedaten?: Anmeldedaten`.
- Produces (`src/main/anmeldedaten.ts`):
  - `MAX_ANMELDENAME = 200`, `MAX_PASSWORT = 500`, `MAX_SEITEN = 50`
  - `hostNormalisieren(eingabe: unknown): string | null`
  - `anmeldedatenBereinigen(v: unknown): Anmeldedaten | undefined` (ungültige Einträge entfallen, Seiten mit doppeltem Host: erste gewinnt, höchstens 50; alles leer → `undefined`)
  - `anmeldedatenSetzen(z: AppZustand, anwenderId: Id, daten: Anmeldedaten): { z: AppZustand; hinweis: string | null }` (ersetzt vollständig; Hinweis `'Höchstens 50 Seiten'` bei Überlänge, `'Ungültige Seite'` bei ungültigem Host; bei Hinweis ist `z` das unveränderte Eingabeobjekt; unbekannter Anwender → `z` unverändert, kein Hinweis)
  - `passwortWaehlen(daten: Anmeldedaten | undefined, host: string | null): { passwort: string; quelle: 'standard' | 'seite' } | null` (`null`, wenn nichts Passendes oder Passwort leer)

- [ ] **Step 1: Failing tests `tests/unit/anmeldedaten.test.ts`**
  - `hostNormalisieren`: `'HTTPS://Portal.Example.test:8443/pfad?x=1'` → `'portal.example.test'`; `'portal.example.test'` → gleich; `'bücher.example'` → `'xn--bcher-kva.example'`; `'  www.example.test '` → `'www.example.test'` (www bleibt, D-14); `''`, `'   '`, `'a b'`, `'user:pw@host.example'`, `5`, `null` → `null`.
  - `anmeldedatenBereinigen`: Normalfall unverändert; Seiten mit Host `'A.example.test'` und `'a.example.test'` → ein Eintrag (erster, klein geschrieben); 60 Seiten → 50; `anmeldename` über 200 Zeichen, Passwort über 500 → Feld leer bzw. Eintrag entfällt; falsche Typen (`seiten: 'x'`, `passwort: 5`) → bereinigt ohne Absturz; `{anmeldename:'',passwort:'',seiten:[]}` und `undefined` → `undefined`; Passwort `' x '` bleibt mit Leerzeichen.
  - `anmeldedatenSetzen`: ersetzt vollständig; unbekannter Anwender → `z` `toBe` Eingabe; 51 Seiten → `hinweis: 'Höchstens 50 Seiten'`, `z` `toBe` Eingabe; Host `'a b'` → `'Ungültige Seite'`; alle leer → `anmeldedaten` am Anwender entfernt (`undefined`).
  - `passwortWaehlen`: Seiten-Passwort bei genau gleichem Host; `www.example.test` bei Eintrag `example.test` → Standard (D-14); Subdomäne → Standard; Standard leer und kein Treffer → `null`; `undefined` → `null`; Host `null` → Standard.
- [ ] **Step 2: Run** `npx vitest run tests/unit/anmeldedaten.test.ts` → FAIL (Modul fehlt)
- [ ] **Step 3: Implement** Typen und `src/main/anmeldedaten.ts`; `hostNormalisieren` über `new URL(...)` (Schema `https://` voranstellen, wenn kein `://` vorkommt; Benutzer-/Passwortteil → `null`).
- [ ] **Step 4: Run** `npx vitest run tests/unit/anmeldedaten.test.ts` → PASS
- [ ] **Step 5: Failing tests Store und Löschen**
  - `tests/unit/store.test.ts`: alte Datei ohne `anmeldedaten` lädt unverändert (Feld bleibt fehlend); Datei mit gültigen Anmeldedaten lädt und speichert wieder identisch (Rundreise über `ZustandsSpeicher`); Datei mit `anmeldedaten: 'x'` oder 60 Seiten oder doppelten Hosts → bereinigt, Name und Favoriten des Anwenders unverändert.
  - `tests/unit/model.test.ts`: `anwenderLoeschen` entfernt den Anwender samt Anmeldedaten (Zustand enthält den Passwortwert nirgends mehr, geprüft mit `JSON.stringify(z)`).
- [ ] **Step 6: Implement** Normalisierung in `store.ts` (je Anwender `anmeldedaten = anmeldedatenBereinigen(...)`, bei `undefined` Schlüssel entfernen); **Step 7: Run** `npm test` und `npm run build` → grün
- [ ] **Step 8: Commit** `feat(anmeldedaten): Datenmodell, Host-Normalisierung, Bereinigung beim Laden`

### Task 3: Oberflächen-Stand und Export ohne Anmeldedaten

**Files:**
- Create: `src/main/ansicht.ts`, `tests/unit/ansicht.test.ts`
- Modify: `src/shared/api.ts` (`AnmeldungInfo`, `AnwenderAnsicht`, `KundeAnsicht`, `OberflaechenStand.kunden`), `src/main/main.ts` (`stand()`), `src/renderer/ui.ts` und `src/renderer/dialoge.ts` (Typen `Kunde` → `KundeAnsicht` dort, wo sie aus dem Stand kommen)
- Test: `tests/unit/ansicht.test.ts`, `tests/unit/austausch.test.ts`

**Interfaces:**
- Produces (`src/shared/api.ts`): `AnmeldungInfo { name: boolean; passwort: boolean; seiten: number }`, `AnwenderAnsicht = Omit<Anwender, 'anmeldedaten'> & { anmeldung: AnmeldungInfo }`, `KundeAnsicht = Omit<Kunde, 'anwender'> & { anwender: AnwenderAnsicht[] }`; `OberflaechenStand.kunden: KundeAnsicht[]`.
- Produces (`src/main/ansicht.ts`): `kundenAnsicht(kunden: Kunde[]): KundeAnsicht[]` (kein Feld `anmeldedaten` im Ergebnis; ohne Daten `{ name: false, passwort: false, seiten: 0 }`).

- [ ] **Step 1: Failing tests**
  - `ansicht.test.ts`: Zustand mit Anmeldename `'frank.beispiel'`, Passwort `'Testwert-1'`, Seiten-Passwort `'Testwert-2'` für `portal.example.test` → `kundenAnsicht` ergibt `anmeldung: { name: true, passwort: true, seiten: 1 }`; `JSON.stringify(ergebnis)` enthält weder `'frank.beispiel'`, `'Testwert-1'`, `'Testwert-2'` noch den Schlüssel `anmeldedaten`; Anwender ohne Daten → alles `false`/`0`; Eingabeobjekt bleibt unverändert.
  - `austausch.test.ts`: `exportieren` eines Zustands mit Anmeldedaten enthält keinen der Werte und nicht `anmeldedaten`; `importieren` einer Datei, die ein Feld `anmeldedaten` enthält, übernimmt es nicht (Anwender ohne `anmeldedaten`); `version` bleibt `1`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/ansicht.test.ts tests/unit/austausch.test.ts` → FAIL
- [ ] **Step 3: Implement** `kundenAnsicht`; `stand()` ruft sie auf; Typen im Renderer umstellen (reiner Typwechsel, keine Logikänderung); `exportieren`/`importieren` bleiben unverändert, falls die Tests schon grün sind.
- [ ] **Step 4: Run** `npm test` und `npm run build` → grün; `npm run e2e` → grün (Stand-Form hat sich nur um `anmeldung` erweitert)
- [ ] **Step 5: Commit** `feat(anmeldedaten): Stand und Export ohne Anmeldedaten`

### Task 4: Befehl zum Speichern und gezielte Abfrage für den Dialog

**Files:**
- Modify: `src/shared/api.ts`, `src/main/ipc.ts`, `src/main/main.ts`, `src/preload/preload.ts`
- Test: `tests/unit/ipc.test.ts`

**Interfaces:**
- Consumes: `anmeldedatenSetzen`, `anmeldedatenBereinigen`, Grenzen aus Aufgabe 2.
- Produces (`src/shared/api.ts`): `Befehl` um `{ art: 'anmeldedatenSetzen'; anwenderId: string; anmeldedaten: Anmeldedaten }`; `anwenderAnlegen` bekommt das optionale Feld `anmeldedaten?: Anmeldedaten` (gleiche Prüfung); `KANAL_ANMELDEDATEN = 'kb:anmeldedaten'`; `KbApi.anmeldedatenLesen(anwenderId: string): Promise<Anmeldedaten | null>` (`null` = Anwender unbekannt oder Anfrage abgewiesen; ein Anwender ohne Daten liefert `{ anmeldename: '', passwort: '', seiten: [] }`).
- Produces (`src/main/ipc.ts`): `ipcAnfragenRegistrieren(ui: () => WebContents | null, h: { anmeldedatenLesen(anwenderId: string): Anmeldedaten | null }): void` mit derselben Absenderprüfung wie `ipcRegistrieren` (`event.sender === ui`, `event.senderFrame === mainFrame`), als gemeinsame Hilfsfunktion `vonOberflaeche(event, ui)`.

- [ ] **Step 1: Failing tests `tests/unit/ipc.test.ts`**: gültiger `anmeldedatenSetzen` kommt unverändert durch (Seiten mit `host`/`passwort`, rohe Host-Eingabe wird nicht vorab verändert); überzählige Felder entfallen; abgelehnt (`null`): `anmeldename` über 200, Passwort über 500, mehr als 51 Seiten (die Grenze 50 prüft das Modell mit Hinweis, der Befehl lässt bis 51 durch), `seiten` kein Array, Seite ohne Strings, `anmeldedaten` fehlt; `anwenderAnlegen` mit gültigen `anmeldedaten` kommt durch, mit ungültigen → `null`, ohne bleibt wie heute; beim Ablehnen wird weder `console.error` noch `console.log` mit einem Wert aus dem Befehl aufgerufen (Spy, Passwortwert `'Testwert-1'` kommt in keinem Aufrufargument vor).
- [ ] **Step 2: Run** `npx vitest run tests/unit/ipc.test.ts` → FAIL
- [ ] **Step 3: Implement** Prüfung in `befehlPruefen`; `ipcAnfragenRegistrieren` mit `ipcMain.handle(KANAL_ANMELDEDATEN, …)` (liefert `null` bei falschem Absender, ohne Meldung mit Werten); in `main.ts` Fall `anmeldedatenSetzen` (`anmeldedatenSetzen(...)`, Hinweis über `hinweisZeigen`, sonst `zustandAendern`); Fall `anwenderAnlegen` wendet mitgeschickte `anmeldedaten` über `anmeldedatenSetzen` auf den neuen Anwender an und Registrierung neben `ipcRegistrieren`; Preload: `anmeldedatenLesen: (id) => ipcRenderer.invoke(KANAL_ANMELDEDATEN, id)`. Die Befehlsausführung loggt nie den Befehl; der bestehende Fehlerzweig in `ipcRegistrieren` loggt nur `e.name` und bleibt so.
- [ ] **Step 4: Run** `npm test` und `npm run build` → grün
- [ ] **Step 5: Commit** `feat(anmeldedaten): Befehl zum Speichern und gezielte Abfrage`

### Task 5: Feldart im Tab-Preload

**Files:**
- Create: `src/shared/feldart.ts`, `tests/unit/feldart.test.ts`
- Modify: `src/preload/tab-preload.ts`
- Test: `tests/unit/feldart.test.ts`

**Interfaces:**
- Produces (`src/shared/feldart.ts`):
  - `type FeldArt = 'password' | 'text' | 'email' | 'sonstiges' | 'keins'`
  - `interface FeldKnoten { tagName: string; type?: string; readOnly?: boolean; disabled?: boolean; isContentEditable?: boolean; shadowRoot?: { activeElement: FeldKnoten | null } | null }` (so wenig DOM wie nötig, damit Tests ohne Browser laufen)
  - `feldArtVon(aktiv: FeldKnoten | null): FeldArt` (folgt offenen Shadow-Roots über `shadowRoot.activeElement`; `INPUT` mit `type` `password`/`text`/`email`; `readOnly` oder `disabled` → `sonstiges`; `TEXTAREA`, `isContentEditable`, andere `INPUT`-Typen und alle anderen Elemente, auch `IFRAME` und `BODY` → `sonstiges`; `null` → `keins`)
  - `KANAL_FELD_FRAGE = 'kb:feld-frage'`, `KANAL_FELD_ANTWORT = 'kb:feld-antwort'`; Nachrichtenformen `FeldFrage { id: string }`, `FeldAntwort { id: string; art: FeldArt }`.
- Produces (`src/preload/tab-preload.ts`): Empfänger `ipcRenderer.on(KANAL_FELD_FRAGE, …)`, antwortet mit `ipcRenderer.send(KANAL_FELD_ANTWORT, { id, art: feldArtVon(document.activeElement) })`. Kein Wert aus dem Feld und kein Host in der Antwort; nichts davon wird an die Seite exponiert (kein `contextBridge.exposeInMainWorld`).

- [ ] **Step 1: Failing tests `tests/unit/feldart.test.ts`**: `password` → `'password'`; `text` und `email` → gleichnamig; `search`, `number`, `checkbox` → `'sonstiges'`; `TEXTAREA` → `'sonstiges'`; `isContentEditable` → `'sonstiges'`; readonly Passwortfeld → `'sonstiges'`; Host-Element `DIV` mit `shadowRoot.activeElement` = Passwortfeld → `'password'`; zweifach verschachtelter Shadow-Root bis zum Textfeld → `'text'`; `shadowRoot.activeElement: null` am Host `DIV` → `'sonstiges'`; `IFRAME` → `'sonstiges'`; `null` → `'keins'`; Typangabe in Großbuchstaben (`'PASSWORD'`) → `'password'`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/feldart.test.ts` → FAIL
- [ ] **Step 3: Implement** `feldArtVon` und den Preload-Empfänger; `document.activeElement` wird als `FeldKnoten` übergeben (offene Shadow-Roots über die Eigenschaft `shadowRoot`).
- [ ] **Step 4: Run** `npm test` und `npm run build` → grün; `dist/preload`-Ausgabe enthält den Empfänger (Build-Bundle des Tab-Preloads)
- [ ] **Step 5: Commit** `feat(anmeldedaten): Tab-Preload meldet die Feldart des fokussierten Feldes`

### Task 6: Einsetzen im Hauptprozess

**Files:**
- Create: `src/main/einsetzen.ts`, `tests/unit/einsetzen.test.ts`, `tests/e2e/anmeldedaten.spec.ts`
- Modify: `src/shared/api.ts`, `src/main/ipc.ts`, `src/main/tabs.ts` (`einsetzZiel`, Fokus-Merker für Pop-ups), `src/main/main.ts` (Befehl, Abfrage der Zielzeile, Testhaken), `src/preload/preload.ts`, `tests/e2e/testserver.ts` (Routen `/anmeldung`, `/rahmen`, `/popup`), `tests/unit/ipc.test.ts`; entfernen: `tests/e2e/probe-einsetzen.spec.ts`, Haken `probeEinsetzen`
- Test: `tests/unit/einsetzen.test.ts`, `tests/e2e/anmeldedaten.spec.ts`

**Interfaces:**
- Consumes: `passwortWaehlen`, `Anmeldedaten` (Aufgabe 2); `FeldArt`, `KANAL_FELD_*` (Aufgabe 5); `ipcAnfragenRegistrieren` (Aufgabe 4).
- Produces (`src/shared/api.ts`): `Befehl` um `{ art: 'anmeldungEinsetzen'; anwenderId: string; aktion: 'name' | 'passwort' }`; `KANAL_ANMELDUNG_ZIEL = 'kb:anmeldung-ziel'`; `KbApi.anmeldungZiel(anwenderId: string): Promise<string>` (Zielzeile, z. B. `'Ziel: Passwortfeld auf portal.example.test · Seiten-Passwort'`; enthält nie einen Wert).
- Produces (`src/main/einsetzen.ts`):
  - `type Aktion = 'name' | 'passwort'`
  - `einsetzenEntscheiden(p: { aktion: Aktion; art: FeldArt; host: string | null; daten: Anmeldedaten | undefined }): { ok: true; text: string; meldung: string } | { ok: false; meldung: string }` (rein; Regeln D-12, D-14 und die wörtlichen Meldungen aus den Global Constraints; leerer Wert → `Nichts hinterlegt.`)
  - `zielzeile(p: { art: FeldArt; host: string | null; daten: Anmeldedaten | undefined }): string` (rein; z. B. `'Ziel: Passwortfeld auf <host> · Standard-Passwort'`, ohne Feld `'Ziel: kein Feld ausgewählt'`)
  - `feldAbfragen(frame: WebFrameMain, wartezeitMs?: number): Promise<FeldArt | null>` (Standard 1000 ms; schickt `FeldFrage` mit `crypto.randomUUID()` per `frame.send`; nimmt nur eine `FeldAntwort` an, deren `event.senderFrame === frame` und deren `id` passt; sonst `null`; Listener wird immer entfernt)
  - `hostVon(frame: WebFrameMain): string | null` (`new URL(frame.url).hostname`, nur für `http:`/`https:`, sonst `null`)
- Produces (`src/main/tabs.ts`): `TabManager.einsetzZiel(): { tabId: string; wc: WebContents } | null` (zuletzt benutztes Pop-up, falls vorhanden und nicht geschlossen, sonst aktiver Tab; Pop-up merkt sich Fokus über `focus` am Pop-up-Fenster, das Hauptfenster setzt den Merker über `focus` zurück).

- [ ] **Step 1: Failing tests `tests/unit/einsetzen.test.ts`** (Daten: Name `'frank.beispiel'`, Standard `'Testwert-1'`, Seite `portal.example.test` → `'Testwert-2'`)
  - `passwort` + Art `password` + Host `portal.example.test` → `ok`, `text 'Testwert-2'`, Meldung `'Passwort eingesetzt (Seiten-Passwort für portal.example.test).'` ; anderer Host → `'Testwert-1'`, `'Passwort eingesetzt (Standard-Passwort).'`; `www.portal.example.test` → Standard (D-14).
  - `passwort` + Art `text`/`email`/`sonstiges` → nicht ok, Meldung „Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.“; Art `keins` → `'Kein Feld ausgewählt.'`.
  - `name` + `text`/`email` → `ok`, `text 'frank.beispiel'`, Meldung `'Anmeldename eingesetzt.'`; `name` + `password` → `'Anmeldename nicht in ein Passwortfeld.'`; `name` + `sonstiges` → `'Hier lässt sich kein Anmeldename einsetzen.'`; `keins` → `'Kein Feld ausgewählt.'`.
  - Leere Werte (kein Name, kein passendes Passwort, `daten: undefined`) → `'Nichts hinterlegt.'` (Review Focus 3); keine Meldung enthält je `'Testwert'` oder `'frank.beispiel'`.
  - `zielzeile`: je ein Fall für Passwortfeld mit Seiten-Passwort, mit Standard-Passwort, Textfeld, ohne Feld; Host `null` → ohne „auf …“.
  - `feldAbfragen` (mit einem Fake-Frame und Fake-`ipcMain`, per Dependency-Parameter oder `vi.mock('electron')`): richtige Antwort → Art; Antwort mit falscher `id` oder anderem `senderFrame` → ignoriert, nach Wartezeit `null`; keine Antwort → `null` nach Wartezeit (kurze Wartezeit im Test); Listener danach entfernt (Anzahl vorher = nachher). Review Focus 4.
- [ ] **Step 2: Run** `npx vitest run tests/unit/einsetzen.test.ts` → FAIL
- [ ] **Step 3: Implement** `src/main/einsetzen.ts`; `ipc.ts`: `befehlPruefen` für `anmeldungEinsetzen` (`aktion` nur `'name'`/`'passwort'`), Test in `ipc.test.ts` (gültig, ungültige Aktion → `null`); `ipcAnfragenRegistrieren` bekommt `anmeldungZiel(anwenderId: string): Promise<string>`; Preload `anmeldungZiel`.
- [ ] **Step 4: Implement `TabManager.einsetzZiel`** in `src/main/tabs.ts` (Merker `letztesPopup: BrowserWindow | null`, gesetzt auf `focus` des Pop-ups in `did-create-window`, gelöscht bei `closed`, auf `focus` des Hauptfensters und bei Tabwechsel).
- [ ] **Step 5: Implement in `main.ts`** `async function anmeldungEinsetzen(anwenderId, aktion)`: Anwender suchen; Ziel `tm.einsetzZiel()`; Meldungen `'Im Wegwerf-Tab nicht möglich.'` (Ziel ist Wegwerf-Tab oder Wegwerf-Pop-up, erkennbar an `wegwerfTabs.has(ziel.tabId)`), `'Der aktive Tab gehört zu <Name>.'` (Tab gehört einem anderen Anwender; `<Name>` aus dem Zustand), sonst: `wc.focus()`, danach `frame = wc.focusedFrame`; ohne Rahmen `'Kein Feld ausgewählt.'`; `art = await feldAbfragen(frame)` (`null` → `'Kein Feld ausgewählt.'`); `host = hostVon(frame)`; `einsetzenEntscheiden(...)`; bei `ok` prüfen, dass `wc.focusedFrame === frame` und der Rahmen nicht zerstört ist, dann `await wc.insertText(text)`; Ergebnis über `hinweisZeigen(meldung)`. Ausnahmen werden nur mit `e.name` geloggt, nie mit Text oder Meldung. `anmeldungZiel` nutzt dieselbe Kette bis `zielzeile` (keine Aktion, kein Einsetzen; bei Fehlerfällen die jeweilige Meldung als Zeile).
- [ ] **Step 6: Failing E2E `tests/e2e/anmeldedaten.spec.ts`** (Testseiten im Testserver: `/anmeldung` mit `#name` (text), `#pw` (password), `#pwoffen` (text, Passwort sichtbar geschaltet), `#bereich` (textarea); `/rahmen` bettet `http://localhost:<port>/anmeldung` und `http://www.localhost:<port>/anmeldung` als iframes ein; `/popup` öffnet per `window.open(url, 'p', 'width=400,height=300')` die Seite `/anmeldung`; Anmeldedaten werden über `kb.senden({ art: 'anmeldedatenSetzen', … })` gesetzt, eingesetzt wird über `kb.senden({ art: 'anmeldungEinsetzen', … })`, Werte gelesen über den Haken `auswerten`, Meldung über `hinweis()`; Hook `fokussieren(tabId, selektor)` nur falls `auswerten` mit `focus()` nicht genügt):
  - Passwort ins Passwortfeld (Standard); Seiten-Passwort für `127.0.0.1` ins Passwortfeld, wenn die Seite von dort kommt.
  - Passwort mit Fokus in `#name`, `#pwoffen`, `#bereich` oder ohne Fokus → Feld bleibt leer, Meldung wörtlich.
  - Anmeldename in `#name` ja, in `#pw` nein (Meldung, `#pw` leer).
  - Rahmen: Fokus im iframe von `localhost` → Passwort für Host `localhost` (Seiten-Passwort); Fokus im iframe von `www.localhost` → Standard-Passwort (D-14); das Passwort der Hauptseite landet nie im fremden Rahmen.
  - Anderer Anwender (zweiter Anwender mit eigenen Daten, aktiver Tab gehört dem ersten) → nichts eingesetzt, Meldung „Der aktive Tab gehört zu …“; Wegwerf-Tab aktiv → „Im Wegwerf-Tab nicht möglich.“.
  - Pop-up (D-13): Pop-up eines Tabs dieses Anwenders mit Fokus → Text im Pop-up; Pop-up, das zu einem Tab eines anderen Anwenders gehört, bleibt leer; nach Klick/Fokus zurück im Hauptfenster gilt wieder der aktive Tab.
  - Kein Wert in der Meldung: `hinweis()` enthält weder Passwort noch Anmeldename.
  - Neustart (`dir` wiederverwenden): Daten sind noch da (Einsetzen klappt weiter).
- [ ] **Step 7: Run** `npm run build && npx playwright test tests/e2e/anmeldedaten.spec.ts` → zuerst FAIL, nach Aufgabe 4 bis 6 PASS; `probe-einsetzen.spec.ts` und Haken `probeEinsetzen` entfernen (die echte Kette ersetzt die Probe; der F-Eintrag bleibt).
- [ ] **Step 8: Run** `npm test`, `npm run build`, `npm run e2e` → grün
- [ ] **Step 9: Commit** `feat(anmeldedaten): Anmeldename und Passwort in das fokussierte Feld einsetzen`

### Task 7: Dialog mit Reitern „Anwender“ und „Anmeldedaten“

**Files:**
- Modify: `src/renderer/index.html` (`dlg-anwender`), `src/renderer/dialoge.ts` (`anwenderDialog`), `src/renderer/ui.ts` (`anwenderAendernDialog`, `anwenderAnlegen`), `src/renderer/styles.css`
- Test: `tests/e2e/anmeldedaten.spec.ts`

**Interfaces:**
- Consumes: `kb.anmeldedatenLesen`, Befehl `anmeldedatenSetzen` (Aufgabe 4); `AnwenderAnsicht` (Aufgabe 3).
- Produces (`src/renderer/dialoge.ts`): `anwenderDialog(ueber, kunde, vorbelegung?, anmeldedaten?: Anmeldedaten | 'fehler', startReiter?: 'anwender' | 'anmeldedaten')` liefert zusätzlich `anmeldedaten?: Anmeldedaten`, **nur wenn der Reiter geändert wurde**; `'fehler'` sperrt den Reiter (Eingaben deaktiviert, Hinweis „Anmeldedaten konnten nicht geladen werden.“) und liefert nie `anmeldedaten`. Der Reiterkopf zeigt „Anmeldedaten (Anzahl)“ mit Anzahl = Seiten + (Name oder Passwort vorhanden ? 1 : 0).

- [ ] **Step 1: Failing E2E (in `anmeldedaten.spec.ts`)**:
  - Anwender ändern: zwei Reiter sichtbar; Reiter „Anmeldedaten“ zeigt Anmeldename, Standard-Passwort (`type="password"`, Auge schaltet auf `type="text"` und zurück ohne neue Abfrage), Liste „Seite → Passwort“ mit „Hinzufügen“ und „Entfernen“, jedes Passwort mit eigenem Auge.
  - Speichern mit einer Seite `HTTPS://Portal.Example.test:8443/x` → danach Dialog erneut öffnen: Host steht als `portal.example.test`; ungültiger Host (`a b`) lässt sich nicht speichern (Eingabe als ungültig markiert, Dialog bleibt offen).
  - Abbrechen nach Änderungen in beiden Reitern → nichts geändert (Anmeldedaten per erneuter Abfrage gleich, Anwendername gleich).
  - Nur Reiter „Anwender“ geändert → es wird kein `anmeldedatenSetzen` gesendet (Zählung über Haken, der Befehle mitzählt, oder über unveränderten Wert nach vorherigem Befehl des Tests); Abfrage fehlgeschlagen (Test setzt den Anwender nach dem Öffnen auf unbekannt, z. B. Haken `anwenderEntfernenOhneUi` oder Stub `window.kb.anmeldedatenLesen = () => Promise.resolve(null)` vor dem Klick auf „✎“) → Reiter gesperrt, Speichern des Anwender-Reiters ändert vorhandene Daten nicht. Review Focus 5.
  - Dialog beim Öffnen eines anderen Anwenders zeigt nicht die Werte des vorherigen (Felder werden beim Schließen geleert); `document.body.innerText` enthält nach dem Schließen keinen Passwortwert.
  - Anwender anlegen mit Anmeldename und Standard-Passwort im Reiter Anmeldedaten → danach „Ändern“ zeigt beide Werte.
  - Seitenleiste und Stand: `anmeldung` im Stand stimmt (Anzahl im Reiterkopf nach Speichern).
- [ ] **Step 2: Run** `npm run build && npx playwright test tests/e2e/anmeldedaten.spec.ts -g Dialog` → FAIL
- [ ] **Step 3: Implement** HTML und Dialogfunktion nach dem Muster der bestehenden Dialoge (`zeigen()`, `eingabe()`); Reiter als zwei Schaltflächen mit `aria-selected`, Inhalte per `hidden` umgeschaltet; Zeilen der Seitenliste per `createElement`/`value`, keine `innerHTML`; „Hinzufügen“ mit höchstens 50 Zeilen. In `ui.ts` beim Öffnen von „Ändern“ `await window.kb.anmeldedatenLesen(a.id)` (`null` → `'fehler'`), beim Ergebnis zuerst `anwenderAendern`, danach `anmeldedatenSetzen`, falls `anmeldedaten` im Ergebnis steht. Beim Anlegen zeigt der Dialog beide Reiter mit leerem Reiter Anmeldedaten (keine Abfrage); sind dort Werte eingetragen, sendet `anwenderAnlegen` sie im Feld `anmeldedaten` mit.
- [ ] **Step 4: Run** `npm run build && npm run e2e` und `npm test` → grün
- [ ] **Step 5: Commit** `feat(anmeldedaten): Dialog mit Reiter Anmeldedaten`

### Task 8: Schlüssel-Knopf und Aufklapper (Zweig laut F-Eintrag aus Aufgabe 1)

**Files:**
- Zweig A: Modify `src/renderer/ui.ts` (Knopf, Aufklapper, Zustand `aufklapperFuer`), `src/renderer/styles.css`
- Zweig B: Create `src/main/anmeldemenue.ts`, `tests/unit/anmeldemenue.test.ts`; Modify `src/shared/api.ts` (Befehl `anmeldungMenue`), `src/main/ipc.ts`, `src/main/main.ts`, `src/renderer/ui.ts`
- Test: `tests/e2e/anmeldedaten.spec.ts` (beide Zweige)

**Interfaces:**
- Consumes: `kb.anmeldungZiel`, Befehl `anmeldungEinsetzen` (Aufgabe 6); `AnwenderAnsicht.anmeldung` (Aufgabe 3); Dialog mit `startReiter` (Aufgabe 7).
- Zweig A produces: Aufklapper als Element in der Seitenleiste unter der Anwenderzeile (kein Überdecken des Tabs), Zustand `aufklapperFuer: string | null` (Anwender-ID) bleibt über Stand-Aktualisierungen erhalten.
- Zweig B produces (`src/main/anmeldemenue.ts`): `anmeldeMenueVorlage(p: { zielzeile: string; hinterlegt: boolean }, h: { einsetzen(aktion: Aktion): void; dialog(): void }): MenuItemConstructorOptions[]`; Befehl `{ art: 'anmeldungMenue'; anwenderId: string; x: number; y: number }`.

Gemeinsam für beide Zweige:
- [ ] **Step 1: Failing E2E**
  - Jede Anwenderzeile hat einen Schlüssel-Knopf (`title` „Anmeldedaten von <Name>“); ohne Wegwerf-Zeile; bei hinterlegten Daten immer sichtbar (Klasse), sonst bei Hover.
  - Ohne hinterlegte Daten zeigt der Aufklapper nur „Anmeldedaten hinterlegen …“; Klick öffnet den Dialog auf dem Reiter „Anmeldedaten“.
  - Mit Daten: Einträge „Anmeldename einsetzen“, „Passwort einsetzen“ und Zielzeile (Text aus `anmeldungZiel`, beim Öffnen und nach Aktion aktualisiert); Klick auf „Passwort einsetzen“ bei fokussiertem Passwortfeld setzt es ein und zeigt die Meldung „Passwort eingesetzt (Standard-Passwort).“ im Hinweisbereich; die Meldung enthält keinen Wert.
  - Schlüssel eines Anwenders, dessen Tab nicht aktiv ist: Meldung „Der aktive Tab gehört zu <Name>.“, nichts eingesetzt.
- [ ] **Step 2 (Zweig A): Implement** Knopf neben `+ ✎ ×` in `kundenZeile` (`ui.ts`), `knopf('mini', …)`-Muster; Klick schaltet `aufklapperFuer` um und fragt `anmeldungZiel` ab; Aufklapper bleibt offen, bis ein `mousedown` außerhalb von Aufklapper und Knopf kommt; Zielzeile wird auch bei `mouseenter` des Aufklappers neu abgefragt; Einträge senden `anmeldungEinsetzen` und fragen danach die Zielzeile neu ab; „Anmeldedaten hinterlegen …“ ruft `anwenderAendernDialog(k, a, 'anmeldedaten')`. Texte nur über `textContent`.
- [ ] **Step 2 (Zweig B): Failing Unit `tests/unit/anmeldemenue.test.ts`** (Vorlage als Daten): mit Daten `['Anmeldename einsetzen', 'Passwort einsetzen', <separator>, Zielzeile (enabled: false)]`, Klicks rufen `einsetzen('name')` bzw. `einsetzen('passwort')`; ohne Daten genau `['Anmeldedaten hinterlegen …']` → `dialog()`; `&` in der Zielzeile erscheint als `&&`. **Implement** `anmeldemenue.ts`, Befehl `anmeldungMenue` (Prüfung in `befehlPruefen`, Fall in `main.ts` wie `favoritenMenue`: Zielzeile über dieselbe Kette wie `anmeldungZiel`, `Menu.popup` an `x`/`y`, bei `testHaken()` stattdessen `letztesMenueBefehl`), Schlüssel-Knopf sendet den Befehl mit Position aus `getBoundingClientRect()`; „Anmeldedaten hinterlegen …“ sendet eine `Aufforderung`-Art `anmeldedatenDialog` an die Oberfläche (neuer Fall in `Aufforderung`, behandelt in `ui.ts`). Das Menü schließt sich nach jedem Klick; das ist hier gewollt.
- [ ] **Step 3: Run** `npm test`, `npm run build`, `npm run e2e` → grün
- [ ] **Step 4: Commit** `feat(anmeldedaten): Schlüssel-Knopf mit Aufklapper in der Seitenleiste` (Zweig B: `… mit Menü`)

### Task 9: Dokumentation und Abschluss

**Files:**
- Modify: `docs/bedienung.md`, `planning/TODO.md`
- Test: keiner (Dokumentation)

- [ ] **Step 1: `docs/bedienung.md`:** neuer Abschnitt „Anmeldedaten“ nach „6. Favoriten“: hinterlegen (Reiter, Augen-Symbol, Seiten-Passwörter, Grenzen 200/500/50), einsetzen (Schlüssel-Knopf, beide Aktionen, nur auf Klick, kein automatisches Ausfüllen), Regeln nach D-12 (Passwort nur in Passwortfelder, sichtbar geschaltetes Passwortfeld zuerst verbergen), Passwort-Wahl nach Host des Rahmens nach D-14 (kein `www`, keine Subdomänen, weitere Adresse = eigene Zeile), Pop-ups nach D-13, kein Einsetzen im Wegwerf-Tab oder bei fremdem Anwender, nie im Export; Hinweis zur Ablage (verschlüsselt in der Zustandsdatei, `docs/installation.md` für die Schlüsselbund-Abfrage). Folgende Abschnittsnummern und Querverweise („siehe Abschnitt 7“ beim Download-Ordner usw.) anpassen; in „Bekannte Grenzen“ ergänzen: keine TOTP-Codes, kein Passwort-Generator, keine abweichenden Anmeldenamen je Seite, nicht im Wegwerf-Tab.
- [ ] **Step 2: `planning/TODO.md`:** Zeile für T-1 (Plan `docs/superpowers/plans/2026-12-10-mtb-anmeldedaten.md` umgesetzt, F-Eintrag der Probe, lokaler Prüfschritt offen: Frank prüft auf dem Mac und unter Windows echte Anmeldeseite eines Test-Tenants, Passwort-Wahl und Pop-up). Keine D-Einträge, Ticket-Status in `planning/TICKETS.md` bleibt unverändert.
- [ ] **Step 3: Gesamtprüfung:** `npm run build && npm test && npm run e2e` → alle grün; `git grep -n "Testwert-"` findet Passwortwerte nur in `tests/`; `git diff` enthält keine echten Zugangsdaten.
- [ ] **Step 4: Commit** `docs(anmeldedaten): Bedienung und TODO für T-1`

### Abschluss

- [ ] Lokal (Frank): Einsetz-Probe aus Aufgabe 1 ausführen (falls noch offen) und Zweig in Aufgabe 8 danach prüfen; bei Zweig A Aufklapper am echten Fenster, bei Zweig B Menü.
- [ ] Lokal (Frank): an einer echten Anmeldeseite eines Test-Tenants Anmeldename und Passwort einsetzen (Passwortfeld, sichtbar geschaltetes Feld, Pop-up-Anmeldung).
