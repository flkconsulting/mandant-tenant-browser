# Plan: Favoriten ohne Token-Parameter (D-8), DevTools im aktiven Tab (D-7)

Spec: D-7, D-8 in `planning/DECISIONS.md` (Q-6, Q-7). Zweig `feature/konzept-kunden-browser`.

## Pre-check (09.12.)

1. Gibt es schon? Nein – `grep -rni "devtools\|openDevTools\|F12"` und `grep -rn "token" src` ohne Treffer.
2. Passt zur Architektur: ja – Kürzel wie Seitenleiste in `src/main/main.ts` (`before-input-event`, ~Z. 848); eine Adressprüfung `favoritAdresse` in `src/shared/adresse.ts` (gilt bei Umschalten, Laden, Import).
3. Doku: Electron `docs/api/web-contents.md`: `openDevTools({mode:'detach'})` („In detach mode it's not [possible to dock back]“), `isDevToolsOpened()`, `closeDevTools()`. Token-Namen aus OAuth 2.0 (RFC 6749 §4.1.2, §4.2.2) und OpenID Connect (`id_token`).
4. Vorbild: Chrome – F12 und Cmd+Opt+I / Ctrl+Shift+I schalten die DevTools um.
5. Anforderung klar: D-7, D-8.

## Global Constraints

- Trennung unverändert: `src/main/partition.ts`, `src/main/sitzung.ts` bleiben unberührt.
- Keine DevTools für die MTB-Oberfläche (UI-WebContents) und keine DevTools der DevTools.
- Tests nur mit synthetischen Daten, lokalem Testserver, `KB_TESTSEED=1`; keine echten Tokens oder Kunden-URLs.
- Oberflächentexte Deutsch; Fehler loggen nur die Fehlerklasse.

---

### Task 1: Favoriten ohne Token-Parameter (D-8)

**Files:** `src/shared/adresse.ts`, `tests/unit/model.test.ts` (oder neu `tests/unit/adresse.test.ts`), `tests/unit/austausch.test.ts`, `tests/unit/store.test.ts`, `src/main/main.ts` (nur Hinweistext)

- `favoritAdresse` liefert `null`, wenn die Query oder der #-Teil einen dieser Parameter enthält (Name ohne Groß/Klein): `access_token`, `id_token`, `refresh_token`, `code`, `token`, `client_secret`, `SAMLResponse`. Den #-Teil als Parameterliste lesen: ganz (`#a=1&b=2`) und, falls er ein `?` enthält, den Teil danach (`#/pfad?code=x`). Übriger #-Teil bleibt unverändert.
- Weil Laden und Import dieselbe Funktion nutzen, fallen gespeicherte oder importierte Favoriten mit Token weg (Laden ohne `.defekt`).
- Hinweis beim Stern bleibt der bestehende für ungültige Adressen („Diese Seite lässt sich nicht als Favorit speichern“).
- Tests (RED zuerst): je Parameter in Query, im #-Teil und in `#/pfad?…` → `null`; `#/users/123` und `?view=code-review` (Wert, nicht Name) bleiben gültig; `?Code=x` → `null`; Laden einer Zustandsdatei mit Token-Favorit → entfernt, `hinweis === null`; Import mit Token-Favorit → verworfen.
- Commit `feat(favoriten): keine Token-Parameter in Favoriten (D-8)`

### Task 2: DevTools im aktiven Tab (D-7)

**Files:** `src/main/main.ts`, ggf. `src/main/tabs.ts`, `tests/e2e/devtools.spec.ts` (neu)

- Kürzel F12, auf macOS Cmd+Opt+I, sonst Ctrl+Shift+I (`input.key` ohne Groß/Klein, `keyDown`), im bestehenden `before-input-event`-Handler; `ev.preventDefault()`.
- Ziel: Kommt die Taste aus einer Tab-Ansicht oder einem Popup-Fenster eines Tabs → deren WebContents; kommt sie aus der Oberfläche → WebContents des aktiven Tabs; kein aktiver Tab (oder ruhender Kunde) → nichts. Alles andere (DevTools-Fenster selbst, unbekannte WebContents) → nichts.
- Umschalten: offen → `closeDevTools()`, sonst `openDevTools({ mode: 'detach' })`.
- Gilt im Paket und beim Entwickeln (kein Schalter).
- Testhaken (nur bei `KB_TESTSEED=1`, wie bestehende Haken): `devtoolsOffen(tabId)` → `isDevToolsOpened()`, und ein Haken, der das Kürzel auslöst (z. B. `sendInputEvent` an UI- bzw. Tab-WebContents).
- E2E (RED zuerst): F12 aus der Oberfläche → DevTools des aktiven Tabs offen, Oberfläche ohne DevTools; noch einmal → zu; Cmd+Opt+I/Ctrl+Shift+I je nach Plattform; ohne Tab → nichts, kein Fehler; zweiter Tab aktiv → dessen DevTools.
- Nach dem Test DevTools schließen (keine offenen Fenster im Lauf). Volle Suite `npm run e2e` muss grün bleiben.
- `docs/google-frei.md`: einen Satz ergänzen, dass DevTools-Netzverkehr im nächsten Mitschnitt mit geprüft wird (TODO-Zeile steht).
- Commit `feat(devtools): DevTools für den aktiven Tab (D-7)`

### Task 3: Planung

- `planning/TODO.md`: D-7, D-8 abhaken mit Verweis auf diesen Plan; Q-6/Q-7/D-7/D-8 stehen schon. Commit `docs(planung): DevTools und Token-Schutz umgesetzt (D-7, D-8)`.
