import type { TabLage } from '../shared/api';

/** Chromium-Fehlercodes (net::ERR_…) in Klartext; nie mit Adresse, sie kann Daten enthalten. */
export function ladefehlerText(code: number): string {
  if (code === -106) return 'Keine Internetverbindung.';
  if (code === -105 || code === -137) return 'Die Adresse wurde nicht gefunden.';
  if (code === -102) return 'Der Server lehnt die Verbindung ab.';
  if (code === -7 || code === -118) return 'Der Server antwortet nicht.';
  if (code <= -200 && code > -300) return 'Das Zertifikat der Seite ist ungültig oder fehlt. Der MTB öffnet sie deshalb nicht.';
  return `Die Seite konnte nicht geladen werden (Fehler ${code}).`;
}

export type LageEreignis =
  | { art: 'start' | 'stopp' | 'absturz' | 'haengt' | 'antwortet' }
  | { art: 'fehler'; code: number };

/** ERR_ABORTED: abgebrochen, durch eine neue Seite ersetzt oder als Download übernommen; kein Fehler. */
const ABGEBROCHEN = -3;

/** Nächste Lage eines Tabs; null = alles in Ordnung. */
export function naechsteLage(alt: TabLage | null, e: LageEreignis): TabLage | null {
  switch (e.art) {
    case 'start':
      return { art: 'laedt' };
    case 'stopp':
      return alt?.art === 'laedt' ? null : alt;
    case 'fehler':
      return e.code === ABGEBROCHEN ? alt : { art: 'fehler', text: ladefehlerText(e.code) };
    case 'absturz':
      return { art: 'fehler', text: 'Die Seite ist abgestürzt.' };
    case 'haengt':
      return { art: 'haengt', text: 'Die Seite reagiert nicht.' };
    case 'antwortet':
      return alt?.art === 'haengt' ? null : alt;
  }
}
