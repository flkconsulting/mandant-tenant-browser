# Anmeldedaten je Anwender – Konzept

Stand: 10.12.2026 · Status: **Freigegeben** (Frank 10.12.2026: „freigegeben, bitte Plan schreiben“)
Ticket: T-1 · Entscheidungen: D-11 (Q-10: B), D-12 (Q-11: A), D-13 (Q-12: A), D-14 (Q-13: A)
Grundlage: Gespräch mit Frank vom 10.12.2026. Festlegungen, die nicht von Frank stammen, sind als **Annahme (Claude)** markiert.

## 1. Zweck und Warum

Viele Seiten melden Frank nach einer Zeit ohne Aktivität ab und merken sich die Anmeldedaten nicht; dann verlangen sie eine vollständige neue Anmeldung. Frank will Anmeldename und Passwort je Anwender im MTB hinterlegen und per Klick in die Anmeldeseite einsetzen, ohne sie jedes Mal zu tippen oder anderswo nachzuschlagen.

Frank arbeitet mit demselben Anmeldenamen auf verschiedenen Seiten, oft mit unterschiedlichen Passwörtern (Frank: „B, kommt öfter vor“).

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Je Anwender: ein Anmeldename, ein Standard-Passwort und beliebig viele abweichende Passwörter je Seite.
- Zwei Aktionen am Anwender: „Anmeldename einsetzen“ und „Passwort einsetzen“, nur auf Klick.
- Das Passwort für die Seite wird automatisch gewählt; sonst das Standard-Passwort.

**Nicht-Ziele**
- Kein automatisches Ausfüllen, kein automatisches Absenden (Frank: „Es soll kein automatisches Ausfüllen … geben“).
- Keine abweichenden Anmeldenamen je Seite. **Annahme (Claude):** Frank nannte nur abweichende Passwörter.
- Keine Einmal-Codes (TOTP), kein Passwort-Generator, kein Import aus anderen Passwortmanagern.
- Keine Anmeldedaten im Wegwerf-Tab.

**Anti-Ziele**
- Ein Passwort landet in einem Feld, das kein Passwortfeld ist (D-12).
- Ein Passwort gelangt zu einem anderen Anwender, Kunden oder einer fremden Seite (auch nicht über einen eingebetteten Rahmen).
- Anmeldedaten erscheinen im Export, in Logs, Fehlermeldungen, im Fehlerindex oder im Oberflächen-Stand. (Der Dialog bekommt sie gezielt, siehe 7.3; das ist kein Oberflächen-Stand.)
- Ältere Zustandsdateien oder Exportdateien lassen sich nach dem Update nicht mehr lesen.

## 3. Randbedingungen

- Harte Grenze aus `AGENTS.md`: gespeicherte Anmeldedaten nie loggen, nie in Fehlermeldungen; Trennung je Anwender bleibt (D-11 regelt die Ausnahme).
- Der Zustand liegt verschlüsselt mit `safeStorage` in `zustand.bin` (`src/main/store.ts`); das genügt als Ablage (D-11).
- Die Oberfläche bekommt bei jeder Änderung den ganzen Stand (`stand()` in `src/main/main.ts`, Typ `OberflaechenStand` in `src/shared/api.ts`); er enthält heute die vollständigen `Kunde`-Objekte samt Anwendern.
- Der Export (`exportieren` in `src/main/austausch.ts`) übernimmt Anwenderfelder einzeln; neue Felder kommen nur hinein, wenn man sie ausdrücklich ergänzt.
- Die Tab-Seite ist ein `WebContentsView` über dem Fenster; HTML der Oberfläche kann nicht darüber zeichnen. Aufklapper und Rückmeldung müssen deshalb innerhalb der Seitenleiste bleiben oder ein natives Menü sein; Dialoge blenden die Seite wie bisher aus.
- Tab-Preload (`src/preload/tab-preload.ts`) läuft mit `contextIsolation`, `sandbox` und `nodeIntegrationInSubFrames: true`, also auch in eingebetteten Rahmen, in einer von der Seite abgeschirmten Welt.

