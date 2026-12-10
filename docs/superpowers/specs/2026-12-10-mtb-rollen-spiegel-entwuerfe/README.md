# MTB: Entwürfe Rollen-Spiegel (T-2)

Datei: `spiegel.html`, Varianten über `#A`, `#B`, `#C` (Umschalter oben, „Zurücksetzen“ rechts). Alle Daten erfunden (Kunde Nordwind GmbH, Anwender Admin Meier, Mitarbeiter Kaya, Gast Berg, Projektleitung Weiss; Hosts `*.beispiel.test`). Es sind Entwürfe, keine Entscheidung.

## Gemeinsames Verhalten (in allen Varianten klickbar)
- Spiegel = eigener Tab in der Tab-Leiste mit Kundenfarbe und den Kürzeln aller Beteiligten (Schließen mit ×).
- Start im normalen Tab (Admin) über „Spiegeln mit …“; die aktuelle Adresse wird übernommen. Vorher in der Seite klicken ändert die Startadresse.
- 2 bis 4 Spalten, nur Anwender desselben Kunden; „Spalte hinzufügen“ und × je Spalte (mindestens 2).
- Spaltenkopf mit Kürzel, Farbe und Schalter „läuft mit / angehalten“.
- Link in einer laufenden Spalte (Menü der Seite oder Dokumentname): alle mitlaufenden Spalten laden dieselbe Adresse. Angehaltene Spalte lädt allein; beim Wiedereinschalten lädt sie die gemeinsame Adresse.
- Testfälle: „Finanzen“ (Gast: Zugriff verweigert), „Websiteeinstellungen“ (nur Admin), „Sitzung erneuern“ unten auf der Seite (Weiterleitung auf `login.beispiel.test`, nur diese Spalte; „Weiter“ geht zurück), Spalte anhalten und navigieren.
- Geteilt wird nur die Adresse, nichts sonst. Rückmeldung in der gelben Hinweisleiste (Hausstil).

## A: Spalten im Hausstil
- Idee: gleich breite Spalten nebeneinander; Kopf weiß mit Farbbalken oben in Anwenderfarbe, Schalter und × rechts, Adresszeile darunter. Start über Aufklapper in der Werkzeugleiste (Häkchen je Anwender).
- Abweichung vom Hausstil: Anwenderfarben statt nur Kundenfarbe; gestrichelter, schraffierter Kopf bei „angehalten“ (angelehnt an gestrichelte Wegwerf-Tabs).
- Stärken: kleinste Änderung, vertraut, Seiten alle gleich groß und direkt vergleichbar.
- Schwächen: Abweichungen (verweigert, andere Adresse) erkennt man nur durch Hinsehen; bei 4 Spalten wird jede Seite schmal.

## B: Vergleich mit Abweichungsband
- Idee: Farbiger Spaltenkopf in Vollfarbe mit Rollenname, darunter ein Band „Gleiche Seite / Zugriff verweigert / Andere Adresse“; abweichende Spalten bekommen einen farbigen Rahmen. Dunkle Leiste oben zeigt die gemeinsame Adresse und die Zählung. Start über Dialog mit großen Auswahlzeilen.
- Abweichung: dunkle Leiste, Vollfarb-Köpfe, Statusband, Modaldialog statt Aufklapper.
- Stärken: Zweck des Spiegels (Rechte vergleichen) springt sofort ins Auge; Weiterleitungen und angehaltene Spalten sind als Abweichung sichtbar.
- Schwächen: lauter, mehr Farbe im Fenster; Statuslogik (was zählt als Abweichung) muss gebaut und erklärt werden; vertikaler Platz für Band und Leiste.

## C: Fokus und Streifen
- Idee: Eine Spalte groß (Fokus), die anderen als verkleinerte Vorschau-Streifen rechts; Klick auf einen Streifen holt ihn in den Fokus. Streifen tragen eine Marke bei Abweichung. Bedienen (Links, Schalter) nur im Fokus. Start über Aufklapper.
- Abweichung: ungleiche Spaltenbreiten, verkleinerte Vorschau, eigenes Bedienmuster.
- Stärken: gut lesbare große Seite auch bei 4 Anwendern; Überblick über alle Ergebnisse bleibt.
- Schwächen: kein Nebeneinander in voller Größe; Vorschau braucht ein zweites Rendern je Spalte (Aufwand, Leistung); angehaltene Spalte im Streifen nur durch Abdunkeln erkennbar.

## Offene Punkte
- Beim Wiedereinschalten lädt die Spalte die gemeinsame Adresse (Annahme, nicht entschieden).
- Eine angehaltene Spalte navigiert allein; ob das erlaubt sein soll, ist offen.
- Ein Spiegel je Kunde gleichzeitig (Entwurf: „Spiegeln mit …“ ist dann gesperrt); mehrere Spiegel sind offen.
- Die Spalten nutzen im echten Browser je einen Anwender-Tab mit eigener Sitzung; der Entwurf zeigt nur die Oberfläche.
