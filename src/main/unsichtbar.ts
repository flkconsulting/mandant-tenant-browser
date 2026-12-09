/** Nur E2E-Läufe (nicht gepackt): Fenster nie anzeigen, nie Fokus nehmen. */
import { app } from 'electron';

export function unsichtbarModus(): boolean {
  return process.env.KB_E2E_UNSICHTBAR === '1' && app.isPackaged === false;
}
