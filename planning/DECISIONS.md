# Decisions

Only the user's confirmed decisions. Agents never write a D-entry themselves.

Format: `D-<n>` | date | decision | reason (in the user's words)

D-1 | 2026-12-09 | Tenants, die nur Passkey/FIDO2 zulassen, sind eine bekannte Grenze des Kunden-Browsers (Q-1, F-1); tritt der Fall auf, neu bewerten (z. B. USB-Sicherheitsschlüssel). | Frank: „Akzeptieren“ (Empfehlung übernommen: Lösung bräuchte ein Apple-Entwicklerkonto, solche Tenants gibt es bisher nicht)
D-2 | 2026-12-09 | Erweiterungen je Anwender erst nach der ersten Fassung: dann die konkrete Erweiterung in einer Probe prüfen und als eigenen Ausbau planen; erste Fassung bleibt ohne Erweiterungen (Konzept §10). | Frank: „Erst später“
D-3 | 2026-12-09 | Die Anwendung heißt Mandant-Tenant-Browser, kurz MTB (Paket-Kennung de.flk.mandant-tenant-browser, Exportformat mandant-tenant-browser-liste). | Frank: „D-3 für den Namen ja“
D-4 | 2026-12-09 | Rechte in v1 bleiben wie gebaut (Kamera, Mikrofon, Benachrichtigungen, Standort, Client-Zertifikate abgelehnt); ein Recht wird erst bei konkretem Bedarf je Anwender freigeschaltet und einzeln entschieden (Q-3). | Frank: „Q-3: A“ (Empfehlung übernommen: jede Freigabe berührt die Trennung der Kunden)
