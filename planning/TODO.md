# TODO

Next steps, only with references to numbers (D-x, Q-x, F-x) and plans.

- [x] Plan Task 0 Anmelde-Probe: erledigt 09.12., Ergebnis B (F-1), Task 9 wird gebaut
- [x] Plan `docs/superpowers/plans/2026-12-09-kunden-browser.md`: Tasks 1–12 und Schlussprüfung erledigt 09.12. (Zweig feature/konzept-kunden-browser)
- [x] Nacharbeit aus der Schlussprüfung (erledigt 09.12.): (a) Cookie-Sicherung alle 5 min nicht mit dem Entfernen beim Löschen verkettet (gleiche .tmp-Datei, Sicherung kann unlesbar werden) – vor echter Nutzung beheben; (b) Doppelklick während des Starts öffnet zweites Fenster (Bereit-Merker); (c) externe Programme: file/smb/search-ms/ms-msdt hart ablehnen, Kunde im Dialog nennen
- [x] Name der Anwendung: Mandant-Tenant-Browser, kurz MTB (Frank 09.12.); umbenannt in Paket-Kennung, Fenstertitel, Download-Ordner, Exportformat. D-3.
- [x] Lokal (Frank): Plan Task 11 Step 5 – Netzmitschnitt (Start + Anmeldung an Test-Tenant), Befehl in `docs/google-frei.md`
- [x] Lokal (Frank): Plan Task 12 Step 6, Mac – signiert gebaut, installiert, Neustart und zweite Fassung angemeldet; eine Schlüsselbund-Abfrage je Fassung (F-5, Q-9)
- [x] Lokal (Frank): Plan Task 12 Step 6, Windows – Paket gebaut und geprüft (Frank 09.12.: „browser auf Windows konnte gebaut werden und funktioniert“); Anmeldung bleibt nach Neustart erhalten (Frank 09.12.)
- [x] PR #1 erst nach der Windows-Abnahme mergen (Frank 09.12.: „A, erst nach der Windows-Abnahme mergen“): gemergt 09.12., Merge-Commit bb34e8a
- [x] Lokal (Frank): Zertifikat „MTB Code Signing“ als `.p12` sichern (nicht ins Repo), siehe `docs/installation.md` Abschnitt Mac – erledigt 09.12. (Frank: „ist auch erledigt“)
- [x] Q-9: Schlüsselbund-Abfrage je Mac-Fassung wird hingenommen, D-10
- [x] Lokal (Frank): Plan Task 9 Step 5 – echte Microsoft-Anmeldung und vm-test (direkt + Entra-SSO), Neustart, beide bleiben angemeldet
- [x] Q-1 (Passkey-only-Tenants): akzeptiert, D-1
- [x] Q-3 (Rechte): v1 bleibt so, Freigabe je Recht bei Bedarf, D-4
- [x] F-2 (c): Anwender ohne Start-Adresse öffnet eine leere Seite
- [x] D-5 Ändern von Anwender und Kunde, D-6 Favoriten je Anwender: Plan `docs/superpowers/plans/2026-12-09-mtb-aendern-favoriten.md` umgesetzt 09.12. (Q-4, Q-5 beantwortet)
- [x] D-8 Favoriten ohne Token-Parameter: Plan `docs/superpowers/plans/2026-12-09-mtb-token-devtools.md` umgesetzt 09.12.
- [x] D-7 DevTools im aktiven Tab (F12, Cmd+Opt+I / Ctrl+Shift+I): umgesetzt 09.12., gleicher Plan
- [x] Lokal (Frank): beim Netzmitschnitt (Task 11 Step 5) einmal DevTools öffnen und auf Google-Hosts prüfen (D-7, `docs/google-frei.md`)
- [x] Bedienungsanleitung `docs/bedienung.md` (09.12.)
- [x] Q-8 / F-3: Export und Import der Kundenliste in der Seitenleiste (09.12.)
- [ ] Zurückgestellt: Erweiterungen je Anwender (D-2). Frank 09.12.: „wir lassen das erstmal mit den Erweiterungen ursprünglich braucht ich nur meinen Passwortmanager“. Befund aus der Electron-45-Doku: nur entpackte Erweiterungen, Laden je Partition bei jedem Start, nicht in Wegwerf-Tabs (In-Memory), nur Teil-API, keine Leisten-Schaltflächen ohne Eigenbau.
- [x] Favoritenleiste mit Umbenennen und Ordnern, nicht fetter Ordnername, Ein-/Ausblenden mit ▤: lokal geprüft von Frank 10.12. (alles ok), PR #4 gemergt 10.12.; Konzept `docs/superpowers/specs/2026-12-09-mtb-favoriten-ordner-design.md`, Plan `docs/superpowers/plans/2026-12-09-mtb-favoriten-ordner.md`
- [x] T-1 Plan `.superpowers/sdd/2026-12-10-mtb-anmeldedaten` Aufgabe 1: Einsetz-Probe erledigt 10.12., Ergebnis ja (F-6), Aufgabe 8 Zweig A
- [x] T-1 Plan `docs/superpowers/plans/2026-12-10-mtb-anmeldedaten.md` umgesetzt 10.12. (Zweig feature/t1-anmeldedaten, Zweig A: Aufklapper in der Seitenleiste; F-6 Probe, F-7 eigener Prozess, D-11 bis D-15); Bedienung `docs/bedienung.md` Abschnitt 7
- [x] Lokal (Frank): App-Icon (D-17, Kleinfassung PR #7) und Windows-Paket `npm run paket:win` mit der .ico – erledigt 10.12. (Frank: „Windows-Paket gebaut, Icon passt“)
- [x] Lokal (Frank): T-1 Prüfschritt – auf dem Mac und unter Windows an einer echten Anmeldeseite eines Test-Tenants Anmeldename und Passwort einsetzen (Passwortfeld, sichtbar geschaltetes Feld, Passwort-Wahl nach Host, Pop-up-Anmeldung); am Mac zusätzlich: Pop-up im Fokus, in die Seitenleiste klicken, Einsetzen muss im Pop-up landen (D-13); Aufklapper am echten Fenster ansehen – erledigt 10.12. (Frank: „alle Tests abgeschlossen“)
- [x] Lokal: Windows-Paket 1.0.0 für die Bereitstellung (`npm run paket:win`) gebaut, installiert und gestartet 10.12.; öffnet ohne Fehlermeldung, Anmeldung bleibt nach Neustart erhalten (Frank 10.12.: „Anmeldung bleibt erhalten“); Abnahme in `docs/installation.md` Punkt 4
- [x] Lokal (Frank): D-20 Prüfschritt unter Windows mit `npm start` auf Zweig feature/passkey-windows (5ea44e2) – Passkey per Handy und USB-Schlüssel – erledigt 10.12. (Frank: „Alle Teste sind auf dem Windows Rechner erfolgreich gewesen“)
- [x] D-20: Windows Hello geprüft – erscheint und funktioniert (F-10), entschieden: D-21 (zulassen)
- [x] Zweige feature/passkey-windows und feature/planung-t2-rollen-spiegel gepusht, Entwurfs-PRs #13 und #14 (10.12.); Merge durch Frank
- [x] D-21: Hinweis zu Windows Hello in `docs/bedienung.md`, README, Konzept (Zweig feature/passkey-windows, 10.12.)
- [ ] T-3 Download-Anzeige (Q-20 B, Q-21 A): umgesetzt 11.12. auf Zweig feature/t3-downloads; offen: D-Eintrag (Frank), Merge
- [x] T-3 Q-21 A (Frank 11.12.): Leiste unten ersetzt durch Download-Symbol in der Werkzeugleiste und Blase über der Seite (eigene Ansicht, eigener Kanal `kb:blase`); Zweig feature/t3-downloads, 11.12.
- [ ] Lokal (Frank): T-3 Prüfschritt – auf der SharePoint-Site einen Download starten: Symbol oben rechts mit Fortschrittsring, Blase klappt über der Seite auf und schließt nach ~5 s; Klick aufs Symbol öffnet sie wieder, Klick in die Seite schließt sie; „Öffnen“ und „Im Ordner zeigen“ ausprobieren; Mac und Windows (`npm start` auf feature/t3-downloads)
- [ ] D-Eintrag zu Q-20/Q-21 (Frank)
