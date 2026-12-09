export const MAX_URL = 2048;

const TOKEN_PARAMETER = new Set(['access_token', 'id_token', 'refresh_token', 'code', 'token', 'client_secret', 'samlresponse']);

function hatTokenParameter(liste: string): boolean {
  for (const [name] of new URLSearchParams(liste)) if (TOKEN_PARAMETER.has(name.toLowerCase())) return true;
  return false;
}

/** Prüft eine Favoriten-Adresse: nur http/https, ohne Zugangsdaten, ohne Token-Parameter in Query oder #-Teil (D-8), höchstens 2048 Zeichen (Eingabe und normalisierte Form). Liefert die normalisierte Adresse. */
export function favoritAdresse(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > MAX_URL) return null;
  try {
    const u = new URL(url);
    if (u.href.length > MAX_URL) return null;
    if (!((u.protocol === 'http:' || u.protocol === 'https:') && u.username === '' && u.password === '')) return null;
    if (hatTokenParameter(u.search)) return null;
    const hash = u.hash.slice(1);
    if (hatTokenParameter(hash)) return null;
    const q = hash.indexOf('?');
    if (q >= 0 && hatTokenParameter(hash.slice(q + 1))) return null;
    return u.href;
  } catch {
    return null;
  }
}
