import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { istAnwenderPartition } from './partition';
import type { Verschluesselung } from './store';

/** Gespeicherte Form eines Sitzungs-Cookies (ohne Ablaufdatum). */
export interface GesicherterCookie {
  name: string;
  value: string;
  domain: string;
  hostOnly: boolean;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: 'unspecified' | 'no_restriction' | 'lax' | 'strict';
}

interface CookieEintrag extends GesicherterCookie {
  expirationDate?: number;
}

/** Schmale Sicht auf `session.cookies`, damit Tests eine Attrappe einsetzen können. */
export interface CookieZugriff {
  get(filter: Record<string, never>): Promise<CookieEintrag[]>;
  set(details: {
    url: string;
    name: string;
    value: string;
    domain?: string;
    path: string;
    secure: boolean;
    httpOnly: boolean;
    sameSite: GesicherterCookie['sameSite'];
  }): Promise<void>;
}

export type CookieZugriffFuer = (partition: string) => CookieZugriff;

const standardZugriff: CookieZugriffFuer = (partition) =>
  (require('./sitzung') as typeof import('./sitzung')).sitzungFuer(partition).cookies as unknown as CookieZugriff;

interface Datei {
  version: 1;
  partitionen: Record<string, GesicherterCookie[]>;
}

const SAME_SITE = new Set(['unspecified', 'no_restriction', 'lax', 'strict']);

function istCookie(x: unknown): x is GesicherterCookie {
  if (typeof x !== 'object' || x === null) return false;
  const c = x as Record<string, unknown>;
  return (
    typeof c.name === 'string' &&
    typeof c.value === 'string' &&
    typeof c.domain === 'string' &&
    c.domain.length > 0 &&
    typeof c.path === 'string' &&
    typeof c.secure === 'boolean' &&
    typeof c.httpOnly === 'boolean' &&
    typeof c.hostOnly === 'boolean' &&
    typeof c.sameSite === 'string' &&
    SAME_SITE.has(c.sameSite)
  );
}

/** Sichert alle Cookies ohne Ablaufdatum der übergebenen Anwender-Partitionen verschlüsselt. Wirft nie. */
export async function sichern(
  partitionen: string[],
  v: Verschluesselung,
  datei: string,
  zugriff: CookieZugriffFuer = standardZugriff,
): Promise<void> {
  try {
    if (!(await v.verfuegbar())) {
      console.error('Sitzungs-Cookies nicht gesichert: Verschlüsselung nicht verfügbar.');
      return;
    }
    const inhalt: Datei = { version: 1, partitionen: {} };
    for (const p of partitionen) {
      if (!istAnwenderPartition(p)) continue;
      try {
        const alle = await zugriff(p).get({});
        inhalt.partitionen[p] = alle
          .filter((c) => c.expirationDate === undefined)
          .map((c) => ({
            name: c.name,
            value: c.value,
            domain: c.domain,
            hostOnly: c.hostOnly,
            path: c.path,
            secure: c.secure,
            httpOnly: c.httpOnly,
            sameSite: c.sameSite,
          }));
      } catch {
        console.error('Sitzungs-Cookies einer Partition konnten nicht gelesen werden.');
      }
    }
    const daten = await v.verschluesseln(JSON.stringify(inhalt));
    await mkdir(dirname(datei), { recursive: true });
    const tmp = `${datei}.tmp`;
    await writeFile(tmp, daten);
    await rename(tmp, datei);
  } catch {
    console.error('Sitzungs-Cookies konnten nicht gesichert werden.');
  }
}

/** Setzt gesicherte Cookies nur in die übergebenen Anwender-Partitionen zurück. Wirft nie. */
export async function wiederherstellen(
  v: Verschluesselung,
  datei: string,
  partitionen: string[],
  zugriff: CookieZugriffFuer = standardZugriff,
): Promise<void> {
  let inhalt: Datei;
  try {
    let daten: Buffer;
    try {
      daten = await readFile(datei);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') console.error('Sitzungs-Cookies nicht lesbar; übersprungen.');
      return;
    }
    const { text } = await v.entschluesseln(daten);
    const parsed = JSON.parse(text) as Partial<Datei> | null;
    if (!parsed || parsed.version !== 1 || typeof parsed.partitionen !== 'object' || parsed.partitionen === null) {
      console.error('Sitzungs-Cookies haben ein unbekanntes Format; übersprungen.');
      return;
    }
    inhalt = parsed as Datei;
  } catch {
    console.error('Sitzungs-Cookies konnten nicht entschlüsselt werden; übersprungen.');
    return;
  }
  let fehler = 0;
  for (const p of partitionen) {
    if (!istAnwenderPartition(p)) continue;
    const liste = inhalt.partitionen[p];
    if (!Array.isArray(liste)) continue;
    let z: CookieZugriff;
    try {
      z = zugriff(p);
    } catch {
      fehler++;
      continue;
    }
    for (const c of liste) {
      if (!istCookie(c)) {
        fehler++;
        continue;
      }
      try {
        const host = c.domain.replace(/^\./, '');
        await z.set({
          url: `${c.secure ? 'https' : 'http'}://${host}${c.path}`,
          name: c.name,
          value: c.value,
          ...(c.hostOnly ? {} : { domain: c.domain }),
          path: c.path,
          secure: c.secure,
          httpOnly: c.httpOnly,
          sameSite: c.sameSite,
        });
      } catch {
        fehler++;
      }
    }
  }
  if (fehler > 0) console.error(`${fehler} Sitzungs-Cookie(s) konnten nicht wiederhergestellt werden.`);
}
