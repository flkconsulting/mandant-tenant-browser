export const MAX_URL = 2048;

/** Prüft eine Favoriten-Adresse: nur http/https, ohne Zugangsdaten, höchstens 2048 Zeichen (Eingabe und normalisierte Form). Liefert die normalisierte Adresse. */
export function favoritAdresse(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > MAX_URL) return null;
  try {
    const u = new URL(url);
    if (u.href.length > MAX_URL) return null;
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.username === '' && u.password === '' ? u.href : null;
  } catch {
    return null;
  }
}
