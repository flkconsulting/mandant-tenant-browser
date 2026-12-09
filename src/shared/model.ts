export type Id = string; // crypto.randomUUID()

export interface Favorit {
  titel: string;
  url: string;
}

export interface Anwender {
  id: Id;
  kundeId: Id;
  name: string;
  kuerzel: string;
  startAdressen: string[];
  favoriten: Favorit[];
}

export interface Kunde {
  id: Id;
  name: string;
  kuerzel: string;
  farbe: string;
  ruhend: boolean;
  /** Leer = Standardordner (wird in Task 10 aufgelöst). */
  downloadOrdner: string;
  anwender: Anwender[];
}

export interface Tab {
  id: Id;
  anwenderId: Id;
  url: string;
  titel: string;
  zuletztAngesehen: number;
  geschlafen: boolean;
}

export interface AppZustand {
  version: 1;
  kunden: Kunde[];
  tabs: Tab[];
  aktiverKundeId: Id | null;
  aktiverTabId: Id | null;
  seitenleisteEingeklappt: boolean;
  /** Partitionsnamen, deren Daten noch zu löschen sind. */
  ausstehendeLoeschungen: string[];
  einstellungen: { tabSchlafMinuten: number };
}
