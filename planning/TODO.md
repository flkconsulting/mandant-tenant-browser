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
- [ ] Favoritenleiste mit Umbenennen und Ordnern (Plan umgesetzt 09.12.; offen: lokaler Prüfschritt auf dem Mac, Rechtsklick auf Ordner, losen Favoriten und freie Leiste, Ordner öffnen, Name mit `&`, da das native Menü in E2E nicht bedienbar ist): Konzept `docs/superpowers/specs/2026-12-09-mtb-favoriten-ordner-design.md` (freigegeben), Plan `docs/superpowers/plans/2026-12-09-mtb-favoriten-ordner.md` (Tasks 1–3 umgesetzt), Umsetzung mit Hilfsagenten (Frank 09.12.), Zweig feature/favoriten-ordner
