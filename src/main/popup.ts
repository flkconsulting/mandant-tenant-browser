/** Fenstertitel eines Pop-ups: Kunde und Anwender-Kürzel stehen immer voran, damit der Kunde erkennbar bleibt. */
export function popupTitel(praefix: string, seitentitel: string): string {
  return seitentitel ? `${praefix} · ${seitentitel}` : praefix;
}

/**
 * true, wenn window.open ein eigenes Fenster bekommt, false für einen Tab. Maßgeblich ist, was Chromium selbst täte:
 * Angaben wie „noopener“ stehen auch in `features`, verlangen aber kein Fenster. Umschalt-Klick (ohne `features`) bleibt ein Tab.
 */
export function alsPopup(details: { features: string; disposition: string }): boolean {
  return details.features !== '' && details.disposition === 'new-window';
}
