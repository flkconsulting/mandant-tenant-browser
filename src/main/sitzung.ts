import fs from 'node:fs';
import path from 'node:path';
import { session, type DownloadItem, type Session } from 'electron';
import type { Kunde } from '../shared/model';
import { berechtigungEntscheiden, externesSchema, externesSchemaGesperrt } from './berechtigung';
import { downloadZielReservieren } from './downloads';

/** Loopback ohne Dienst: selbst wenn eine Prüfung aktiviert würde, geht kein Download ins Netz. */
const KEIN_WOERTERBUCH_SERVER = 'http://127.0.0.1:9/';
const eingerichtet = new WeakSet<Session>();
const reservierteZiele = new Set<string>();
const persistente = new Set<Session>();

/** Entfernt Electron- und App-Namen aus dem User-Agent; übrig bleibt der Chrome-User-Agent. */
export function bereinigterUserAgent(ua: string): string {
  return ua.replace(/\s(?:Electron|mandant-tenant-browser)\/\S+/gi, '');
}

type KundeFuerPartition = (partition: string) => Kunde | null;
let kundeAufloeser: KundeFuerPartition = () => null;

let alleKundenListe: () => readonly Kunde[] = () => [];

/** Main legt fest, wie eine Partition (Anwender oder Wegwerf-Tab) zu ihrem Kunden aufgelöst wird; `alle` dient der Ordnerbenennung. */
export function downloadAufloeserSetzen(f: KundeFuerPartition, alle: () => readonly Kunde[] = () => []): void {
  kundeAufloeser = f;
  alleKundenListe = alle;
}

/** Freier Pfad im Download-Ordner des Kunden für eine Datei, die der MTB selbst schreibt; `freigeben` nach dem Schreiben. */
export function eigenesZiel(kunde: Kunde, dateiname: string): { ziel: string; freigeben: () => void } {
  return downloadZielReservieren(kunde, dateiname, fs.existsSync, reservierteZiele, undefined, alleKundenListe());
}

/** `ziel` null: Ziel konnte nicht angelegt werden, der Download ist abgebrochen. */
type DownloadBeobachter = (item: DownloadItem, kunde: Kunde | null, ziel: string | null) => void;
let downloadBeobachter: DownloadBeobachter = () => undefined;

/** Main erfährt so von jedem Download (für die Download-Anzeige). */
export function downloadBeobachterSetzen(f: DownloadBeobachter): void {
  downloadBeobachter = f;
}

function downloadMelden(item: DownloadItem, kunde: Kunde | null, ziel: string | null): void {
  try {
    downloadBeobachter(item, kunde, ziel);
  } catch (e) {
    console.error('Download-Anzeige fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
  }
}

type ExternFrager = (schema: string, kunde: Kunde | null) => Promise<boolean>;
let externFrager: ExternFrager = async () => false;

/** Main legt fest, wie der Anwender gefragt wird, ob ein externes Programm geöffnet werden darf (nur Schema und Kunde der Sitzung werden übergeben). */
export function externFragerSetzen(f: ExternFrager): void {
  externFrager = f;
}

/** Verwirft alle Daten einer Sitzung (Wegwerf-Tab geschlossen); best effort, ohne Inhalte zu loggen. */
export async function sitzungLeeren(partition: string): Promise<void> {
  try {
    const s = session.fromPartition(partition);
    await s.clearStorageData();
    await s.clearCache();
  } catch {
    console.error('Wegwerf-Sitzung konnte nicht geleert werden.');
  }
}

/** Berechtigungen: Standard ist Ablehnen (Kamera, Mikrofon, Benachrichtigungen, Standort usw.). */
function berechtigungenEinrichten(s: Session, partition: string): void {
  s.setPermissionCheckHandler((_wc, permission) => berechtigungEntscheiden(permission) === 'erlauben');
  s.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const e = berechtigungEntscheiden(permission);
    if (e !== 'fragen') {
      callback(e === 'erlauben');
      return;
    }
    const schema = externesSchema((details as { externalURL?: string }).externalURL);
    if (!schema || externesSchemaGesperrt(schema)) {
      callback(false);
      return;
    }
    externFrager(schema, kundeAufloeser(partition)).then(callback, () => callback(false));
  });
}

/** Richtet jede Session einmal ein: User-Agent wie Chrome, Rechtschreibprüfung aus und Downloads in den Ordner des Kunden. */
export function sitzungFuer(partition: string): Session {
  const s = session.fromPartition(partition);
  if (!eingerichtet.has(s)) {
    eingerichtet.add(s);
    s.setUserAgent(bereinigterUserAgent(s.getUserAgent()));
    berechtigungenEinrichten(s, partition);
    // Keine Rechtschreibprüfung und kein Wörterbuch-Download (Standard wäre das Chromium-CDN); auf macOS ohnehin wirkungslos.
    s.setSpellCheckerEnabled(false);
    s.setSpellCheckerLanguages([]);
    s.setSpellCheckerDictionaryDownloadURL(KEIN_WOERTERBUCH_SERVER);
    s.on('will-download', (_e, item) => {
      let kunde: Kunde | null = null;
      try {
        kunde = kundeAufloeser(partition);
        if (!kunde) console.error('Download aus unbekannter Sitzung: Standardordner.');
        const { ziel, freigeben } = downloadZielReservieren(kunde, item.getFilename(), fs.existsSync, reservierteZiele, undefined, alleKundenListe());
        item.once('done', freigeben);
        try {
          fs.mkdirSync(path.dirname(ziel), { recursive: true });
          item.setSavePath(ziel);
        } catch (e) {
          freigeben();
          throw e;
        }
      } catch {
        item.cancel();
        console.error('Download-Ziel konnte nicht angelegt werden.');
        downloadMelden(item, kunde, null);
        return;
      }
      downloadMelden(item, kunde, item.getSavePath());
    });
    if (partition.startsWith('persist:')) persistente.add(s);
  }
  return s;
}

/** Schreibt Cookies und Speicher aller benutzten dauerhaften Sitzungen auf die Platte (vor dem Beenden). */
export function sitzungenSpuelen(): void {
  for (const s of persistente) s.flushStorageData();
}
