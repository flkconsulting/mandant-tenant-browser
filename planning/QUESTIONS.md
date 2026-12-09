# Questions

## Present to user
<!-- Open Q-entries the user must see first; keep the list short. -->
- Q-3 (Rechte für Kamera, Mikrofon, Zertifikate)

## All questions
Format: `Q-<n>` | question | recommendation with reason | state (`open` / `answered -> D-x` / `obsolete`)

Q-1 | Tenants, die nur Passkey/FIDO2 zulassen (phishing-resistente MFA), kann der Kunden-Browser nicht bedienen (F-1). Akzeptieren oder Lösung suchen? | Empfehlung: als bekannte Grenze akzeptieren, weil eine Lösung ein Apple-Entwicklerkonto (Entitlements) bräuchte und du solche Tenants bisher nicht hast; tritt der Fall auf, neu bewerten (z. B. USB-Sicherheitsschlüssel prüfen). | answered -> D-1
Q-2 | Erweiterungen je Anwender (Workspace) zulassen? Konzept §10 sagt bisher „keine Erweiterungen“. Electron lädt Erweiterungen je Session, also je Anwender-Partition; nur entpackt, nur Teil-API, kein Erweiterungs-Knopf in der Leiste, nicht im Wegwerf-Tab. | Empfehlung: erste Fassung ohne Erweiterungen fertigstellen (Plan unverändert), danach die konkret gewünschte Erweiterung in einer kurzen Probe prüfen und als eigenen Ausbau planen; die Trennung je Anwender bleibt davon unberührt. | answered -> D-2
Q-3 | Version 1 lehnt Kamera, Mikrofon, Benachrichtigungen, Standort und Client-Zertifikate ab (nur Vollbild, Zwischenablage-Schreiben und, nach Rückfrage, externe Programme sind erlaubt). Welche Rechte (z. B. Teams-Anrufe in einem Tab, Zertifikat-Anmeldung) sollen später je Anwender freischaltbar sein? | Empfehlung: v1 so lassen und bei konkretem Bedarf je Recht freischalten, weil jede Freigabe die Trennung der Kunden berührt und einzeln entschieden werden sollte. | open
