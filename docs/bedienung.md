# Mandant-Tenant-Browser (MTB): Bedienung

Diese Anleitung beschreibt die Bedienung für Anwender. Installation und Paketierung: `docs/installation.md`. Hintergründe und Entscheidungen: `docs/superpowers/specs/2026-12-09-kunden-browser-design.md` und `planning/DECISIONS.md`.

Der MTB ist ein Chromium-basierter Browser für die Arbeit in mehreren Kunden-Tenants. Jeder Kunde hat einen streng getrennten Bereich, und auch innerhalb eines Kunden sind die Anwender voneinander getrennt. So lässt sich derselbe Tenant mit mehreren Konten gleichzeitig nutzen.

## 1. Begriffe und Trennung

| Begriff | Bedeutung |
| --- | --- |
| Kunde | Oberster Bereich, z. B. „Kunde Beispiel GmbH“. Hat einen Namen, ein Kürzel (höchstens 3 Zeichen), eine Farbe und optional einen eigenen Download-Ordner. |
| Anwender | Ein Konto innerhalb eines Kunden, z. B. „Testbenutzer Weber“. Hat einen Namen, ein Kürzel und optional eine Start-Adresse. Jeder Anwender hat eine eigene Anmeldung, eigene Cookies und einen eigenen Cache. |
| Tab | Eine geöffnete Seite. Gehört zu genau einem Anwender und teilt dessen Anmeldung. |
| Wegwerf-Tab | Tab ohne Anwender, nur für einen Kunden. Beginnt jedes Mal ohne Anmeldung und ohne gespeicherte Daten. Beim Schließen ist alles weg. Er wird beim Neustart nicht wiederhergestellt. |

Trennung:
- Anwender desselben Kunden sehen weder Anmeldung noch Daten voneinander.
- Kunden sehen nichts voneinander.
- Alle Tabs eines Anwenders teilen dessen Anmeldung; einmal anmelden genügt.
- Nach einem Neustart sind Kunden, Anwender, Tabs und Anmeldungen wieder da. Ausnahme: Wegwerf-Tabs.
- Ob eine Anmeldung noch gültig ist, entscheidet der jeweilige Dienst (z. B. Microsoft über die Token-Laufzeit).

Verwechslungsschutz: Die Farbe gehört zum Kunden, das Kürzel zum Anwender. Beides erscheint in Seitenleiste, Tab-Leiste und Adresszeile. Der Wegwerf-Tab trägt das Kürzel „W“.

## 2. Aufbau des Fensters

- Links die Seitenleiste mit dem Suchfeld und allen Kunden. Aufgeklappt ist nur der gewählte Kunde mit seinen Anwendern. Ganz unten links steht die Version des MTB (eingeklappt nur die Nummer).
- Oben die Tab-Leiste des gewählten Kunden. Jeder Tab zeigt das Kürzel des Anwenders, den Seitentitel und ein „×“ zum Schließen.
- Darunter die Adresszeile mit Zurück, Vor, Neu laden. Davor stehen Kunde und Anwender des aktiven Tabs als Markierungen.
- Unter der Adresszeile, falls der Anwender Favoriten hat: die Favoriten-Leiste.
- Darunter die Seite.
- Hinweise (z. B. „Keine Adresse“) erscheinen als Zeile über der Seite und lassen sich mit „×“ schließen.

### Seitenleiste: Übersicht und Suche

- Anwender stehen in zwei Zeilen: oben der Name, darunter die Domain (Teil nach dem „@“). Ohne „@“ im Namen steht dort der Host der Start-Adresse, falls es eine gibt.
- Die Zahl rechts nennt die offenen Tabs. Ein gelber Punkt zeigt, dass Anmeldedaten hinterlegt sind.
- Die Schaltflächen einer Zeile (z. B. „+“, „🔑“, „✎“, „×“, „Ruhen“) erscheinen, sobald der Mauszeiger auf der Zeile steht oder sie per Tabulatortaste erreicht werden.
- „Zuletzt benutzt“ zeigt ab sieben nicht ruhenden Kunden die letzten drei (ohne den gewählten). Maßgeblich ist der zuletzt angesehene Tab; Kunden ohne offenen Tab erscheinen dort nicht.
- Ruhende Kunden stehen unten im Abschnitt „Ruhend“, der sich per Klick auf- und zuklappen lässt.

