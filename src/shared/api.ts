import type { Anmeldedaten, Anwender, Id, Kunde, Tab } from './model';

export interface AnmeldungInfo {
  name: boolean;
  passwort: boolean;
  seiten: number;
}

export type AnwenderAnsicht = Omit<Anwender, 'anmeldedaten'> & { anmeldung: AnmeldungInfo };
export type KundeAnsicht = Omit<Kunde, 'anwender'> & { anwender: AnwenderAnsicht[] };

export type DownloadStatus = 'laeuft' | 'fertig' | 'abgebrochen' | 'fehler';

/** Ein Download für die Download-Blase; `kundeId` null = Herkunft unbekannt (Standardordner). */
export interface DownloadAnsicht {
  id: string;
  kundeId: string | null;
  datei: string;
  ordner: string;
  status: DownloadStatus;
  empfangen: number;
  /** 0 = Größe unbekannt. */
  gesamt: number;
  /** false bei Programmen und Skripten: nur „Im Ordner zeigen“. */
  oeffnenErlaubt: boolean;
}

/** Lage eines geladenen Tabs; fehlt = in Ordnung. */
export type TabLage = { art: 'laedt' } | { art: 'fehler' | 'haengt'; text: string };

export interface OberflaechenStand {
  kunden: KundeAnsicht[];
  tabs: Tab[];
  wegwerfTabs: { id: string; kundeId: string; titel: string; url: string; zoom?: number }[];
  /** Tabs, die gerade in einem eigenen Fenster stehen (nicht in der Tab-Leiste). */
  eigeneFenster: string[];
  aktiverKundeId: Id | null;
  aktiverTabId: string | null;
  seitenleisteEingeklappt: boolean;
  favoritenleisteAusgeblendet: boolean;
  hinweis: string | null;
  tabLage: Record<string, TabLage>;
  /** Suche auf der Seite des aktiven Tabs; null = geschlossen. */
  seitensuche: { text: string; treffer: number; nummer: number } | null;
  downloads: DownloadAnsicht[];
  /** Download-Blase unter dem Symbol der Werkzeugleiste ist offen. */
  downloadBlaseOffen: boolean;
  /** Version der Anwendung (app.getVersion), unten in der Seitenleiste. */
  version: string;
}

export type ZoomRichtung = 'groesser' | 'kleiner' | 'zuruecksetzen';

/** 'neu' = Text geändert, sonst nächster oder vorheriger Treffer. */
export type SuchRichtung = 'neu' | 'weiter' | 'zurueck';
export const MAX_SUCHTEXT = 200;

export type MenueZiel =
  | { art: 'favorit'; url: string }
  | { art: 'ordner'; name: string }
  | { art: 'ordnerOeffnen'; name: string }
  | { art: 'leiste' };

/** Main bittet die Oberfläche um eine Texteingabe (Umbenennen, neuer Ordner) oder öffnet die Schnellsuche. */
export type Aufforderung =
  | { art: 'sucheOeffnen' }
  | { art: 'seitensucheFokus' }
  | { art: 'favoritUmbenennen'; anwenderId: string; url: string; titel: string }
  | { art: 'ordnerUmbenennen'; anwenderId: string; name: string }
  | { art: 'ordnerAnlegen'; anwenderId: string };

