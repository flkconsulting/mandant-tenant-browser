# Installation und Paketierung

Das Paket entsteht lokal auf Franks Rechnern (Mac, Windows), nicht auf dem Server. Spezifikation: `docs/superpowers/specs/2026-12-09-kunden-browser-design.md` §2, §6, §8, §11.

## Was im Paket steckt

Nur `dist/` und `package.json` (als `app.asar`). Kein Quellcode, keine Tests, keine Planung. Beim Bauen setzt `scripts/fuses.mjs` die Electron-Fuses: Cookie-Verschlüsselung an, `RunAsNode`, `NODE_OPTIONS` und `--inspect` aus, App wird nur aus der asar geladen und deren Prüfsumme geprüft. Misslingt das, bricht der Build ab. Kein Auto-Update, keine Protokoll- oder Standardbrowser-Einträge.

## Mac

1. Zertifikat einmal erstellen: Schlüsselbundverwaltung → Menü „Schlüsselbundverwaltung“ → Zertifikatsassistent → Zertifikat erstellen. Name frei wählen, Identitätstyp „Selbstsigniert“, Zertifikatstyp „Code-Signatur“.
   Danach dem Zertifikat vertrauen, sonst findet der Build es nicht: Zertifikat doppelklicken → Vertrauen → „Code-Signatur“: „Immer vertrauen“ (oder im Zertifikatsassistenten „Standardwerte überschreiben“ und das Zertifikat als vertrauenswürdig markieren). Prüfen: `security find-identity -v -p codesigning` muss den Namen auflisten.
2. Den Namen des Zertifikats als Umgebungsvariable setzen (nie ins Repo schreiben):
   `export KB_MAC_IDENTITY="<Name des Zertifikats>"`
3. Bauen: `npm ci` und `npm run paket:mac`. Ergebnis: `out/Mandant-Tenant-Browser-<version>-arm64-mac.zip`. Ohne `KB_MAC_IDENTITY` bricht der Build ab (nur `--dir` oder `KB_UNSIGNIERT=1` erlauben ein unsigniertes Testpaket). Findet electron-builder die Identität nicht, scheitert der Build ebenfalls; danach wird die Signatur mit `codesign -dv` gegengeprüft. Es gibt keine Notarisierung und kein Apple-Konto.
4. Entpacken, in „Programme“ ablegen. Beim ersten Start Gatekeeper bestätigen (Rechtsklick → Öffnen, oder Systemeinstellungen → Datenschutz & Sicherheit → „Trotzdem öffnen“).

Fuses prüfen (ohne Signatur, nur Verzeichnispaket): `npm run paket:mac -- --dir`, dann `KB_PAKET_TEST=1 npx vitest run fuses`.

App-Icon (D-17): Quellen sind `build/icon.svg` (ab 64 px) und `build/icon-klein.svg` (16 bis 32 px). Nach einer Änderung auf dem Mac `npm run icon` ausführen; das erzeugt `build/icon.icns`, `build/icon.ico` und `build/icon.png`, die eingecheckt werden. Die Pakete selbst nutzen nur diese erzeugten Dateien, der Windows-Rechner braucht das Skript also nicht.

## Windows

Auf dem Windows-Rechner: `npm ci`, `npm run paket:win`. Ergebnis: `out/Mandant-Tenant-Browser Setup <version>.exe` (NSIS, unsigniert). Beim ersten Start SmartScreen bestätigen („Weitere Informationen“ → „Trotzdem ausführen“).

## Wichtig: Zertifikat nicht wechseln

Die gespeicherten Anmeldungen sind mit einem Schlüssel aus dem Schlüsselbund verschlüsselt, der an die Signatur der App gebunden ist. Ein neues Zertifikat macht bereits gespeicherte Anmeldungen unlesbar (Anwender müssen sich neu anmelden). Immer dasselbe Zertifikat verwenden, es sichern (Schlüsselbundverwaltung → Zertifikat → „Exportieren …“ als `.p12`, nicht ins Repo) und nicht ablaufen lassen.

Nach jeder neuen Fassung fragt macOS einmal, ob der MTB auf den Schlüssel „Mandant-Tenant-Browser Safe Storage“ zugreifen darf: „Immer erlauben“ wählen (Anmeldepasswort des Macs). Grund: Ein selbstsigniertes Zertifikat hat keine Team-ID, deshalb bindet der Schlüsselbund den Zugriff an den Code-Hash der jeweiligen Fassung (F-5, D-10). Die Anmeldungen bleiben erhalten. „Verweigern“ macht sie für diesen Start unlesbar.

## Abnahme (lokal, Frank)

1. Mac-Paket bauen und installieren, Anwender anmelden, App beenden und neu starten: weiterhin angemeldet.
2. Zweite Fassung mit demselben Zertifikat bauen und darüber installieren: weiterhin angemeldet; eine Schlüsselbund-Abfrage pro neuer Fassung ist erwartet (F-5), danach mit „Immer erlauben“ keine weitere.
3. Windows-Paket auf dem Windows-Rechner bauen und genauso prüfen.
4. Windows-Paket startet (Asar-Integrität): installierte App starten; sie muss ohne Fehlermeldung öffnen. Auf Windows am 09.12. gebaut und gestartet, die App funktioniert, die Anmeldung bleibt nach Neustart erhalten. Fassung 1.0.0 am 10.12. gebaut (`npm run paket:win`), installiert und gestartet: öffnet ohne Fehlermeldung, die Anmeldung bleibt nach Neustart erhalten. Schlägt der Start fehl, Fuse und Paketierung prüfen, bevor das Paket ausgeliefert wird.