Suchen: In das Feld oben tippen oder Cmd+K (Windows: Strg+K) drücken; das geht auch, wenn die Seite den Tastaturfokus hat, und klappt eine eingeklappte Leiste aus. Gesucht wird in Kundennamen und Anwendernamen samt Domain; mehrere Wörter lassen sich kombinieren (z. B. „max contoso“). Pfeiltasten wählen, die Eingabetaste oder ein Klick öffnet, „Esc“ schließt. Solange Treffer angezeigt werden, ist die Seite ausgeblendet.

- Treffer Kunde: wechselt zum Kunden.
- Treffer Anwender: wechselt zu dessen zuletzt angesehenem Tab; hat er keinen, öffnet sich ein neuer.
- Ruht der Kunde, wird er dabei fortgesetzt. Geladen wird nur der gewählte Tab.

Webseiten, die Cmd+K bzw. Strg+K selbst verwenden, bekommen das Kürzel im MTB nicht.

### Seitenleiste ein- und ausklappen

Der Schalter „«“ oben in der Leiste klappt sie ein, „»“ klappt sie aus. Eingeklappt bleibt eine schmale Leiste mit dem Kürzel jedes Kunden in dessen Farbe. Ruhende Kunden stehen unter einem Trennstrich. Ein Klick auf ein Kürzel wechselt den Kunden. Ein „+“ legt einen Kunden an. Anwender anlegen, ändern, löschen und Ruhen gibt es nur in der ausgeklappten Leiste; neue Tabs eingeklappt über das „+“ der Tab-Leiste. Der Zustand bleibt über den Neustart erhalten.

## 3. Kunden

Kunde anlegen: Seitenleiste, unten „Kunde anlegen“ (eingeklappt: „+“). Im Dialog Name, Kürzel und Farbe festlegen. Das Kürzel wird aus dem Namen vorgeschlagen und lässt sich überschreiben.

Kunde ändern: In der Zeile des Kunden „✎“. Es öffnet sich derselbe Dialog mit „Kunde ändern“. Änderbar sind Name, Kürzel, Farbe und Download-Ordner (siehe Abschnitt 8).

Kunde wählen: Klick auf die Zeile des Kunden (eingeklappt: auf das Kürzel).

Kunde löschen: In der Zeile des Kunden „×“. Der Bestätigungsdialog nennt, was verloren geht: Anmeldung, Cookies und Tabs aller Anwender. Löschen ist nicht umkehrbar. Der Download-Ordner des Kunden bleibt erhalten.

### Ruhen und Fortsetzen

Kunde ruhen lassen: In der Zeile des Kunden „Ruhen“. Alle Tabs des Kunden werden entladen und belegen keinen Speicher. Anmeldungen und Tab-Liste bleiben erhalten. Ruhende Kunden stehen im Abschnitt „Ruhend“ und zeigen, wie viele Tabs entladen sind.

Fortsetzen: „Fortsetzen“ in der Zeile oder im Hauptbereich des ruhenden Kunden. Die Tabs werden aus der Liste neu geladen.

### Tab-Schlaf

Auch bei aktiven Kunden werden Tabs entladen, die länger als 30 Minuten nicht angesehen wurden (außer dem aktiven Tab). Beim Anwählen laden sie wieder, mit Verlauf (Zurück/Vor), Scrollposition und eingegebenem Text (T-8). Passwortfelder bleiben leer, und Anwendungen, die ihre Eingaben selbst verwalten, können Text trotzdem verlieren. Dasselbe gilt beim Fortsetzen eines ruhenden Kunden. Der MTB merkt sich das nur im Arbeitsspeicher: Nach einem Neustart lädt nur die Adresse. Die Schwelle ist derzeit nicht in der Oberfläche einstellbar.

## 4. Anwender

Anwender anlegen: In der Seitenleiste beim gewählten Kunden „Anwender anlegen“. Im Dialog Name, Kürzel und optional eine Start-Adresse eingeben (z. B. `admin.microsoft.com`). Eine ungültige Start-Adresse wird beim Anlegen verworfen (Anwender wird ohne Start-Adresse angelegt); beim Ändern bricht sie mit dem Hinweis „Keine Adresse“ ab.

Anwender ändern (D-5): In der Zeile des Anwenders „✎“. Änderbar sind Name, Kürzel und Start-Adresse. Eine leere Start-Adresse entfernt sie.

Anwender löschen: In der Zeile des Anwenders „×“. Der Dialog nennt, dass Anmeldung, Cookies und Tabs verloren gehen. Das Löschen ist nicht umkehrbar.

