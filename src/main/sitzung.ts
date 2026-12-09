import fs from 'node:fs';
import path from 'node:path';
import { session, type Session } from 'electron';
import type { Kunde } from '../shared/model';
import { downloadZielReservieren } from './downloads';

const eingerichtet = new WeakSet<Session>();
const reservierteZiele = new Set<string>();
const persistente = new Set<Session>();

/** Entfernt Electron- und App-Namen aus dem User-Agent; übrig bleibt der Chrome-User-Agent. */
export function bereinigterUserAgent(ua: string): string {
  return ua.replace(/\s(?:Electron|kunden-browser)\/\S+/gi, '');
}

type KundeFuerPartition = (partition: string) => Kunde | null;
let kundeAufloeser: KundeFuerPartition = () => null;

/** Main legt fest, wie eine Partition (Anwender oder Wegwerf-Tab) zu ihrem Kunden aufgelöst wird. */
export function downloadAufloeserSetzen(f: KundeFuerPartition): void {
  kundeAufloeser = f;
}

/** Richtet jede Session einmal ein: User-Agent wie Chrome, Rechtschreibprüfung aus und Downloads in den Ordner des Kunden. */
export function sitzungFuer(partition: string): Session {
  const s = session.fromPartition(partition);
  if (!eingerichtet.has(s)) {
    eingerichtet.add(s);
    s.setUserAgent(bereinigterUserAgent(s.getUserAgent()));
    s.setSpellCheckerEnabled(false);
    s.on('will-download', (_e, item) => {
      try {
        const kunde = kundeAufloeser(partition);
        if (!kunde) console.error('Download aus unbekannter Sitzung: Standardordner.');
        const { ziel, freigeben } = downloadZielReservieren(kunde, item.getFilename(), fs.existsSync, reservierteZiele);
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
      }
    });
    if (partition.startsWith('persist:')) persistente.add(s);
  }
  return s;
}

/** Schreibt Cookies und Speicher aller benutzten dauerhaften Sitzungen auf die Platte (vor dem Beenden). */
export function sitzungenSpuelen(): void {
  for (const s of persistente) s.flushStorageData();
}
