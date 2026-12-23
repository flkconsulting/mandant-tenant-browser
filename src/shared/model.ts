export type Id = string; // crypto.randomUUID()

export interface Favorit {
  titel: string;
  url: string;
  /** Name eines Ordners aus `Anwender.favoritenOrdner`; fehlt = direkt in der Leiste. */
  ordner?: string;
}

export interface SeitenPasswort {
  /** Genauer Host, klein geschrieben, ohne Schema/Pfad/Port (Punycode). */
  host: string;
  passwort: string;
}

export interface Anmeldedaten {
  anmeldename: string;
  /** Standard-Passwort; wird nicht getrimmt. */
  passwort: string;
  seiten: SeitenPasswort[];
}

export interface Anwender {
  id: Id;
  kundeId: Id;
  name: string;
  kuerzel: string;
  startAdressen: string[];
  favoriten: Favorit[];
  favoritenOrdner: string[];
  anmeldedaten?: Anmeldedaten;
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
  /** Zoomfaktor (1.5 = 150 %); fehlt = 100 %. */
  zoom?: number;
}

export interface AppZustand {
  version: 1;
  kunden: Kunde[];
  tabs: Tab[];
  aktiverKundeId: Id | null;
  aktiverTabId: Id | null;
  seitenleisteEingeklappt: boolean;
  /** Globale Einstellung: Favoritenleiste unter der Adresszeile ausgeblendet. */
  favoritenleisteAusgeblendet: boolean;
  /** Partitionsnamen, deren Daten noch zu löschen sind. */
  ausstehendeLoeschungen: string[];
  einstellungen: { tabSchlafMinuten: number };
}