Start-Adresse: Wird beim Öffnen eines neuen Tabs für den Anwender geladen. Ohne Start-Adresse öffnet der Tab eine leere Seite (`about:blank`).

## 5. Tabs und Adresszeile

Neuen Tab öffnen:
- In der Zeile des Anwenders „+“.
- Oder in der Tab-Leiste „+“ und im Menü „Neuer Tab für <Anwender>“ wählen.
- Wegwerf-Tab: in der Seitenleiste „Wegwerf-Tab öffnen“ oder im „+“-Menü der Tab-Leiste. Er startet auf `https://login.microsoftonline.com`.

Zum Anwender wechseln: Klick auf die Zeile des Anwenders. Es wird dessen zuletzt angesehener Tab gezeigt; hat er keinen, öffnet sich ein neuer.

Tab wechseln: Klick auf den Tab in der Tab-Leiste.

Tab schließen: „×“ am Tab.

Tab verschieben: Tab mit gedrückter Maustaste in der Tab-Leiste ziehen; eine blaue Linie zeigt, wo er landet. „Esc“ bricht ab. Die Tabs aller Anwender eines Kunden lassen sich mischen, und die Reihenfolge bleibt nach dem Neustart erhalten. Wegwerf-Tabs stehen immer rechts davon und lassen sich nur untereinander verschieben.

Rechtsklick auf einen Tab:
- „Tab duplizieren“ öffnet dieselbe Adresse direkt rechts daneben, für denselben Anwender (bei Wegwerf-Tabs: im selben Wegwerf-Bereich). Der Verlauf (Zurück/Vor) und Eingaben auf der Seite werden nicht übernommen.
- „Neuer Tab für <Anwender>“ öffnet einen Tab mit der Start-Adresse des Anwenders, zu dem der Tab gehört. Bei Wegwerf-Tabs heißt der Eintrag „Neuer Wegwerf-Tab“ und öffnet einen neuen, getrennten Wegwerf-Bereich.
- „In eigenem Fenster öffnen“ löst den Tab aus dem Hauptfenster heraus (siehe unten).

Tab in eigenem Fenster (T-13), z. B. zum Vergleichen auf zwei Monitoren:
- Die Seite zieht ohne Neuladen um, mit Anmeldung, Verlauf und Eingaben. Der Tab gehört weiter zum selben Anwender; an der Trennung der Kunden ändert sich nichts. Mehrere Fenster zugleich sind möglich, auch von verschiedenen Kunden.
- Oben im Fenster stehen Kunde (in Kundenfarbe) und Anwender, dazu Zurück, Vor, Neu laden und die Adresszeile. Das Hauptfenster lässt sich unabhängig davon bedienen, auch mit einem anderen Kunden.
- „Zurück ins Hauptfenster“ holt den Tab zurück und zeigt ihn dort. Schließt Du das Fenster (auch mit Cmd+W bzw. Strg+W), kehrt der Tab in die Tab-Leiste zurück; er geht nicht verloren.
- Solange das Fenster offen ist, schläft der Tab nicht ein. Ruht der Kunde oder wird er gelöscht, schließt sich das Fenster.
- Links, die einen neuen Tab öffnen, landen in der Tab-Leiste des Hauptfensters; ein Hinweis im Fenster sagt das. Downloads erscheinen in der Download-Anzeige des Hauptfensters.
- Nicht im eigenen Fenster: Suche auf der Seite (Cmd/Strg+F) und Favoriten. Nach einem Neustart stehen alle Tabs wieder im Hauptfenster.

Adresse eingeben: In die Adresszeile tippen, Eingabetaste. Regeln:
- Mit `http://` oder `https://` wird die Adresse unverändert verwendet.
- Ohne Schema muss die Eingabe einen Punkt enthalten und darf kein Leerzeichen haben; dann wird `https://` ergänzt.
- Andere Schemata (z. B. `file:`) und Eingaben ohne Punkt (z. B. Suchbegriffe) werden abgelehnt: Hinweis „Keine Adresse“. Es gibt keine Suche über die Adresszeile.

Links, die eine Seite in einem neuen Tab öffnen, erscheinen als neuer Tab desselben Anwenders (bei Wegwerf-Tabs: desselben Wegwerf-Bereichs). Öffnet eine Seite erst ein leeres Fenster und lädt dann die Adresse hinein (z. B. Office-Dokumente in SharePoint), bleibt es bei diesem einen Tab; schließt die Seite ihr Fenster wieder, verschwindet er. Pop-ups, für die eine Seite ausdrücklich ein eigenes Fenster verlangt (z. B. MFA bei der Anmeldung), öffnen sich in einem eigenen Fenster mit derselben Anmeldung; im Fenstertitel steht Kunde und Anwender-Kürzel.

