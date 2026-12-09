import type { Id, Kunde, Tab } from './model';

export interface OberflaechenStand {
  kunden: Kunde[];
  tabs: Tab[];
  wegwerfTabs: { id: string; kundeId: string; titel: string; url: string }[];
  aktiverKundeId: Id | null;
  aktiverTabId: string | null;
  seitenleisteEingeklappt: boolean;
  hinweis: string | null;
}

export type Befehl =
  | { art: 'kundeAnlegen'; name: string; farbe: string; kuerzel?: string }
  | { art: 'anwenderAnlegen'; kundeId: string; name: string; kuerzel: string; startAdresse?: string }
  | { art: 'kundeWaehlen'; kundeId: string }
  | { art: 'tabOeffnen'; anwenderId: string | 'wegwerf'; kundeId: string }
  | { art: 'tabWaehlen' | 'tabSchliessen' | 'zurueck' | 'vor' | 'neuLaden'; tabId: string }
  | { art: 'navigieren'; tabId: string; eingabe: string }
  | { art: 'ruhenUmschalten'; kundeId: string }
  | { art: 'seitenleisteUmschalten' }
  | { art: 'seitenBereich'; x: number; y: number; width: number; height: number }
  | { art: 'anwenderAendern'; anwenderId: string; name: string; kuerzel: string; startAdresse: string }
  | { art: 'kundeAendern'; kundeId: string; name: string; kuerzel: string; farbe: string; downloadOrdner?: '' }
  | { art: 'downloadOrdnerWaehlen'; kundeId: string }
  | { art: 'favoritUmschalten'; tabId: string }
  | { art: 'favoritEntfernen'; anwenderId: string; url: string }
  | { art: 'anwenderLoeschen'; anwenderId: string }
  | { art: 'kundeLoeschen'; kundeId: string }
  | { art: 'exportieren' }
  | { art: 'importieren' };

export interface KbApi {
  senden(b: Befehl): Promise<void>;
  beiStand(f: (s: OberflaechenStand) => void): void;
}

export const KANAL_BEFEHL = 'kb:befehl';
export const KANAL_STAND = 'kb:stand';
