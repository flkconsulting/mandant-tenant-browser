/** Fenstertitel eines Pop-ups: Kunde und Anwender-Kürzel stehen immer voran, damit der Kunde erkennbar bleibt. */
export function popupTitel(praefix: string, seitentitel: string): string {
  return seitentitel ? `${praefix} · ${seitentitel}` : praefix;
}