Der MTB wird nicht als Standardbrowser registriert; Links aus anderen Programmen kommen hier nicht an.

Zoom (T-4): Cmd bzw. Strg mit „+“, „−“ und „0“, unter Windows auch Strg+Mausrad, von 50 bis 300 %. Der Zoom gilt nur für diesen Tab, auch wenn ein anderer Tab dieselbe Seite zeigt. Weicht er von 100 % ab, steht die Prozentzahl in der Adresszeile; ein Klick darauf setzt zurück. Die Stufe bleibt nach Tab-Schlaf, Ruhen und Neustart erhalten. Pop-ups zoomen für sich und beginnen immer mit 100 %.

Rechtsklick in der Seite (T-5): auf einem Link „Link in neuem Tab öffnen“ (gleicher Anwender) und „Link-Adresse kopieren“, auf einem Bild „Bild kopieren“ und „Bild sichern“ (Download-Ordner des Kunden), in einem Feld „Ausschneiden“, „Kopieren“, „Einfügen“, „Alles auswählen“, sonst „Zurück“, „Vor“, „Neu laden“, „Als PDF sichern“. Gilt auch in Pop-ups.

Auf der Seite suchen (T-7): Cmd bzw. Strg+F öffnet eine Suchzeile unter der Adresszeile mit Trefferzahl. Enter geht zum nächsten, Umschalt+Enter zum vorherigen Treffer, Esc schließt. Die Suche endet auch beim Wechsel von Tab oder Seite. Eigene Suchfunktionen einer Web-Anwendung auf derselben Taste haben Vorrang.

Laden und Fehler (T-9): Während eine Seite lädt, pulsiert das Kürzel im Tab, und aus „Neu laden“ wird „Laden abbrechen“. Kann eine Seite nicht geladen werden, stürzt sie ab oder reagiert sie nicht mehr, steht der Grund unter der Adresszeile mit „Neu laden“. Bei einer hängenden Seite beendet „Neu laden“ zuerst deren Prozess; nicht gespeicherte Eingaben gehen dabei verloren.

Als PDF sichern (T-10): Menü „Datei“ oder Rechtsklick auf eine freie Stelle. Das PDF (A4) landet unter dem Seitentitel im Download-Ordner des Kunden und erscheint in der Download-Anzeige; vorhandene Dateien werden nie überschrieben.

Speicherverbrauch (T-11): Menü „Ansicht“, „Speicherverbrauch der Tabs …“ listet Kunden und Tabs, die größten zuerst. Tabs mit dem Zusatz „gemeinsam“ teilen sich einen Prozess und zählen in der Summe nur einmal. Die Werte sind ungefähr. Speicher frei wird, wenn Du einen Kunden ruhen lässt.

## 6. Favoriten

Favoriten gehören zum Anwender (D-6), nicht zum Kunden. Sie erscheinen als Leiste unter der Adresszeile, sobald der aktive Anwender mindestens einen Favoriten oder einen Ordner hat. Im Wegwerf-Tab gibt es keine Favoriten-Leiste.

- Favorit setzen oder ändern: Stern „☆“/„★“ am Ende der Adresszeile öffnet das Fenster „Favorit“. Dort Name (Standard: Seitentitel, höchstens 200 Zeichen; leer = Host der Adresse) und Ordner wählen, dann „Speichern“. Bei einem vorhandenen Favoriten zeigt das Fenster dessen Name und Ordner und einen Knopf „Entfernen“.
- Neuer Ordner: im Fenster bei „Ordner“ „Neuer Ordner …“ wählen und den Namen eintragen (1 bis 40 Zeichen). Ohne Namen lässt sich nicht speichern.
- Leiste ein- und ausblenden: Symbol „▤“ rechts neben dem Stern (nur sichtbar, wenn die Leiste sonst erscheinen würde). Die Einstellung gilt für alle Kunden und Anwender und bleibt nach dem Neustart erhalten; der Stern funktioniert auch bei ausgeblendeter Leiste.
- Favorit öffnen: Klick auf den Eintrag; die Seite lädt im aktiven Tab.
- Ordner: erscheinen links in der Leiste als „Name ▾“. Ein Klick öffnet ein Menü mit den Favoriten des Ordners; ein Eintrag öffnet die Seite im aktiven Tab. Favoriten in Ordnern werden über das Ordnermenü bearbeitet (Rechtsklick auf den Ordner, dann den Favoriten wählen).
- Rechtsklick: auf einen losen Favoriten (Umbenennen, Verschieben nach Leiste oder Ordner, Entfernen), auf einen Ordner (Umbenennen, Neuer Ordner, Ordner entfernen, darunter die Favoriten des Ordners mit Umbenennen, Verschieben und Entfernen) und auf die freie Leiste (Neuer Ordner …). Ein Ordner lässt sich auch leer behalten; beim Entfernen eines Favoriten bleibt sein Ordner bestehen.
- Das frühere „×“ am Eintrag entfällt; Entfernen geht über Stern-Fenster oder Rechtsklickmenü.
- Grenzen je Anwender: höchstens 50 Favoriten und 20 Ordner; Ordnername 1 bis 40 Zeichen. Darüber erscheint ein Hinweis.
- Leere Seiten (`about:blank`) lassen sich nicht als Favorit speichern.

