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

type Gelesen = { art: 'fehlt' } | { art: 'fehler' } | { art: 'ok'; inhalt: Datei };

async function lesen(v: Verschluesselung, datei: string): Promise<Gelesen> {
  let daten: Buffer;
  try {
    daten = await readFile(datei);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { art: 'fehlt' };
    console.error('Sitzungs-Cookies nicht lesbar; übersprungen.');
    return { art: 'fehler' };
  }
  try {
    const { text } = await v.entschluesseln(daten);
    const parsed = JSON.parse(text) as Partial<Datei> | null;
    if (!parsed || parsed.version !== 1 || typeof parsed.partitionen !== 'object' || parsed.partitionen === null) {
      console.error('Sitzungs-Cookies haben ein unbekanntes Format; übersprungen.');
      return { art: 'fehler' };
    }
    return { art: 'ok', inhalt: parsed as Datei };
  } catch {
    console.error('Sitzungs-Cookies konnten nicht entschlüsselt werden; übersprungen.');
    return { art: 'fehler' };
  }
}

async function schreiben(v: Verschluesselung, datei: string, inhalt: Datei): Promise<void> {
  const daten = await v.verschluesseln(JSON.stringify(inhalt));
  await mkdir(dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp`;
  await writeFile(tmp, daten);
  await rename(tmp, datei);
}

/** Ergebnis des Wiederherstellens beim Start; steuert, was beim Beenden von der Datei erhalten bleibt. */
export interface Schonung {
  /** Datei war vorhanden, aber nicht lesbar: beim Beenden nicht überschreiben. */
  alles: boolean;
  /** Partitionen mit Fehlern beim Wiederherstellen: bisheriger Eintrag bleibt erhalten. */
  partitionen: string[];
}

/**
 * Schonung für die Zeit nach dem Start: Wurde der Zustand nicht normal geladen (leer, beiseitegelegt oder
 * gesperrt), kennt die App keine Partitionen; die Sicherung darf dann nie schrumpfen.
 */
export function schonungNachStart(wiederhergestellt: Schonung, zustandNormalGeladen: boolean): Schonung {
  return zustandNormalGeladen ? wiederhergestellt : { alles: true, partitionen: [] };
}

/**
 * Sichert alle Cookies ohne Ablaufdatum der übergebenen Anwender-Partitionen verschlüsselt. Wirft nie.
 * Der bisherige Eintrag einer Partition bleibt erhalten, wenn ihr Lesen fehlschlägt oder sie unter `schonung` fällt.
 */
export async function sichern(
  partitionen: string[],
  v: Verschluesselung,
  datei: string,
  zugriff: CookieZugriffFuer = standardZugriff,
  schonung: Schonung = { alles: false, partitionen: [] },
): Promise<void> {
  try {
    if (schonung.alles) {
      console.error('Sitzungs-Cookies nicht gesichert: vorhandene Datei war beim Start nicht lesbar und bleibt unverändert.');
      return;
    }
    if (!(await v.verfuegbar())) {
      console.error('Sitzungs-Cookies nicht gesichert: Verschlüsselung nicht verfügbar.');
      return;
    }
    const bisher = await lesen(v, datei);
    if (bisher.art === 'fehler') {
      console.error('Sitzungs-Cookies nicht gesichert: vorhandene Datei nicht lesbar und bleibt unverändert.');
      return;
    }
    const alt = bisher.art === 'ok' ? bisher.inhalt.partitionen : {};
    const behalten = new Set(schonung.partitionen);
    const inhalt: Datei = { version: 1, partitionen: {} };
    for (const p of partitionen) {
      if (!istAnwenderPartition(p)) continue;
      const frueher = alt[p];
      const schonen = behalten.has(p);
      let live: GesicherterCookie[] | null = null;
      try {
        const alle = await zugriff(p).get({});
        live = alle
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
        console.error('Sitzungs-Cookies einer Partition konnten nicht gelesen werden; bisheriger Stand bleibt.');
      }
      // Der Live-Stand gewinnt, sobald er Sitzungs-Cookies hat; der alte Eintrag bleibt nur, wenn live nichts liefert.
      if (live !== null && (live.length > 0 || !schonen)) inhalt.partitionen[p] = live;
      else if (Array.isArray(frueher)) inhalt.partitionen[p] = frueher;
    }
    await schreiben(v, datei, inhalt);
  } catch {
    console.error('Sitzungs-Cookies konnten nicht gesichert werden.');
  }
}

/** Entfernt die Einträge gelöschter Partitionen aus der Datei (verschlüsselte Cookies dürfen nicht liegen bleiben). Wirft nie. */
export async function partitionenEntfernen(v: Verschluesselung, datei: string, partitionen: string[]): Promise<void> {
  try {
    if (partitionen.length === 0) return;
    const g = await lesen(v, datei);
    if (g.art !== 'ok') return;
    if (!partitionen.some((p) => p in g.inhalt.partitionen)) return;
    for (const p of partitionen) delete g.inhalt.partitionen[p];
    await schreiben(v, datei, g.inhalt);
  } catch {
    console.error('Sitzungs-Cookies gelöschter Anwender konnten nicht entfernt werden.');
  }
}

/** Setzt gesicherte Cookies nur in die übergebenen Anwender-Partitionen zurück. Wirft nie. */
export async function wiederherstellen(
  v: Verschluesselung,
  datei: string,
  partitionen: string[],
  zugriff: CookieZugriffFuer = standardZugriff,
): Promise<Schonung> {
  const g = await lesen(v, datei);
  if (g.art === 'fehler') return { alles: true, partitionen: [] };
  if (g.art === 'fehlt') return { alles: false, partitionen: [] };
  const inhalt = g.inhalt;
  const schlecht: string[] = [];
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
      schlecht.push(p);
      continue;
    }
    for (const c of liste) {
      if (!istCookie(c)) {
        // Nie wiederherstellbar: zählt als Fehler im Protokoll, schont die Partition aber nicht.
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
        if (!schlecht.includes(p)) schlecht.push(p);
      }
    }
  }
  if (fehler > 0) console.error(`${fehler} Sitzungs-Cookie(s) konnten nicht wiederhergestellt werden.`);
  return { alles: false, partitionen: schlecht };
}