export type Befehl =
  | { art: 'kundeAnlegen'; name: string; farbe: string; kuerzel?: string }
  | { art: 'anwenderAnlegen'; kundeId: string; name: string; kuerzel: string; startAdresse?: string; anmeldedaten?: Anmeldedaten }
  | { art: 'kundeWaehlen'; kundeId: string }
  | { art: 'tabOeffnen'; anwenderId: string | 'wegwerf'; kundeId: string }
  | { art: 'tabWaehlen' | 'tabSchliessen' | 'zurueck' | 'vor' | 'neuLaden' | 'ladenAbbrechen'; tabId: string }
  /** Suche auf der Seite; den Tab kennt der Hauptprozess. */
  | { art: 'seitensuche'; text: string; richtung: SuchRichtung }
  | { art: 'seitensucheBeenden' }
  | { art: 'zoom'; tabId: string; richtung: ZoomRichtung }
  | { art: 'navigieren'; tabId: string; eingabe: string }
  /** Reiht den Tab vor `vorTabId` ein; null = hinter den letzten Tab des Kunden. */
  | { art: 'tabVerschieben'; tabId: string; vorTabId: string | null }
  | { art: 'tabMenue'; tabId: string; x: number; y: number }
  | { art: 'ruhenUmschalten'; kundeId: string }
  | { art: 'seitenleisteUmschalten' }
  | { art: 'favoritenleisteUmschalten' }
  | { art: 'seitenBereich'; x: number; y: number; width: number; height: number }
  | { art: 'anwenderAendern'; anwenderId: string; name: string; kuerzel: string; startAdresse: string }
  | { art: 'kundeAendern'; kundeId: string; name: string; kuerzel: string; farbe: string; downloadOrdner?: '' }
  | { art: 'downloadOrdnerWaehlen'; kundeId: string }
  | { art: 'downloadsUmschalten' }
  | { art: 'favoritSetzen'; tabId: string; titel: string; ordner: string | null }
  | { art: 'favoritUmbenennen'; anwenderId: string; url: string; titel: string }
  | { art: 'favoritVerschieben'; anwenderId: string; url: string; ordner: string | null }
  | { art: 'ordnerAnlegen'; anwenderId: string; name: string }
  | { art: 'ordnerUmbenennen'; anwenderId: string; alt: string; neu: string }
  | { art: 'ordnerEntfernen'; anwenderId: string; name: string }
  | { art: 'favoritenMenue'; anwenderId: string; ziel: MenueZiel; x: number; y: number }
  | { art: 'favoritEntfernen'; anwenderId: string; url: string }
  | { art: 'anwenderLoeschen'; anwenderId: string }
  | { art: 'kundeLoeschen'; kundeId: string }
  | { art: 'anmeldedatenSetzen'; anwenderId: string; anmeldedaten: Anmeldedaten }
  | { art: 'anmeldungEinsetzen'; anwenderId: string; aktion: 'name' | 'passwort' }
  | { art: 'exportieren' }
  | { art: 'importieren' };

export interface KbApi {
  senden(b: Befehl): Promise<void>;
  beiStand(f: (s: OberflaechenStand) => void): void;
  beiAufforderung(f: (a: Aufforderung) => void): void;
  /** `null` = Anwender unbekannt oder Anfrage abgewiesen. */
  anmeldedatenLesen(anwenderId: string): Promise<Anmeldedaten | null>;
  /** Zielzeile für den Einsetz-Knopf; enthält nie einen Wert. */
  anmeldungZiel(anwenderId: string): Promise<string>;
}

/** Befehle der Download-Blase (eigene Ansicht über der Seite, eigener Kanal); der Kunde kommt nie aus der Blase. */
export type BlasenBefehl =
  | { art: 'downloadOeffnen' | 'downloadZeigen' | 'downloadAbbrechen'; downloadId: string }
  | { art: 'downloadsAufraeumen' }
  | { art: 'blaseHoehe'; hoehe: number }
  | { art: 'blaseZeiger'; drin: boolean }
  | { art: 'blaseSchliessen' };

/** Downloads des gewählten Kunden (und ohne bekannten Kunden), neueste zuerst. */
export interface BlasenStand {
  downloads: DownloadAnsicht[];
}

export interface BlasenApi {
  senden(b: BlasenBefehl): Promise<void>;
  beiStand(f: (s: BlasenStand) => void): void;
}

/** Befehle der Leiste eines eigenen Tab-Fensters; welcher Tab gemeint ist, bestimmt der Hauptprozess am Absender. */
export type TabfensterBefehl =
  | { art: 'zurueck' | 'vor' | 'neuLaden' | 'ladenAbbrechen' | 'zoomZuruecksetzen' | 'zurueckholen' }
  | { art: 'navigieren'; eingabe: string };

export interface TabfensterStand {
  kunde: string;
  farbe: string;
  kuerzel: string;
  anwender: string;
  wegwerf: boolean;
  url: string;
  laedt: boolean;
  zoom: number;
  hinweis: string | null;
}

export interface TabfensterApi {
  senden(b: TabfensterBefehl): Promise<void>;
  beiStand(f: (s: TabfensterStand) => void): void;
}

export const KANAL_BEFEHL = 'kb:befehl';
export const KANAL_STAND = 'kb:stand';
export const KANAL_AUFFORDERUNG = 'kb:aufforderung';
export const KANAL_ANMELDEDATEN = 'kb:anmeldedaten';
export const KANAL_ANMELDUNG_ZIEL = 'kb:anmeldung-ziel';
export const KANAL_BLASE = 'kb:blase';
export const KANAL_BLASE_STAND = 'kb:blase-stand';
export const KANAL_TABFENSTER = 'kb:tabfenster';
export const KANAL_TABFENSTER_STAND = 'kb:tabfenster-stand';