Adressen mit Token-Parametern (D-8): Eine Adresse wird als Favorit abgelehnt (Hinweis „Diese Seite lässt sich nicht als Favorit speichern“), wenn in der Query oder im `#`-Teil Parameter wie `access_token`, `id_token`, `refresh_token`, `code`, `token`, `client_secret` oder `SAMLResponse` stehen. Dasselbe gilt für Adressen mit Zugangsdaten (`https://name:kennwort@…`), für andere Schemata als http/https und für Adressen über 2048 Zeichen. Die Prüfung greift auch beim Laden und beim Import gespeicherter Listen. Der übrige `#`-Teil bleibt erhalten.

## 7. Anmeldedaten

Zu jedem Anwender lassen sich ein Anmeldename und Passwörter hinterlegen (D-11). Der MTB setzt sie nur auf Klick in eine Seite ein; ein automatisches Ausfüllen gibt es nicht.

Hinterlegen:
- Im Dialog „Anwender ändern“ (oder beim Anlegen) den Reiter „Anmeldedaten“ öffnen. Der Reiter zeigt in Klammern, wie viele Angaben hinterlegt sind.
- „Anmeldename“ (höchstens 200 Zeichen) und „Standard-Passwort“ (höchstens 500 Zeichen) eintragen. Das Passwort ist verdeckt; das Augen-Symbol daneben zeigt es an und verbirgt es wieder.
- Unter „Seite → Passwort“ mit „Hinzufügen“ ein eigenes Passwort für eine bestimmte Seite eintragen (höchstens 50 Seiten je Anwender, jede Adresse nur einmal). Auch diese Passwörter haben ein Augen-Symbol; „Entfernen“ löscht die Zeile.
- Mit „Speichern“ im Dialog werden die Angaben übernommen. Passwörter werden nicht gekürzt; Leerzeichen am Rand bleiben erhalten.

Einsetzen:
- In der Seitenleiste hat jeder Anwender einen Schlüssel-Knopf (🔑) neben „+“ und „✎“. Er ist hervorgehoben, wenn etwas hinterlegt ist. Ein Klick klappt unter der Zeile ein kleines Menü auf; ein weiterer Klick auf den Knopf oder ein Klick daneben schließt es.
- Das Menü bietet „Anmeldename einsetzen“ und „Passwort einsetzen“. Ist noch nichts hinterlegt, steht dort „Anmeldedaten hinterlegen …“, das den Dialog öffnet.
- Darunter zeigt das Menü als „Ziel“, wohin eingesetzt würde (aktiver Tab oder ein Pop-up-Fenster dieses Anwenders), z. B. „Ziel: Passwortfeld auf portal.example.test · Standard-Passwort“. Bei einem Passwortfeld steht hinten, welches Passwort gilt: „Seiten-Passwort“, „Standard-Passwort“ oder „nichts hinterlegt“. Weitere Zeilen: „Ziel: Textfeld auf …“, „Ziel: anderes Feld auf …“, „Ziel: kein Feld ausgewählt“. Die Zeile fragt nur ab; sie holt weder Tab noch Pop-up nach vorn und zeigt nie einen Wert.
- Zuerst in der Seite das gewünschte Feld anklicken, dann in der Seitenleiste auf „Anmeldename einsetzen“ oder „Passwort einsetzen“. Der Wert landet in diesem Feld. Das Ergebnis erscheint als kurzer Hinweis, z. B. „Passwort eingesetzt (Standard-Passwort).“; der eingesetzte Wert selbst steht nie im Hinweis.

