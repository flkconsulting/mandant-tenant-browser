import path from 'node:path';
import type { Kunde } from '../shared/model';

const RESERVIERT = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Macht einen Namen als Datei- oder Ordnername auf Mac, Windows und Linux tauglich. */
export function ordnerNameBereinigen(name: string, ersatz = 'Kunde'): string {
  // eslint-disable-next-line no-control-regex
  let n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  n = n.replace(/[. ]+$/, '');
  if (n.length > 80) n = n.slice(0, 80).replace(/[. ]+$/, '');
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
  const datei = ordnerNameBereinigen(path.basename(dateiname.replace(/\\/g, '/')), 'download');
  const ext = path.extname(datei);
  const stamm = ext ? datei.slice(0, -ext.length) : datei;
  let ziel = path.join(ordner, datei);
  for (let i = 2; vorhanden(ziel) && i < 10_000; i++) ziel = path.join(ordner, `${stamm} (${i})${ext}`);
  return ziel;
}
