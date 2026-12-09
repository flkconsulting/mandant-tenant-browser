import { app } from 'electron';

/**
 * Google-freie Netzkonfiguration (Spec §10, Nachweis in docs/google-frei.md).
 * Chromium-Schalter für Hintergrunddienste (disable-background-networking, disable-component-update,
 * disable-sync u. a.) gehören zur Chrome-Schicht, die Electron nicht enthält; sie wirken dort nicht
 * und werden deshalb nicht gesetzt (Begründung und Quelle in docs/google-frei.md).
 */
export function googleFreiNachStart(): void {
  // Kein DNS-over-HTTPS: Bei manchen DNS-Anbietern (u. a. Google Public DNS) stellt Chromium sonst selbst auf DoH um.
  app.configureHostResolver({ secureDnsMode: 'off' });
}