## 4. Lösungswege

**Bedienung** (klickbare Entwürfe: `docs/superpowers/specs/2026-12-10-mtb-anmeldedaten-entwuerfe/anmeldedaten.html`)

| Weg | Kern | Bewertung |
| --- | --- | --- |
| A Mini-Knöpfe | zwei kleine Knöpfe in der Anwenderzeile, Dialog erweitert | nah am Haus |
| B Karte | Karte unter dem aktiven Anwender, Bearbeiten als Schubfach | Quelle sichtbar, aber breitere Leiste |
| **C Schlüssel mit Aufklapper** | ein Schlüssel-Knopf je Anwender öffnet ein kleines Menü mit beiden Aktionen; Dialog mit Reitern | **gewählt** |

**Gewählt: C** – Frank 10.12.: „C“. Übernommen werden Schlüssel-Knopf, Aufklapper, Rückmeldung und Dialog mit Reitern; die Kunden-Karten mit Kopfzeile aus dem Entwurf gehören nicht zu T-1, die Seitenleiste bleibt sonst wie heute. **Annahme (Claude).**

**Technik**

| Weg | Kern | Bewertung |
| --- | --- | --- |
| **Hauptprozess setzt ein** | Hauptprozess prüft das Feld über den Tab-Preload und tippt den Text in den Tab | **gewählt** (Frank 10.12.: „ja, schreib das Konzept“) |
| Zwischenablage | Passwort in die Zwischenablage, Frank fügt ein | Passwort für andere Programme lesbar und im Verlauf |
| Oberfläche setzt ein | Seitenleiste kennt die Passwörter und schickt sie in den Tab | Passwörter liefen im ganzen Stand mit; widerspricht D-11 |

## 5. Datenmodell

`src/shared/model.ts`, am `Anwender`:

```ts
export interface SeitenPasswort {
  host: string;     // klein geschrieben, ohne Schema, Pfad, Port
  passwort: string;
}

export interface Anmeldedaten {
  anmeldename: string;       // leer = keiner hinterlegt
  passwort: string;          // Standard-Passwort, leer = keins
  seiten: SeitenPasswort[];  // abweichende Passwörter
}

// Anwender bekommt:
anmeldedaten?: Anmeldedaten; // fehlt = nichts hinterlegt
```

- Optional, damit ältere Zustandsdateien ohne Umbau gelesen werden; `istZustand` in `store.ts` akzeptiert das Feld, prüft es aber, wenn vorhanden.
- **Annahme (Claude):** Grenzen 200 Zeichen Anmeldename, 500 Zeichen je Passwort, 50 Seiten je Anwender; `host` je Anwender eindeutig.
- Eingabe für die Seite: Frank darf eine Adresse oder einen Host eintippen; gespeichert wird der Host (Kleinschreibung, IDN in Punycode wie `new URL()`).
- Anwender löschen löscht seine Anmeldedaten mit.

## 6. Bedienung (Variante C)

**Schlüssel-Knopf**
- Jede Anwenderzeile bekommt einen Schlüssel-Knopf (neben `+ ✎ ×`). **Annahme (Claude):** wie die übrigen Mini-Knöpfe bei Hover sichtbar, bei hinterlegten Anmeldedaten immer sichtbar.
- Klick öffnet einen Aufklapper mit zwei Einträgen: „Anmeldename einsetzen“, „Passwort einsetzen“, darunter eine Zielzeile (z. B. „Ziel: Passwortfeld auf portal.contoso-partner.com · Seiten-Passwort“). Ohne hinterlegte Daten steht stattdessen „Anmeldedaten hinterlegen …“ (öffnet den Dialog auf dem Reiter Anmeldedaten).
- Der Aufklapper bleibt offen, bis man daneben klickt, damit Frank zwischen Name und Passwort ins nächste Feld der Seite klicken kann. Er muss innerhalb der Seitenleiste bleiben (siehe 3); geht das nicht, wird er ein natives Menü wie das Favoritenmenü (`src/main/favoritenmenue.ts`) und schließt sich nach jedem Klick. **Annahme (Claude).**
- Der Schlüssel-Knopf eines Anwenders, dessen Tab nicht aktiv ist, setzt nichts ein: Meldung „Der aktive Tab gehört zu …“. Im Wegwerf-Tab gibt es keinen Schlüssel.

