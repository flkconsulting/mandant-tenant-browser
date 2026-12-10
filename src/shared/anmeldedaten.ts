export const MAX_ANMELDENAME = 200;
export const MAX_PASSWORT = 500;
export const MAX_SEITEN = 50;
export const MAX_HOST = 2048;

/** Genauer Host (klein, ohne Schema/Pfad/Port, IDN als Punycode); `null` bei ungültiger Eingabe oder Benutzer-/Passwortteil. */
export function hostNormalisieren(eingabe: unknown): string | null {
  if (typeof eingabe !== 'string') return null;
  const t = eingabe.trim();
  if (t === '' || /\s/.test(t)) return null;
  try {
    const u = new URL(t.includes('://') ? t : `https://${t}`);
    if (u.username !== '' || u.password !== '' || u.hostname === '') return null;
    return u.hostname;
  } catch {
    return null;
  }
}