Regeln (D-12):
- Das Passwort wird nur in ein Passwortfeld eingesetzt, der Anmeldename nur in ein Text- oder E-Mail-Feld, nie in ein Passwortfeld. Sonst erscheint ein Hinweis, und es wird nichts eingesetzt.
- Hat die Seite das Passwort mit einem eigenen Augen-Symbol sichtbar geschaltet, ist das Feld kein Passwortfeld mehr: erst auf der Seite verbergen, dann einsetzen.
- Die Regeln gelten auch in eingebetteten Bereichen einer Seite.

Welches Passwort (D-14):
- Gibt es für den Host des Bereichs, der das Feld enthält, ein Seiten-Passwort, wird dieses eingesetzt, sonst das Standard-Passwort. Bei einem eingebetteten Bereich zählt dessen Adresse, nicht die der umgebenden Seite.
- Hat ein eingebetteter Bereich keine eigene Adresse (z. B. leer oder von der Seite selbst erzeugt), zählt die Herkunft, aus der er stammt (D-16). Ist keine Herkunft erkennbar, wird kein Passwort eingesetzt, auch nicht das Standard-Passwort: Hinweis „Passwort hier nicht möglich: Herkunft des Bereichs nicht erkennbar.“, Zielzeile „Ziel: Passwortfeld · Herkunft unbekannt, kein Passwort“. Der Anmeldename lässt sich dort weiter einsetzen.
- Der Host muss genau übereinstimmen: ohne „www“ und ohne Subdomänen. Soll dasselbe Passwort für eine weitere Adresse gelten, wird sie als eigene Zeile eingetragen.

Pop-ups (D-13): Öffnet eine Anmeldung ein Pop-up-Fenster (z. B. MFA), gilt das Einsetzen für das zuletzt benutzte Pop-up des Anwenders, sonst für den aktiven Tab. Hast Du zuletzt in einen Tab in eigenem Fenster geklickt (T-13), gilt es für diesen, wenn er zum selben Anwender gehört.

Nicht eingesetzt wird:
- im Wegwerf-Tab (Hinweis „Im Wegwerf-Tab nicht möglich.“) und in dessen Pop-ups,
- wenn der aktive Tab zu einem anderen Anwender gehört (Hinweis „Der aktive Tab gehört zu <Name>.“),
- in eingebetteten Bereichen einer anderen Adresse, die in einem eigenen Prozess laufen (Hinweis „In diesem eingebetteten Bereich nicht möglich.“; D-15).

Weitere Hinweise: „Kein Feld ausgewählt.“, „Hier lässt sich kein Anmeldename einsetzen.“, „Nichts hinterlegt.“.

Ablage: Die Angaben liegen nur verschlüsselt in der Zustandsdatei des MTB, nie im Export der Kundenliste (Abschnitt 9) und nicht in Protokollen. Auf dem Mac fragt der Schlüsselbund einmal je Fassung nach (siehe `docs/installation.md`).

## 8. Downloads

Downloads starten ohne Rückfrage und landen im Ordner des Kunden, aus dessen Anwender- oder Wegwerf-Tab sie stammen:
- Standard: `<Downloads-Ordner des Systems>/Mandant-Tenant-Browser/<Kundenname>`. Sonderzeichen im Namen werden durch `_` ersetzt. Haben zwei Kunden denselben Ordnernamen (ohne Beachtung der Groß-/Kleinschreibung), wird den Namen ein Teil der Kunden-ID angehängt.
- Eigener Ordner: Im Dialog „Kunde ändern“ bei „Download-Ordner“ „Wählen …“ klicken. „Standard“ stellt den Standardordner wieder her.
- Gleicher Dateiname: Es wird nummeriert (`name (2).ext`), nie überschrieben.
- Kann der Ordner nicht angelegt werden, wird der Download abgebrochen.
- Beim Löschen eines Kunden bleibt der Download-Ordner stehen.