**Rückmeldung**
- Jede Aktion meldet kurz das Ergebnis: eingesetzt (mit Quelle „Standard-Passwort“ oder „Seiten-Passwort für <host>“) oder warum nicht (kein Feld ausgewählt, falsches Feld nach D-12, nichts hinterlegt, anderer Anwender). Nie den eingesetzten Wert.
- Anzeige über den bestehenden Hinweis (`hinweisZeigen`) oder eine Einblendung in der Seitenleiste, nicht über der Seite (siehe 3). **Annahme (Claude).**

**Dialog**
- Der Anwender-Dialog (Anlegen und Ändern) bekommt zwei Reiter: „Anwender“ (Name, Kürzel, Start-Adresse wie heute) und „Anmeldedaten (Anzahl)“.
- Reiter Anmeldedaten: Anmeldename; Standard-Passwort verdeckt mit Augen-Symbol (D-11); Liste „Seite → Passwort“ mit Hinzufügen und Entfernen, jedes Passwort verdeckt mit eigenem Auge.
- Abbrechen verwirft alle Änderungen beider Reiter; Speichern speichert beide.

## 7. Sicherheit und Datenfluss

1. **Ablage:** nur im Hauptprozess, im `AppZustand`, verschlüsselt in `zustand.bin`.
2. **Oberflächen-Stand:** `stand()` entfernt `anmeldedaten` aus jedem Anwender und liefert stattdessen nur, ob etwas hinterlegt ist und wie viele Seiten (z. B. `anmeldung: { name: boolean; passwort: boolean; seiten: number }`). Ein Test stellt sicher, dass kein Passwort im Stand steht.
3. **Dialog:** Beim Öffnen von „Ändern“ fragt die Oberfläche die Anmeldedaten genau dieses Anwenders einmal gezielt ab (neue Anfrage mit Antwort; `ipcMain.handle` gibt es in `src/main/ipc.ts:137` schon, nötig sind Erweiterungen in Preload und `src/shared/api.ts`). Die Werte leben nur im offenen Dialog und werden beim Schließen verworfen; das Auge schaltet nur die Anzeige um, ohne neue Abfrage. **Annahme (Claude).** Gespeichert wird über einen neuen Befehl, der die Anmeldedaten vollständig ersetzt; er wird nur gesendet, wenn der Reiter Anmeldedaten geändert wurde. Schlug die Abfrage fehl, ist der Reiter gesperrt und es wird nichts gesendet, damit nichts unbemerkt gelöscht wird. **Annahme (Claude).** Beide nehmen nur Anfragen von der eigenen Oberfläche an (wie `ipc.ts` heute). Befehle mit Anmeldedaten werden nie geloggt, auch nicht im Fehlerfall.
4. **Einsetzen** (D-12):
   1. Ziel bestimmen (D-13): War zuletzt ein Pop-up-Fenster benutzt, das zu einem Tab dieses Anwenders gehört (`popupTab` in `src/main/tabs.ts`), ist es das Ziel; sonst der aktive Tab. Gehört das Ziel nicht zu diesem Anwender oder ist es ein Wegwerf-Tab bzw. dessen Pop-up: abbrechen.
   2. Er bestimmt den fokussierten Rahmen (`webContents.focusedFrame`) und fragt im Tab-Preload dieses Rahmens nach dem fokussierten Feld (Nachricht an genau diesen Rahmen; die Antwort zählt nur, wenn sie aus demselben Rahmen kommt und eine einmalige Kennung der Anfrage trägt). Der Tab-Preload bekommt dafür einen Empfänger, der der Seite nicht zugänglich ist; die Abweisung anderer Tab-Nachrichten in `ipc.ts` bleibt. **Annahme (Claude):** kein eigener D-Eintrag, weil D-12 die Prüfung in der abgeschirmten Umgebung bereits festlegt und kein Datenaustausch zwischen Anwendern entsteht. Der Preload prüft in seiner abgeschirmten Welt `document.activeElement` (auch in offenen Shadow-Roots) und antwortet nur mit Feldart (`password`, `text`, `email`, sonstiges oder keins) und dem Host des Rahmens. Kein Wert geht dabei an den Preload.
   3. Regel nach D-12: Passwort nur bei `password`; Anmeldename nur bei `text` oder `email`; sonst Meldung, nichts eingesetzt. Meldung beim Passwort: „Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.“ **Annahme (Claude).**
   4. Passwort-Wahl nach dem Host des Rahmens (nicht des Tabs): Seiten-Passwort mit genau diesem Host, sonst Standard-Passwort. Genaue Übereinstimmung, kein www, keine Subdomänen (D-14). Rahmen ohne http(s)-Adresse (about:blank, srcdoc, blob): Host aus `WebFrameMain.origin`; ohne erkennbare Herkunft kein Passwort (D-16).
   5. Einsetzen mit `webContents.insertText` in den Tab; vorher stellt der Hauptprozess sicher, dass derselbe Rahmen noch fokussiert ist. Der Tab darf dafür fokussiert werden (`webContents.focus()`); der Aufklapper bleibt trotzdem offen, bis Frank in der Seitenleiste daneben klickt. **Annahme (Claude).** Erste Aufgabe des Plans ist eine kurze Probe dazu; klappt das Einsetzen so nicht, wird der Aufklapper ein natives Menü (siehe 6).
