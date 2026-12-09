# Favoritenleiste: Umbenennen und Ordner – Konzept

Stand: 09.12.2026 · Status: **Freigegeben** von Frank am 09.12.2026 („Freigegeben, schreib den Umsetzungsplan“)
Grundlage: Gespräch mit Frank vom 09.12.2026. Festlegungen, die nicht von Frank stammen, sind als **Annahme (Claude)** markiert.

## 1. Zweck und Warum

Die Favoritenleiste eines Anwenders (D-6) wird zu voll. Frank will Favoriten gruppieren, zum Beispiel nach **Test** und **Prod**, und Einträge umbenennen können, statt immer den Seitentitel zu behalten.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Ordner in der Favoritenleiste je Anwender anlegen, umbenennen, entfernen.
- Beim Setzen eines Favoriten gleich Namen und Ordner wählen.
- Vorhandene Favoriten und Ordner umbenennen, Favoriten verschieben und entfernen.

**Nicht-Ziele**
- Keine Unterordner (eine Ebene). **Annahme (Claude):** reicht für Test/Prod.
- Kein Ziehen mit der Maus, keine freie Sortierung (kann später kommen).
- Keine Favoriten über Anwender oder Kunden hinweg (D-6 bleibt).

**Anti-Ziele**
- Bestehende Favoriten oder ältere Exportdateien gehen beim Umstieg verloren.
- Die Token-Prüfung (D-8) lässt sich über Umbenennen oder Import umgehen.

## 3. Randbedingungen

- Grenze 50 Favoriten je Anwender (D-6) gilt weiter und zählt alle Favoriten, auch die in Ordnern.
- Die Tab-Seite ist ein `WebContentsView` über dem Fenster; HTML der Oberfläche kann nicht darüber zeichnen. Bestehende Dialoge (`src/renderer/dialoge.ts`) blenden die Seite deshalb aus, solange sie offen sind.
- Export/Import der Kundenliste (`src/main/austausch.ts`, Format Version 1) muss ältere Dateien weiter lesen.

## 4. Lösungswege

| Weg | Kern | Bewertung |
| --- | --- | --- |
| **A Fenster beim Stern + Menü am Chip** | Stern öffnet Fenster mit Name und Ordner; Rechtsklick auf Chip/Ordner: Umbenennen, Verschieben nach …, Entfernen | **gewählt** |
| B Ziehen mit der Maus | Chips auf Ordner ziehen, Doppelklick zum Umbenennen | am natürlichsten, aber größter Aufwand, schwer zu testen |
| C Nur Menü am Chip | Stern speichert wie heute in die Leiste, Einsortieren danach | kleinster Aufwand, zwei Schritte je Favorit |

**Gewählt: A** – Frank 09.12.: „A, wie empfohlen“. Grund der Empfehlung: richtig einsortiert schon beim Speichern; das Menü braucht es fürs Umbenennen ohnehin.

## 5. Datenmodell

```text
Favorit    titel, url, ordner? (Name des Ordners; fehlt = direkt in der Leiste)
Anwender   … favoriten: Favorit[], favoritenOrdner: string[]   (Reihenfolge der Ordner)
```

**Annahme (Claude):** Ordner werden über ihren Namen angesprochen, nicht über eine Id. Namen sind je Anwender eindeutig (Groß-/Kleinschreibung egal), höchstens 40 Zeichen, nicht leer. Umbenennen eines Ordners ändert das Feld `ordner` aller seiner Favoriten. `favoritenOrdner` führt auch leere Ordner.

Regeln
- Ein Favorit mit `ordner`, der nicht in `favoritenOrdner` steht (beschädigte oder fremde Datei), wird beim Laden/Import in die Leiste gelegt.
- Höchstens 20 Ordner je Anwender. **Annahme (Claude).**
- Favoritentitel weiter höchstens 200 Zeichen; leer = Host der Adresse (wie heute).
- Eine Adresse ist je Anwender weiterhin nur einmal Favorit, egal in welchem Ordner.

## 6. Bedienung

Leiste (nur wenn der Anwender Favoriten oder Ordner hat; nie im Wegwerf-Tab):

```text
[Test ▾]  [Prod ▾]   Admin-Center   Entra
```

**Annahme (Claude):** Ordner stehen links in ihrer Reihenfolge, lose Favoriten danach in ihrer Reihenfolge; das „×“ am Chip entfällt (Entfernen über das Menü).

