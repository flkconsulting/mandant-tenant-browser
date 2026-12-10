import type { Anmeldedaten, AppZustand, Id, SeitenPasswort } from '../shared/model';
import { hostNormalisieren, MAX_ANMELDENAME, MAX_PASSWORT, MAX_SEITEN } from '../shared/anmeldedaten';

export { hostNormalisieren, MAX_ANMELDENAME, MAX_PASSWORT, MAX_SEITEN };

const text = (v: unknown, max: number): string => (typeof v === 'string' && v.length <= max ? v : '');

/** Reine Bereinigung beim Laden: ungültige Einträge entfallen; alles leer ergibt `undefined`. */
export function anmeldedatenBereinigen(v: unknown): Anmeldedaten | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const seiten: SeitenPasswort[] = [];
  if (Array.isArray(o.seiten)) {
    for (const s of o.seiten) {
      if (seiten.length >= MAX_SEITEN) break;
      if (typeof s !== 'object' || s === null) continue;
      const e = s as Record<string, unknown>;
      const host = hostNormalisieren(e.host);
      if (host === null || typeof e.passwort !== 'string' || e.passwort.length > MAX_PASSWORT) continue;
      if (seiten.some((x) => x.host === host)) continue;
      seiten.push({ host, passwort: e.passwort });
    }
  }
  const r: Anmeldedaten = { anmeldename: text(o.anmeldename, MAX_ANMELDENAME), passwort: text(o.passwort, MAX_PASSWORT), seiten };
  return r.anmeldename === '' && r.passwort === '' && seiten.length === 0 ? undefined : r;
}

/** Ersetzt die Anmeldedaten eines Anwenders vollständig; bei Hinweis bleibt `z` das Eingabeobjekt. */
export function anmeldedatenSetzen(
  z: AppZustand,
  anwenderId: Id,
  daten: Anmeldedaten,
): { z: AppZustand; hinweis: string | null } {
  if (!z.kunden.some((k) => k.anwender.some((a) => a.id === anwenderId))) return { z, hinweis: null };
  if (daten.seiten.length > MAX_SEITEN) return { z, hinweis: `Höchstens ${MAX_SEITEN} Seiten` };
  if (daten.seiten.some((s) => hostNormalisieren(s.host) === null)) return { z, hinweis: 'Ungültige Seite' };
  const neu = anmeldedatenBereinigen(daten);
  return {
    z: {
      ...z,
      kunden: z.kunden.map((k) => ({
        ...k,
        anwender: k.anwender.map((a) => {
          if (a.id !== anwenderId) return a;
          const { anmeldedaten: _alt, ...rest } = a;
          return neu ? { ...rest, anmeldedaten: neu } : rest;
        }),
      })),
    },
    hinweis: null,
  };
}

/** D-14: genau dieser Host, sonst Standard-Passwort; kein `www`, keine Subdomänen. */
export function passwortWaehlen(
  daten: Anmeldedaten | undefined,
  host: string | null,
): { passwort: string; quelle: 'standard' | 'seite' } | null {
  if (!daten) return null;
  const s = host === null ? undefined : daten.seiten.find((x) => x.host === host);
  const r = s ? { passwort: s.passwort, quelle: 'seite' as const } : { passwort: daten.passwort, quelle: 'standard' as const };
  return r.passwort === '' ? null : r;
}