5. **Export und Import:** Anmeldedaten werden nie exportiert; der Import legt keine an. Ein Test prüft den Export.
6. **Fehlerindex, Logs, Tests:** keine echten Passwörter; Testdaten sind erfunden.

## 8. Speichern, Export, Import

- `zustand.bin`: neues optionales Feld, keine Formatversion nötig. Ältere Dateien laden ohne Änderung.
- Export-Format bleibt Version 1, ohne Anmeldedaten.

## 9. Tests

- **Unit:** Modellfunktionen (Setzen, Grenzen, Host-Normalisierung, Eindeutigkeit), Passwort-Wahl nach Host, `stand()` ohne Passwörter, Export ohne Anmeldedaten, Laden alter Zustände, Validierung in `istZustand`.
- **E2E** (lokale Testseiten, keine echten Seiten): Passwort ins Passwortfeld; Ablehnung im Textfeld; Anmeldename nicht ins Passwortfeld; Seiten-Passwort für passenden Host; Rahmen von anderer Adresse bekommt das Passwort seines eigenen Hosts bzw. das Standard-Passwort; anderer Anwender und Wegwerf-Tab setzen nichts ein; Pop-up eines Tabs dieses Anwenders bekommt den Text, Pop-up eines anderen Anwenders nicht (D-13); `www.`-Variante bekommt das Standard-Passwort (D-14); Dialog mit Reitern und Auge; nach Neustart noch da.

## 10. Doku

- `docs/bedienung.md`: Abschnitt Anmeldedaten (hinterlegen, einsetzen, Regeln nach D-12, Grenzen).
- `planning/TODO.md`: Zeile für T-1.

## 11. Dem Umsetzer überlassen

- Aufbau des Anfrage-Kanals und der Preload-Nachricht (Namen, Typen).
- Gestaltung im Detail nach dem freigegebenen Entwurf.

Approved draft: `docs/superpowers/specs/2026-12-10-mtb-anmeldedaten-entwuerfe/anmeldedaten.html#C`