Download-Anzeige: Oben rechts in der Werkzeugleiste erscheint ein Download-Symbol (⇣), sobald der gewählte Kunde Downloads hat. Während des Ladens zeigt ein Ring um das Symbol den Fortschritt; der Tooltip nennt Datei und Stand.
- Bei jedem neuen und jedem fertigen Download klappt unter dem Symbol eine Blase über der Seite auf. Sie schließt nach etwa 5 Sekunden von selbst, solange der Mauszeiger nicht darin steht.
- Ein Klick auf das Symbol öffnet die Blase und lässt sie offen, bis man woanders hinklickt, erneut auf das Symbol klickt, „×“ wählt oder Esc drückt. Ein Klick in die automatisch geöffnete Blase hält sie ebenfalls offen.
- Die Blase listet die Downloads des gewählten Kunden, den neuesten oben. Beim Wechsel des Kunden schließt sie sich.
- Während des Ladens: Dateiname, Fortschritt in Prozent (oder geladene Menge, wenn die Größe unbekannt ist) und „Abbrechen“.
- Fertig: „fertig“, der Ordner, in dem die Datei liegt, sowie „Öffnen“ und „Im Ordner zeigen“. Programme und Skripte (z. B. `.exe`, `.msi`, `.sh`, `.dmg`) öffnet der MTB nicht; für sie gibt es nur „Im Ordner zeigen“.
- Abgebrochen oder fehlgeschlagen (z. B. Ordner nicht anlegbar): rot markiert.
- „Erledigte ausblenden“ entfernt die erledigten Downloads; laufende bleiben stehen. Die Liste gilt nur bis zum Beenden des MTB.

## 9. Kundenliste exportieren und importieren

Exportieren: in der ausgeklappten Seitenleiste unten „Kundenliste exportieren …“, Speicherort wählen. Die Rückmeldung lautet „Kundenliste exportiert.“

Importieren: „Kundenliste importieren …“ darunter, Datei wählen. In der eingeklappten Leiste gibt es beide Einträge nicht.

Das Format ist eine JSON-Datei (`mandant-tenant-browser-liste`, Version 1). Sie enthält je Kunde Name, Kürzel und Farbe; je Anwender Name, Kürzel, Start-Adressen und Favoriten (Titel, Adresse).

Nicht enthalten: Anmeldedaten, Cookies, Tab-Listen, Download-Ordner, Ruhe-Zustand, Einstellungen. Auf einem anderen Rechner meldet sich jeder Anwender neu an.

Beim Import:
- Alle Kunden und Anwender erhalten neue IDs.
- Kunden, deren Name (ohne Beachtung der Groß-/Kleinschreibung) schon existiert, werden übersprungen.
- Ungültige Farben werden durch einen Standardton ersetzt; ungültige Adressen und Favoriten mit Token-Parametern werden verworfen.
- Dateien über 5 MB und Dateien in anderem Format werden abgelehnt („Keine Kundenliste des Mandant-Tenant-Browsers“).
- Die Rückmeldung lautet „Import: N neu, M übersprungen.“

## 10. Rechte und externe Programme

Rechte (D-4): Seiten dürfen nur in den Vollbildmodus wechseln und in die Zwischenablage schreiben. Alles andere wird ohne Rückfrage abgelehnt, darunter Kamera, Mikrofon, Benachrichtigungen, Standort und Client-Zertifikate. Eine Freigabe je Anwender ist nicht vorgesehen und wird nur bei konkretem Bedarf einzeln entschieden.

Externe Programme: Öffnet eine Seite ein Programm über ein eigenes Link-Schema (z. B. `mailto:`, `msteams:`), fragt ein Dialog nach: „Eine Seite von „<Kunde>“ möchte ein externes Programm öffnen.“ mit dem Schema. Vorgabe ist „Ablehnen“; „Öffnen“ startet das Programm. Die Adresse selbst wird nicht angezeigt. Die Schemata `file`, `smb`, `search-ms` und `ms-msdt` werden nie geöffnet, auch nicht nach Rückfrage.

Weitere Voreinstellungen: Der Browser gibt sich als aktuelles Chrome aus; Rechtschreibprüfung und Wörterbuch-Download sind aus; es gibt kein Google-Konto, keinen Sync und keine Erweiterungen.

## 11. Entwicklerwerkzeuge (DevTools)

D-7: Die DevTools zeigen die Seite des aktiven Tabs in einem eigenen Fenster. Sie sind auch im Paket verfügbar. Für die Oberfläche des MTB selbst gibt es keine DevTools.

Öffnen mit F12, auf dem Mac auch Cmd+Opt+I, unter Windows auch Ctrl+Shift+I (siehe Abschnitt 12). Erneut dasselbe Kürzel schließt die DevTools wieder. Es greift auch, wenn die Seite den Tastaturfokus hat.

## 12. Tastenkürzel

