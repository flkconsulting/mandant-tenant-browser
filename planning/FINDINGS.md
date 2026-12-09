# Findings

Causes, dead ends and lessons.

Format: `F-<n>` | date | finding | consequence

F-1 | 09.12.2026 | Anmelde-Probe (Plan Task 0, Electron 45.6.2, eigener Tenant, zwei Anwender): Zwei Anwender desselben Tenants gleichzeitig in zwei `persist:`-Partitionen klappt. **Ergebnis B:** Mit „Angemeldet bleiben = Ja“ überlebt die Anmeldung den Neustart; ohne die Frage (Tenant blendet sie aus) ist der Anwender nach dem Neustart abgemeldet. Je Anwender ~55–70 Microsoft-Cookies, davon 14–22 ohne Ablaufdatum. Mit Sicherung der Sitzungs-Cookies beim Beenden und Wiederherstellen vor dem ersten Laden waren beide angemeldet. **Passkey/Touch ID:** Ohne `app.configureWebAuthn` bleibt die WebAuthn-Anfrage hängen und sperrt die Seite. Ein Preload, der `navigator.credentials.get/create` sofort mit `NotAllowedError` ablehnt, lässt Microsoft auf den Authenticator ausweichen. Signatur und `cookieEncryption` waren in der Probe aus (ändern nur die Ablage, nicht das Verhalten). | Task 9 wird gebaut. Task 4 bekommt den WebAuthn-Ablehn-Preload. Konzept §11 um die Passkey-Grenze ergänzt; Frage dazu Q-1.
