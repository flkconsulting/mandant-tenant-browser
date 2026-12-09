import { session, type Session } from 'electron';

const eingerichtet = new WeakSet<Session>();
const persistente = new Set<Session>();

/** Entfernt Electron- und App-Namen aus dem User-Agent; übrig bleibt der Chrome-User-Agent. */
export function bereinigterUserAgent(ua: string): string {
  return ua.replace(/\s(?:Electron|kunden-browser)\/\S+/gi, '');
}

/** Richtet jede Session einmal ein: User-Agent wie Chrome, Rechtschreibprüfung aus (Downloads: Task 10). */
export function sitzungFuer(partition: string): Session {
  const s = session.fromPartition(partition);
  if (!eingerichtet.has(s)) {
    eingerichtet.add(s);
    s.setUserAgent(bereinigterUserAgent(s.getUserAgent()));
    s.setSpellCheckerEnabled(false);
    if (partition.startsWith('persist:')) persistente.add(s);
  }
  return s;
}

/** Schreibt Cookies und Speicher aller benutzten dauerhaften Sitzungen auf die Platte (vor dem Beenden). */
export function sitzungenSpuelen(): void {
  for (const s of persistente) s.flushStorageData();
}