| Aktion | macOS | Windows |
| --- | --- | --- |
| DevTools des aktiven Tabs öffnen/schließen | F12 oder Cmd+Opt+I | F12 oder Ctrl+Shift+I |
| Kunden und Anwender suchen | Cmd+K | Ctrl+K |
| Seitenleiste ein-/ausklappen | Cmd+Shift+S | Ctrl+Shift+S |
| Neuer Tab für den Anwender des aktiven Tabs | Cmd+T | Ctrl+T |
| Tab schließen (im Pop-up: das Pop-up; im eigenen Fenster: nur das Fenster) | Cmd+W | Ctrl+W |
| Fenster schließen | Cmd+Shift+W | Ctrl+Shift+W |
| Nächster / vorheriger Tab des Kunden | Ctrl+Tab / Ctrl+Shift+Tab | Ctrl+Tab / Ctrl+Shift+Tab |
| Tab neu laden / ohne Zwischenspeicher | Cmd+R / Cmd+Shift+R | Ctrl+R / Ctrl+Shift+R |
| Auf der Seite suchen / nächster / vorheriger Treffer | Cmd+F / Cmd+G / Cmd+Shift+G | Ctrl+F / Ctrl+G / Ctrl+Shift+G |
| Seite als PDF sichern | Cmd+Shift+P | Ctrl+Shift+P |
| Tab vergrößern / verkleinern / 100 % | Cmd+Plus / Cmd+Minus / Cmd+0 | Ctrl+Plus / Ctrl+Minus / Ctrl+0 oder Ctrl+Mausrad |
| Adresse bestätigen | Eingabetaste in der Adresszeile | Eingabetaste in der Adresszeile |

Alle Kürzel stehen auch im Menü der Anwendung. Solange ein Dialog offen ist, wirken die Tab-Kürzel nicht.

## 13. Bekannte Grenzen

- **Passkey (D-1, D-20):** Unter Windows geht die Anmeldung mit Passkey über den Windows-Dialog, und zwar mit dem Handy (QR-Code) oder einem USB-Sicherheitsschlüssel (FIDO2, mit PIN); auch ein neuer Passkey lässt sich so anlegen. Neue Passkeys legt der MTB nur auf Handy oder USB-Schlüssel an. Bei der Anmeldung kann Windows trotzdem Windows Hello anbieten; das ist erlaubt (D-21). Achtung: Ein Windows-Hello-Passkey liegt in Windows, nicht im Kundenbereich. Weil alle Microsoft-Tenants dieselbe Anmeldeseite nutzen, sind die Hello-Passkeys aller Konten in jedem Kundenbereich und Tab auswählbar – beim Anmelden auf das richtige Konto achten. Cookies und Sitzungen der Kundenbereiche bleiben getrennt. Am Mac lehnt der MTB Passkey, Touch ID und Sicherheitsschlüssel sofort ab, damit die Seite nicht hängt (F-8); Microsoft weicht dann auf den Authenticator oder Kennwort mit MFA aus. Tenants, die ausschließlich Passkey/FIDO2 zulassen, sind am Mac nicht bedienbar.
- **Keine Erweiterungen (D-2):** Erweiterungen sind in der ersten Fassung nicht vorgesehen.
- **Bedingter Zugriff:** Kunden, die ein konformes Gerät oder einen bekannten Browser verlangen, lehnen den MTB womöglich ab. Gerätebasiertes SSO ist bewusst aus.
- **Kein Sync, keine Verteilung:** Die Kundenliste wandert nur per Export/Import (Abschnitt 9).
- **Verlorene Schlüsselbund-Daten:** Nach einem Wechsel des Rechners oder des Signatur-Zertifikats sind gespeicherte Anmeldungen unlesbar. Neu anmelden.
- **Anmeldedaten (D-11 bis D-15):** keine Einmalcodes (TOTP), kein Passwort-Generator, kein abweichender Anmeldename je Seite (ein Anmeldename je Anwender), nicht im Wegwerf-Tab, nicht in eingebetteten Bereichen einer anderen Adresse mit eigenem Prozess (Meldung „In diesem eingebetteten Bereich nicht möglich.“).
- **Updates:** Sicherheitsupdates für Chromium kommen nur mit einer neuen Fassung des MTB; es gibt keine automatische Aktualisierung.
- **Speicher:** Viele gleichzeitige Tabs brauchen viel Arbeitsspeicher. Ruhen und Tab-Schlaf helfen.