- **Ordner öffnen:** Klick auf den Ordner zeigt ein natives Menü (Electron `Menu.popup`) mit seinen Favoriten; Klick lädt im aktiven Tab. Leerer Ordner: ein ausgegrauter Eintrag „(leer)“. **Annahme (Claude):** natives Menü, weil es über der Tab-Seite liegt, ohne sie auszublenden.
- **Stern ☆ (Seite ist noch kein Favorit):** öffnet das Fenster „Favorit setzen“: Name (vorbelegt mit dem Seitentitel), Ordner (Auswahl: „Leiste“, vorhandene Ordner, „Neuer Ordner …“ mit Namensfeld). Speichern / Abbrechen. Gleiches Muster wie die bestehenden Dialoge.
- **Stern ★ (Seite ist Favorit):** öffnet dasselbe Fenster mit den aktuellen Werten und zusätzlich „Entfernen“. **Annahme (Claude):** heute entfernt ★ sofort; ein versehentlicher Klick löscht dann nicht mehr.
- **Rechtsklick auf einen Favoriten** (in der Leiste oder im Ordnermenü): natives Menü „Umbenennen …“, „Verschieben nach ›“ (Leiste, Ordner …), „Entfernen“.
- **Rechtsklick auf einen Ordner:** „Umbenennen …“, „Neuer Ordner …“, „Ordner entfernen“. **Annahme (Claude):** Entfernen eines Ordners legt seine Favoriten in die Leiste, es geht nichts verloren; keine Rückfrage.
- **Rechtsklick auf freie Fläche der Leiste:** „Neuer Ordner …“.
- „Umbenennen …“ und „Neuer Ordner …“ öffnen ein kleines Fenster mit einem Namensfeld (Dialog-Muster wie oben).
- Hinweise wie heute: „Höchstens 50 Favoriten“, „Diese Seite lässt sich nicht als Favorit speichern“; neu „Höchstens 20 Ordner“, „Diesen Ordner gibt es schon“.

## 7. Sicherheit und Datenfluss

- Wie heute stammen Adresse und Seitentitel beim Setzen aus dem Tab-Zustand im Hauptprozess, nicht aus dem Befehl; der Befehl bringt nur Tab-Id, Name und Ordner.
- Alle neuen Befehle werden in `src/main/ipc.ts` geprüft (Typen, Längen); Name und Ordner werden im Hauptprozess bereinigt.
- Umbenennen ändert nur den Titel, nie die Adresse; D-8 bleibt unberührt.

## 8. Speichern, Export, Import

- Store: `favoritenOrdner` fehlt in Altständen → `[]`; Favoriten ohne `ordner` liegen in der Leiste. Kein Versionssprung nötig. **Annahme (Claude).**
- Export bleibt `version: 1`; Anwender bekommen `favoritenOrdner`, Favoriten optional `ordner`. Ältere App-Fassungen lesen solche Dateien weiter (sie ignorieren die neuen Felder, Favoriten landen flach in der Leiste).
- Import bereinigt Ordner (Länge, Doppelte, höchstens 20) und Favoriten wie in Abschnitt 5.

## 9. Tests

- Unit: Modellfunktionen (setzen mit Ordner, umbenennen, verschieben, Ordner anlegen/umbenennen/entfernen, Grenzen, Doppelte), Store-Altstand, Export/Import alt und neu, IPC-Prüfung der neuen Befehle.
- E2E (`tests/e2e/favoriten.spec.ts` erweitern): Favorit über das Fenster in einen neuen Ordner setzen, Ordner erscheint in der Leiste, Neustart behält beides. Native Menüs sind in Playwright nicht bedienbar; ihre Aktionen werden über die Befehle getestet.

## 10. Doku

`docs/bedienung.md` Abschnitt 6 „Favoriten“ neu fassen.

## 11. Festlegungen aus der Umsetzer-Prüfung

Alle **Annahme (Claude)**, aus Fragen eines Prüfers, der das Konzept ohne Rückfrage planen sollte:

1. **Menüs baut der Hauptprozess** aus seinem eigenen Zustand. Die Oberfläche meldet nur „Menü für Favorit/Ordner/Leiste“ mit Anwender-Id und Adresse bzw. Ordnername; die gewählte Aktion führt der Hauptprozess direkt aus. Braucht eine Aktion einen Namen („Umbenennen …“, „Neuer Ordner …“), schickt der Hauptprozess der Oberfläche die Aufforderung, das Namensfenster zu öffnen; das Ergebnis kommt als Befehl zurück.
2. **Umbenennen nur in der Schreibweise** („test“ → „Test“) ist erlaubt.
3. **Verschieben hängt an:** Ein Favorit, der in einen Ordner oder zurück in die Leiste wandert, steht dort am Ende.
4. **Der Befehl `favoritUmschalten` wird ersetzt** durch einen Befehl „Favorit setzen“ (Tab-Id, Name, Ordner): Ist die Adresse noch kein Favorit, wird sie angehängt; ist sie es schon, werden Name und Ordner an Ort und Stelle geändert. Entfernen läuft über `favoritEntfernen`. Keine Altaufrufer außerhalb von Oberfläche und Tests.
5. **Grenzen beim Import:** Ordner über 20 entfallen; ihre Favoriten landen in der Leiste. Favoriten über 50 entfallen wie heute. Verschieben ändert die Anzahl nicht.
6. **Titel bleiben freier Text.** D-8 gilt für Adressen; dass Umbenennen die Adresse nie ändert, genügt.
7. **Leiste bleibt einzeilig** und scrollt waagerecht wie heute (`overflow-x: auto` in `src/renderer/styles.css`).

## 12. Dem Umsetzer überlassen

Namen der Befehle und Funktionen, Aufteilung in Dateien, Stil des Fensters im bestehenden Dialog-Muster, genaue Texte der Menüpunkte im Rahmen von Abschnitt 6.
