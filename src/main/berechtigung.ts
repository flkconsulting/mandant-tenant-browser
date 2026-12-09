export type BerechtigungsEntscheidung = 'erlauben' | 'ablehnen' | 'fragen';

/** Erlaubt in Version 1 nur Vollbild und Schreiben in die Zwischenablage; externe Programme nur nach Rückfrage. */
const ERLAUBT = new Set(['fullscreen', 'clipboard-sanitized-write']);

/** Entscheidung für eine Berechtigung einer Seite; alles Unbekannte wird abgelehnt. */
export function berechtigungEntscheiden(permission: string): BerechtigungsEntscheidung {
  if (ERLAUBT.has(permission)) return 'erlauben';
  if (permission === 'openExternal') return 'fragen';
  return 'ablehnen';
}

/** Nur das Schema einer externen Adresse (ohne Pfad und Query, die Daten enthalten können); null, wenn ungültig. */
export function externesSchema(adresse: string | undefined): string | null {
  if (!adresse) return null;
  try {
    return new URL(adresse).protocol.replace(/:$/, '') || null;
  } catch {
    return null;
  }
}
