# Kunden-Browser: Entwürfe des Hauptfensters

Datei: `hauptfenster.html`, Varianten über `#A`, `#B`, `#C` (Umschalter oben). Alle Daten und Seiteninhalte sind erfunden; Zustand (Kunde, Tabs, Ruhen) gilt über alle drei Varianten.

## A: Seitenleiste mit Baum
- Idee: Kunden und Anwender als Baum links, Tabs des gewählten Kunden oben wie gewohnt; Kundenfarbe als Streifen am Fensterrand, an der Tab-Oberkante und im Adress-Chip.
- Abweichung von Chrome/Edge: feste Seitenleiste mit Kunde → Anwender; die Tab-Leiste zeigt nur den gewählten Kunden; ruhende Kunden stehen gestrichelt in einem eigenen Abschnitt.
- Stärken: sofort vertraut, alles auf einen Blick (Anzahl Tabs je Anwender), Ruhen je Kunde direkt in der Liste.
- Schwächen: braucht 276 px Breite; zwei Anwender gleichzeitig sehen geht nur durch Wechseln.

## B: Kundenleiste und Tab-Gruppen
- Idee: Kunden als schmale Leiste links (wie Arbeitsbereiche in Slack), Anwender als farbige Tab-Gruppen in Tönen der Kundenfarbe, ein Farbband mit Kundenname und Schaltern über den Tabs.
- Abweichung: Kunde ist ein Raum, nicht ein Eintrag; Tab-Gruppen sind fest je Anwender statt frei wählbar; Wegwerf-Tabs bilden eine gestrichelte Gruppe.
- Stärken: schmal, sehr starke Kundenfarbe (Verwechslung kaum möglich), dunkle Fläche hebt die Gruppen hervor.
- Schwächen: viele Anwender füllen die Tab-Leiste; Ruhen nur für den gewählten Kunden (Schalter im Band).

## C: Ansichten nebeneinander
- Idee: Kernfall zuerst: zwei Anwender desselben Kunden Seite an Seite, jede Ansicht mit eigener Kopfzeile, eigenen Tabs und eigener Adressleiste; Kunden als Reihe oben.
- Abweichung: es gibt kein gemeinsames Tab-Band; das Fenster ist ein Arbeitsplatz mit bis zu drei Ansichten, nicht eine Seite mit Tabs.
- Stärken: Rechte vergleichen (Admin gegen Testbenutzer) ohne Fensterwechsel; Anwender je Ansicht eindeutig.
- Schwächen: kleinere Seitenfläche je Ansicht; für Einzelaufgaben unnötig breit, ein Ansichtswechsel kostet einen Klick mehr.

## Bedienung (in allen Varianten)
Kunde wechseln, Ruhen/Fortsetzen, neuer Tab für Anwender (+), Wegwerf-Tab, Anwender anlegen (Dialog), Tab schließen. Ruhen verwirft Wegwerf-Tabs, die übrigen Tabs bleiben als entladene Liste.

## Wahl und Prüfung (09.12.2026)
- Frank hat **Variante A** gewählt (siehe Konzept, Abschnitt 9), mit einklappbarer Seitenleiste: Schalter « oben in der Leiste; eingeklappt bleibt eine 56 px breite Leiste mit den Kundenkürzeln in Kundenfarbe.
- Bildprüfung mit Playwright bei 1440 × 900 px über einen lokalen Server: Die Klasse `rest` des Ruhe-Panels griff auch auf die ruhenden Kunden in der Liste (ruhende Kachel 580 px hoch, in allen drei Varianten); das Panel heißt jetzt `restpanel`. In B scrollt die volle Tab-Leiste jetzt waagerecht, statt rechts abzuschneiden.
