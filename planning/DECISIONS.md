# Decisions

Only the user's confirmed decisions. Agents never write a D-entry themselves.

Format: `D-<n>` | date | decision | reason (in the user's words)

D-1 | 2026-12-09 | Tenants, die nur Passkey/FIDO2 zulassen, sind eine bekannte Grenze des Kunden-Browsers (Q-1, F-1); tritt der Fall auf, neu bewerten (z. B. USB-Sicherheitsschlüssel). | Frank: „Akzeptieren“ (Empfehlung übernommen: Lösung bräuchte ein Apple-Entwicklerkonto, solche Tenants gibt es bisher nicht)
D-2 | 2026-12-09 | Erweiterungen je Anwender erst nach der ersten Fassung: dann die konkrete Erweiterung in einer Probe prüfen und als eigenen Ausbau planen; erste Fassung bleibt ohne Erweiterungen (Konzept §10). | Frank: „Erst später“
D-3 | 2026-12-09 | Die Anwendung heißt Mandant-Tenant-Browser, kurz MTB (Paket-Kennung de.flk.mandant-tenant-browser, Exportformat mandant-tenant-browser-liste). | Frank: „D-3 für den Namen ja“
D-4 | 2026-12-09 | Rechte in v1 bleiben wie gebaut (Kamera, Mikrofon, Benachrichtigungen, Standort, Client-Zertifikate abgelehnt); ein Recht wird erst bei konkretem Bedarf je Anwender freigeschaltet und einzeln entschieden (Q-3). | Frank: „Q-3: A“ (Empfehlung übernommen: jede Freigabe berührt die Trennung der Kunden)
D-5 | 2026-12-09 | Anwender (Name, Kürzel, Start-Adresse) und Kunden (Name, Kürzel, Farbe, Download-Ordner) sind nachträglich änderbar, über denselben Dialog wie beim Anlegen (Q-4, F-2). | Frank: „Q-4: A“ (Empfehlung übernommen: Kunde hat dieselbe Lücke, ein Dialog für beides)
D-6 | 2026-12-09 | Favoriten je Anwender, als Leiste unter der Adresszeile, mit im Export der Kundenliste (Q-5, F-2). | Frank: „Q-5: A“ (Empfehlung übernommen: jeder Anwender hat seinen eigenen Tenant-Zugang)
D-7 | 2026-12-09 | DevTools für die Seite im aktiven Tab (F12, Cmd+Opt+I bzw. Ctrl+Shift+I), in eigenem Fenster, im Paket und beim Entwickeln; keine DevTools für die MTB-Oberfläche (Q-6). | Frank: „Aktiver Tab“, „Immer“ (Empfehlung übernommen: zeigt nur Cookies und Tokens des eigenen Tabs, Trennung bleibt)
D-8 | 2026-12-09 | Favoriten-Adressen mit offensichtlichen Token-Parametern (access_token, id_token, code u. ä.) in Query oder #-Teil werden abgelehnt, beim Umschalten, Laden und Import; der übrige #-Teil bleibt (Q-7). | Frank: „Q-7 ja, bitte so umsetzen“
D-9 | 2026-12-09 | Export und Import der Kundenliste werden über zwei Einträge „Kundenliste exportieren …“ / „Kundenliste importieren …“ unten in der ausgeklappten Seitenleiste ausgelöst; kein Anwendungsmenü (Q-8, F-3). | Frank: „Q-8: A bitte umsetzen“ (Empfehlung übernommen: dort liegen schon alle Verwaltungsaktionen)
D-10 | 2026-12-09 | Mac-Paket bleibt selbstsigniert (kein Apple-Entwicklerkonto); die eine Schlüsselbund-Abfrage je neuer Fassung wird hingenommen und mit „Immer erlauben“ bestätigt (Q-9, F-5). | Frank: „Q-9: A“ (Empfehlung übernommen: nur bei Updates, Anmeldungen bleiben erhalten; Developer ID wäre kostenpflichtig und ein einmaliger Bruch der gespeicherten Anmeldungen)
