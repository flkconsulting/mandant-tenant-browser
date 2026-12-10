# MTB: Entwürfe Anmeldedaten je Anwender (T-1)

Datei: `anmeldedaten.html`, Varianten über `#A`, `#B`, `#C` (Umschalter oben). Alle Daten (Kunden, Anwender, Seiten, Passwörter) sind erfunden. Gemeinsame Vorgabe: Entscheidung D-11 in `planning/DECISIONS.md`.

**Gewählt: C** (Frank 10.12.2026: „C“; Konzept freigegeben am 10.12.2026). Die Kunden-Karten mit Kopfzeile gehören nicht zu T-1.

## Gemeinsames Verhalten (in allen Varianten klickbar)
- Fenster mit Seitenleiste (2 Kunden, 2-3 Anwender) und einem Tab mit fiktiver Anmeldeseite; Feld anklicken, dann „Anmeldename einsetzen“ oder „Passwort einsetzen“.
- Einsetzen nur auf Klick, nur ins fokussierte Feld, nur für den Anwender des aktiven Tabs. Der Passwort-Knopf nimmt das Seiten-Passwort passend zum Host des Tabs, sonst das Standard-Passwort; die Rückmeldung nennt die Quelle.
- Testfälle: Admin Meier im Tab „Partnerportal“ (Seiten-Passwort), Tab „Microsoft 365 Admin“ (Standard); Seitenhintergrund anklicken (kein Feld, Hinweis); Knopf eines anderen Anwenders (Hinweis, nichts eingesetzt); Wegwerf-Tab (nicht verfügbar); Leserechte Kaya hat noch keine Daten.
- Anwender-Dialog (Ändern): Anmeldename, Standard-Passwort mit Auge, Liste „Seite → Passwort“ mit Hinzufügen und Entfernen; „Speichern“ übernimmt in den Entwurf.

## A: Hausstil
- Idee: Mini-Knöpfe (Person, Schlüssel) in der Anwenderzeile neben ✎, wie bisher bei Hover; der Dialog „Anwender ändern“ bekommt den Abschnitt „Anmeldedaten“. Rückmeldung in der gelben Hinweisleiste unter der Werkzeugleiste.
- Abweichung vom Hausstil: nur zwei zusätzliche Mini-Knöpfe, Dialog auf 440 px verbreitert.
- Stärken: kleinste Änderung, vertraute Bedienung, jeder Anwender jederzeit erreichbar.
- Schwächen: Knöpfe nur bei Hover/aktiv sichtbar (Entdeckbarkeit), Symbole ohne Beschriftung; Knöpfe fremder Anwender sind klickbar und enden in einer Fehlermeldung; Zielfeld erst nach dem Klick erkennbar.

## B: Karte unter dem aktiven Anwender
- Idee: Der aktive Anwender klappt eine Karte auf: „Anmelden als …“, Zielzeile (welches Feld, welche Seite), zwei beschriftete Knöpfe mit Vorschau (Anmeldename, welches Passwort gilt), Rückmeldung in der Karte. Dunkle Leiste. Dialog als Schubfach von rechts mit abgesetztem Abschnitt „Anmeldedaten“.
- Abweichung: dunkle Seitenleiste, Aktionen nur beim aktiven Anwender (falscher Anwender ist ausgeschlossen), eigenes Dialogmuster (Schubfach statt Modaldialog).
- Stärken: Quelle des Passworts und Zielfeld vor dem Klick sichtbar, beschriftete Knöpfe, kein Fehlgriff auf fremde Anwender.
- Schwächen: Karte schiebt die Anwenderliste nach unten (bei vielen Anwendern Scrollen), breitere Leiste (292 px), neues Dialogmuster im Haus.

## C: Ein Schlüssel-Knopf mit Aufklapper
- Idee: Ein Schlüssel-Knopf je Anwender öffnet ein kleines Menü mit den zwei Aktionen und der Zielzeile; es bleibt offen, bis man daneben klickt (erst Name, dann Feld wechseln, dann Passwort). Rückmeldung als Hinweis am unteren Rand. Dialog mit Reitern „Anwender | Anmeldedaten (Anzahl)“.
- Abweichung: Kunden als Karten mit Kopfzeile, Menü statt Mini-Knöpfen, Reiter im Dialog.
- Stärken: Zeile bleibt ruhig, Aktionen beschriftet, Menü passt für weitere Aktionen später (zum Beispiel Code einsetzen), Reiter trennt Anmeldedaten sauber.
- Schwächen: ein Klick mehr je Einsetzen, Menü überdeckt links die Seite, Reiter-Dialog ist neu im Haus.

## Offene Punkte
- Entwurf prüft kein Speichern der Passwörter (Ablageort und Verschlüsselung sind nicht Teil dieser Entwürfe).
- Feldprüfung (D-12, Frank 10.12.: „Q-11: A“): Passwort nur in Passwortfelder, Anmeldename nie in ein Passwortfeld; sonst nichts einsetzen und Hinweis zeigen. Im Entwurf umgesetzt.
