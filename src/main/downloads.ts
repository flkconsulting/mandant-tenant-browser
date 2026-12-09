import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Kunde } from '../shared/model';

const MAX_DATEINAME = 200;
const RESERVIERT = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Macht einen Namen als Datei- oder Ordnername auf Mac, Windows und Linux tauglich. */
export function ordnerNameBereinigen(name: string, ersatz = 'Kunde', maxLaenge = 80): string {
  // eslint-disable-next-line no-control-regex
  let n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  n = n.replace(/[. ]+$/, '');
  if (n.length > maxLaenge) n = n.slice(0, maxLaenge).replace(/[. ]+$/, '');
  if (n === '' || n === '.' || n === '..') return ersatz;
  if (RESERVIERT.test(n)) n = `_${n}`;
  return n;
}

function downloadsWurzel(): string {
  return (require('electron') as typeof import('electron')).app.getPath('downloads');
}

/**
 * Zielpfad eines Downloads: Ordner des Kunden (eigener Ordner oder `<Downloads>/Kunden-Browser/<Name>`),
 * bei unbekanntem Kunden `<Downloads>/Kunden-Browser/`; bei Namensgleichheit `name (2).ext`.
 */
export function downloadZiel(
  kunde: Kunde | null,
  dateiname: string,
  vorhanden: (p: string) => boolean,
  downloads: string = downloadsWurzel(),
): string {
  const basis = path.join(downloads, 'Kunden-Browser');
  const ordner = !kunde ? basis : kunde.downloadOrdner !== '' ? kunde.downloadOrdner : path.join(basis, ordnerNameBereinigen(kunde.name));
  const roh = ordnerNameBereinigen(path.basename(dateiname.replace(/\\/g, '/')), 'download', 1000);
  let ext = path.extname(roh);
  if (ext.length > 20) ext = '';
  const stamm = (ext ? roh.slice(0, -ext.length) : roh).slice(0, Math.max(1, MAX_DATEINAME - ext.length)).replace(/[. ]+$/, '') || 'download';
  const datei = `${stamm}${ext}`;
  let ziel = path.join(ordner, datei);
  let i = 2;
  for (; vorhanden(ziel) && i < 1000; i++) ziel = path.join(ordner, `${stamm} (${i})${ext}`);
  // Nach der Obergrenze nie einen vorhandenen Pfad liefern: Zufallsendung.
  while (vorhanden(ziel)) ziel = path.join(ordner, `${stamm} (${randomUUID().slice(0, 8)})${ext}`);
  return ziel;
}

/** Wie downloadZiel, reserviert den Pfad aber, bis `freigeben` aufgerufen wird (parallele Downloads gleichen Namens). */
export function downloadZielReservieren(
  kunde: Kunde | null,
  dateiname: string,
  vorhanden: (p: string) => boolean,
  reserviert: Set<string>,
  downloads?: string,
): { ziel: string; freigeben: () => void } {
  const ziel = downloadZiel(kunde, dateiname, (p) => reserviert.has(p) || vorhanden(p), downloads);
  reserviert.add(ziel);
  return { ziel, freigeben: () => void reserviert.delete(ziel) };
}
