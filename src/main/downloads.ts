import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Kunde } from '../shared/model';

const MAX_DATEINAME = 200;
const RESERVIERT = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Macht einen Namen als Datei- oder Ordnername auf Mac, Windows und Linux tauglich. */
export function ordnerNameBereinigen(name: string, ersatz = 'Kunde', maxLaenge = 80): string {
  // Steuerzeichen (C0, C1) und Zeichen, die die Schreibrichtung umkehren: Letztere täuschen sonst
  // eine andere Endung vor (z. B. „rechnung<RLO>fdp.exe“ erscheint als „rechnungexe.pdf“).
  // eslint-disable-next-line no-control-regex
  let n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '_').trim();
  n = n.replace(/[. ]+$/, '');
  if (n.length > maxLaenge) n = n.slice(0, maxLaenge).replace(/[. ]+$/, '');
  if (n === '' || n === '.' || n === '..') return ersatz;
  if (RESERVIERT.test(n)) n = `_${n}`;
  return n;
}

/**
 * Ordnername eines Kunden: der bereinigte Name, solange kein anderer Kunde auf denselben Namen
 * (ohne Beachtung der Groß-/Kleinschreibung, wegen Mac und Windows) abgebildet wird; sonst für jeden
 * Beteiligten `<bereinigt>-<erste 8 Zeichen der ID>`.
 */
export function kundenOrdnerName(kunde: Kunde, alle: readonly Kunde[]): string {
  const name = ordnerNameBereinigen(kunde.name);
  const schluessel = name.toLowerCase();
  const kollision = alle.some((k) => k.id !== kunde.id && ordnerNameBereinigen(k.name).toLowerCase() === schluessel);
  return kollision ? `${name}-${kunde.id.slice(0, 8)}` : name;
}

function downloadsWurzel(): string {
  return (require('electron') as typeof import('electron')).app.getPath('downloads');
}

/**
 * Zielpfad eines Downloads: Ordner des Kunden (eigener Ordner oder `<Downloads>/Mandant-Tenant-Browser/<Name>`, bei Namenskollision mit Kürzel der ID),
 * bei unbekanntem Kunden `<Downloads>/Mandant-Tenant-Browser/`; bei Namensgleichheit `name (2).ext`.
 */
export function downloadZiel(
  kunde: Kunde | null,
  dateiname: string,
  vorhanden: (p: string) => boolean,
  downloads: string = downloadsWurzel(),
  alleKunden: readonly Kunde[] = [],
): string {
  const basis = path.join(downloads, 'Mandant-Tenant-Browser');
  const ordner = !kunde ? basis : kunde.downloadOrdner !== '' ? kunde.downloadOrdner : path.join(basis, kundenOrdnerName(kunde, alleKunden));
  // Ohne Längengrenze bereinigen: gekürzt wird erst der Stamm, damit die Endung erhalten bleibt.
  const roh = ordnerNameBereinigen(path.basename(dateiname.replace(/\\/g, '/')), 'download', Infinity);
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
  alleKunden: readonly Kunde[] = [],
): { ziel: string; freigeben: () => void } {
  const ziel = downloadZiel(kunde, dateiname, (p) => reserviert.has(p) || vorhanden(p), downloads, alleKunden);
  reserviert.add(ziel);
  return { ziel, freigeben: () => void reserviert.delete(ziel) };
}
