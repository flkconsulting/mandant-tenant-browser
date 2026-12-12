import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Kunde } from '../shared/model';

const MAX_DATEINAME = 200;
const RESERVIERT = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
/** Obergrenze für Ordnernamen in Bytes (UTF-8): Mac und Linux erlauben 255 Bytes je Namen. */
const MAX_ORDNER_BYTES = 240;

/** Kürzt auf höchstens `maxZeichen` Zeichen und `maxBytes` Bytes (UTF-8), ohne ein Zeichen zu zerteilen. */
function kuerzen(text: string, maxZeichen: number, maxBytes: number): string {
  let aus = '';
  let zeichen = 0;
  let bytes = 0;
  for (const z of text) {
    const b = Buffer.byteLength(z);
    if (zeichen + 1 > maxZeichen || bytes + b > maxBytes) break;
    aus += z;
    zeichen++;
    bytes += b;
  }
  return aus;
}

/** Vergleichsschlüssel für Ordnernamen: Mac und Windows unterscheiden weder Groß-/Kleinschreibung noch (Mac) die Unicode-Normalform. */
function ordnerSchluessel(name: string): string {
  return name.normalize('NFC').toLowerCase();
}

/** Macht einen Namen als Datei- oder Ordnername auf Mac, Windows und Linux tauglich. */
export function ordnerNameBereinigen(name: string, ersatz = 'Kunde', maxLaenge = 80): string {
  // Steuerzeichen (C0, C1) und Zeichen, die die Schreibrichtung umkehren: Letztere täuschen sonst
  // eine andere Endung vor (z. B. „rechnung<RLO>fdp.exe“ erscheint als „rechnungexe.pdf“).
  // eslint-disable-next-line no-control-regex
  let n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '_').trim();
  n = n.replace(/[. ]+$/, '');
  const gekuerzt = kuerzen(n, maxLaenge, maxLaenge === Infinity ? Infinity : MAX_ORDNER_BYTES);
  if (gekuerzt !== n) n = gekuerzt.replace(/[. ]+$/, '');
  if (n === '' || n === '.' || n === '..') return ersatz;
  if (RESERVIERT.test(n)) n = `_${n}`;
  return n;
}

/**
 * Ordnername eines Kunden: der bereinigte Name, solange kein anderer Kunde auf denselben Namen
 * (ohne Beachtung der Groß-/Kleinschreibung und der Unicode-Normalform, wegen Mac und Windows) abgebildet wird; sonst für jeden
 * Beteiligten `<bereinigt>-<erste 8 Zeichen der ID>`.
 */
export function kundenOrdnerName(kunde: Kunde, alle: readonly Kunde[]): string {
  const name = ordnerNameBereinigen(kunde.name);
  const schluessel = ordnerSchluessel(name);
  const kollision = alle.some((k) => k.id !== kunde.id && ordnerSchluessel(ordnerNameBereinigen(k.name)) === schluessel);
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
  // Gekürzt nach Bytes (UTF-8) und ganzen Zeichen: Mac und Linux erlauben 255 Bytes je Dateiname.
  const stamm = kuerzen(ext ? roh.slice(0, -ext.length) : roh, Infinity, Math.max(1, MAX_DATEINAME - Buffer.byteLength(ext))).replace(/[. ]+$/, '') || 'download';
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
