| ID | Modul | Schwere | Titel | Status | Hinweis |
| --- | --- | --- | --- | --- | --- |
| npm-audit-high-11b96d9a | base | high | Verwundbare Version der Archiv-Bibliothek tar im Paketbau (nur Build-Werkzeug, nicht in der App) | deferred | Nur im Paketbau, nicht in der App; Behebung erst mit tar 8, das electron-builder noch nicht unterstützt. |
| gitleaks-pkcs12-6bb7ab0b | base | info | Signaturzertifikat liegt lokal im Arbeitsordner, von git ausgeschlossen | open |  |
| gitleaks-generic-api-key-23466342 | base | info | Schlüsselähnliche Werte in lokalen Protokolldateien eines Hilfswerkzeugs, von git ausgeschlossen | open |  |
| review-bidi-dateiname-e4241930 | uploads | low | Steuerzeichen für die Schreibrichtung in Download-Dateinamen konnten eine andere Dateiendung vortäuschen | fixed | Auf dem Zweig fix/security-20261211 behoben und mit Tests belegt. |
| review-endung-lang-db4e4f1c | uploads | low | Bei sehr langen Download-Dateinamen ging die Dateiendung verloren | fixed | Auf dem Zweig fix/security-20261211 behoben und mit Tests belegt. |
| review-unterrahmen-07e2845d | base | info | Begründung und Beleg für den Preload in eingebetteten Rahmen fehlten | fixed | Auf dem Zweig fix/security-20261211 behoben und mit Tests belegt. |
| npm-audit-moderate-4b7e9065 | base | medium | Elf mittlere Schwachstellen in Werkzeugen des Paketbaus (nicht in der App) | deferred | Nur im Paketbau, nicht in der App; Behebung nur mit Rückschritt von electron-builder, neu prüfen bis 2027-03-11. |
| review-normalform-ordner-5c1e9a27 | uploads | low | Kunden, deren Namen sich nur in der Unicode-Schreibweise unterschieden, konnten auf dem Mac denselben Download-Ordner erhalten | fixed | Auf dem Zweig fix/security-20261212 behoben: Ordnernamen und Dublettenprüfung beim Import unabhängig von der Unicode-Normalform; mit Tests belegt. |
| review-namenlaenge-bytes-8d3f4b60 | uploads | info | Lange Datei- und Kundennamen mit Sonderzeichen konnten die Grenze des Dateisystems überschreiten | fixed | Auf dem Zweig fix/security-20261212 behoben: Kürzung nach Bytes und ganzen Zeichen; mit Tests belegt. |
