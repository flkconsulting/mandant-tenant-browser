export type BerechtigungsEntscheidung = 'erlauben' | 'ablehnen' | 'fragen';

/** Erlaubt in Version 1 nur Vollbild und Schreiben in die Zwischenablage; externe Programme nur nach Rückfrage (gesperrte Schemata nie). */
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

/** Schemata, die nie ein Programm öffnen, auch nicht nach Rückfrage: lokale Dateien, Netzwerkfreigaben, Windows-Suche, Diagnose (bekannte Angriffswege). */
const GESPERRTE_SCHEMATA = new Set(['file', 'smb', 'search-ms', 'ms-msdt']);

/** true, wenn das Schema ohne Rückfrage abgelehnt wird. */
export function externesSchemaGesperrt(schema: string): boolean {
  return GESPERRTE_SCHEMATA.has(schema.toLowerCase());
}
