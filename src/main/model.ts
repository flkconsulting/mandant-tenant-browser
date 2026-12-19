import { randomUUID } from 'node:crypto';
import type { Anwender, AppZustand, Favorit, Id, Kunde, Tab } from '../shared/model';
import { favoritAdresse } from '../shared/adresse';
import { kuerzelVorschlag } from '../shared/kuerzel';
import { partitionFuer } from './partition';

export function leererZustand(): AppZustand {
  return {
    version: 1,
    kunden: [],
    tabs: [],
    aktiverKundeId: null,
    aktiverTabId: null,
    seitenleisteEingeklappt: false,
    favoritenleisteAusgeblendet: false,
    ausstehendeLoeschungen: [],
    einstellungen: { tabSchlafMinuten: 30 },
  };
}

export { kuerzelVorschlag };

export function kundeAnlegen(
  z: AppZustand,
  p: { name: string; farbe: string; downloadOrdner: string; kuerzel?: string },
): { z: AppZustand; kunde: Kunde } {
  const kunde: Kunde = {
    id: randomUUID(),
    name: p.name,
    kuerzel: p.kuerzel ?? kuerzelVorschlag(p.name),
    farbe: p.farbe,
    ruhend: false,
    downloadOrdner: p.downloadOrdner,
    anwender: [],
  };
  return { z: { ...z, kunden: [...z.kunden, kunde] }, kunde };
}

export function anwenderAnlegen(
  z: AppZustand,
  kundeId: Id,
  p: { name: string; kuerzel: string; startAdressen: string[] },
): { z: AppZustand; anwender: Anwender } {
  if (!z.kunden.some((k) => k.id === kundeId)) throw new Error('Unbekannter Kunde');
  const anwender: Anwender = {
    id: randomUUID(),
    kundeId,
    name: p.name,
    kuerzel: p.kuerzel,
    startAdressen: [...p.startAdressen],
    favoriten: [],
    favoritenOrdner: [],
  };
  const kunden = z.kunden.map((k) => (k.id === kundeId ? { ...k, anwender: [...k.anwender, anwender] } : k));
  return { z: { ...z, kunden }, anwender };
}

function kundeVonAnwender(z: AppZustand, anwenderId: Id): Kunde | undefined {
  return z.kunden.find((k) => k.anwender.some((a) => a.id === anwenderId));
}

export function tabHinzufuegen(
  z: AppZustand,
  anwenderId: Id,
  url: string,
  titel: string,
): { z: AppZustand; tab: Tab } {
  const kunde = kundeVonAnwender(z, anwenderId);
  if (!kunde) throw new Error('Unbekannter Anwender');
  const tab: Tab = { id: randomUUID(), anwenderId, url, titel, zuletztAngesehen: Date.now(), geschlafen: false };
  let letzter = -1;
  z.tabs.forEach((t, i) => {
    if (t.anwenderId === anwenderId) letzter = i;
  });
  const tabs = [...verlassenMarkieren(z.tabs, z.aktiverTabId, tab.id)];
  // Hat der Anwender noch keinen Tab: ans Ende.
  if (letzter < 0) tabs.push(tab);
  else tabs.splice(letzter + 1, 0, tab);
  return {
    z: { ...z, tabs, aktiverTabId: tab.id, aktiverKundeId: kunde.id },
    tab,
  };
}

/**
 * Reiht `id` vor `vorId` ein, bei null hinter dem letzten Eintrag der Gruppe. Beide müssen zur Gruppe gehören;
 * sonst bleibt die Liste unverändert (dieselbe Referenz).
 */
export function einreihen<T extends { id: Id }>(liste: T[], id: Id, vorId: Id | null, inGruppe: (x: T) => boolean): T[] {
  const eintrag = liste.find((x) => x.id === id);
  if (!eintrag || !inGruppe(eintrag) || id === vorId) return liste;
  const rest = liste.filter((x) => x.id !== id);
  const ziel =
    vorId === null
      ? rest.reduce((n, x, i) => (inGruppe(x) ? i + 1 : n), -1)
      : rest.findIndex((x) => x.id === vorId && inGruppe(x));
  if (ziel < 0) return liste;
  return [...rest.slice(0, ziel), eintrag, ...rest.slice(ziel)];
}

/** Ändert die Position eines Tabs innerhalb seines Kunden; aktiver Tab und Anwender bleiben. */
export function tabVerschieben(z: AppZustand, tabId: Id, vorTabId: Id | null): AppZustand {
  const tab = z.tabs.find((t) => t.id === tabId);
  const kunde = tab && kundeVonAnwender(z, tab.anwenderId);
  if (!kunde) return z;
  const tabs = einreihen(z.tabs, tabId, vorTabId, (t) => kunde.anwender.some((a) => a.id === t.anwenderId));
  return tabs === z.tabs ? z : { ...z, tabs };
}

/** Nach dem Schließen des aktiven Tabs: Tab desselben Anwenders, sonst linker Nachbar, sonst null. */
export function tabSchliessen(z: AppZustand, tabId: Id): AppZustand {
  const index = z.tabs.findIndex((t) => t.id === tabId);
  if (index < 0) return z;
  const tab = z.tabs[index];
  const tabs = z.tabs.filter((t) => t.id !== tabId);
  if (z.aktiverTabId !== tabId) return { ...z, tabs };
  const gleicher = [...tabs.slice(0, index).reverse(), ...tabs.slice(index)].find(
    (t) => t.anwenderId === tab.anwenderId,
  );
  const naechster = gleicher ?? tabs[index - 1] ?? null;
  return neuAktiv({ ...z, tabs }, naechster);
}

function neuAktiv(z: AppZustand, tab: Tab | null): AppZustand {
  if (!tab) return { ...z, aktiverTabId: null };
  const kunde = kundeVonAnwender(z, tab.anwenderId);
  return { ...z, aktiverTabId: tab.id, aktiverKundeId: kunde ? kunde.id : z.aktiverKundeId };
}

/** Zeitstempel des Tabs, den man gerade verlässt: er war eben noch zu sehen (Tab-Schlaf). */
function verlassenMarkieren(tabs: Tab[], verlassenId: Id | null, neuId: Id): Tab[] {
  if (!verlassenId || verlassenId === neuId) return tabs;
  return tabs.map((t) => (t.id === verlassenId ? { ...t, zuletztAngesehen: Date.now() } : t));
}

export function tabWaehlen(z: AppZustand, tabId: Id): AppZustand {
  const tab = z.tabs.find((t) => t.id === tabId);
  if (!tab) return z;
  const tabs = verlassenMarkieren(z.tabs, z.aktiverTabId, tabId).map((t) =>
    t.id === tabId ? { ...t, zuletztAngesehen: Date.now() } : t,
  );
  return neuAktiv({ ...z, tabs }, tab);
}

export function kundeWaehlen(z: AppZustand, kundeId: Id): AppZustand {
  if (!z.kunden.some((k) => k.id === kundeId)) return z;
  return { ...z, aktiverKundeId: kundeId };
}

export function ruhenUmschalten(z: AppZustand, kundeId: Id): AppZustand {
  if (!z.kunden.some((k) => k.id === kundeId)) return z;
  return { ...z, kunden: z.kunden.map((k) => (k.id === kundeId ? { ...k, ruhend: !k.ruhend } : k)) };
}

export function favoritenleisteUmschalten(z: AppZustand): AppZustand {
  return { ...z, favoritenleisteAusgeblendet: !z.favoritenleisteAusgeblendet };
}

export function seitenleisteUmschalten(z: AppZustand): AppZustand {
  return { ...z, seitenleisteEingeklappt: !z.seitenleisteEingeklappt };
}

export function umbenennen(
  z: AppZustand,
  p: { art: 'kunde' | 'anwender'; id: Id; name: string; kuerzel?: string },
): AppZustand {
  const aendern = <T extends { name: string; kuerzel: string }>(o: T): T => ({
    ...o,
    name: p.name,
    kuerzel: p.kuerzel ?? o.kuerzel,
  });
  if (p.art === 'kunde') {
    return { ...z, kunden: z.kunden.map((k) => (k.id === p.id ? aendern(k) : k)) };
  }
  return {
    ...z,
    kunden: z.kunden.map((k) => ({ ...k, anwender: k.anwender.map((a) => (a.id === p.id ? aendern(a) : a)) })),
  };
}

/** Ändert Name, Kürzel und Start-Adressen; die ID (und damit die Partition) bleibt. */
export function anwenderAendern(
  z: AppZustand,
  anwenderId: Id,
  p: { name: string; kuerzel: string; startAdressen: string[] },
): AppZustand {
  if (!kundeVonAnwender(z, anwenderId)) return z;
  return {
    ...z,
    kunden: z.kunden.map((k) => ({
      ...k,
      anwender: k.anwender.map((a) =>
        a.id === anwenderId ? { ...a, name: p.name, kuerzel: p.kuerzel, startAdressen: [...p.startAdressen] } : a,
      ),
    })),
  };
}

/** Beim Ändern wird nur die erste Start-Adresse bearbeitet; weitere (2..n) bleiben. null = erste entfernen. */
export function startAdressenAendern(alt: string[], erste: string | null): string[] {
  return erste ? [erste, ...alt.slice(1)] : alt.slice(1);
}

export function kundeAendern(
  z: AppZustand,
  kundeId: Id,
  p: { name: string; kuerzel: string; farbe: string; downloadOrdner: string },
): AppZustand {
  if (!z.kunden.some((k) => k.id === kundeId)) return z;
  return {
    ...z,
    kunden: z.kunden.map((k) =>
      k.id === kundeId
        ? { ...k, name: p.name, kuerzel: p.kuerzel, farbe: p.farbe, downloadOrdner: p.downloadOrdner }
        : k,
    ),
  };
}

function aktivBereinigen(z: AppZustand): AppZustand {
  const tabAktiv = z.tabs.some((t) => t.id === z.aktiverTabId);
  const kundeAktiv = z.kunden.some((k) => k.id === z.aktiverKundeId);
  return {
    ...z,
    aktiverTabId: tabAktiv ? z.aktiverTabId : null,
    aktiverKundeId: kundeAktiv ? z.aktiverKundeId : null,
  };
}

export function anwenderLoeschen(z: AppZustand, anwenderId: Id): AppZustand {
  const kunde = kundeVonAnwender(z, anwenderId);
  if (!kunde) return z;
  return aktivBereinigen({
    ...z,
    kunden: z.kunden.map((k) =>
      k.id === kunde.id ? { ...k, anwender: k.anwender.filter((a) => a.id !== anwenderId) } : k,
    ),
    tabs: z.tabs.filter((t) => t.anwenderId !== anwenderId),
    ausstehendeLoeschungen: [...z.ausstehendeLoeschungen, partitionFuer(kunde.id, anwenderId)],
  });
}

export function kundeLoeschen(z: AppZustand, kundeId: Id): AppZustand {
  const kunde = z.kunden.find((k) => k.id === kundeId);
  if (!kunde) return z;
  const ids = new Set(kunde.anwender.map((a) => a.id));
  return aktivBereinigen({
    ...z,
    kunden: z.kunden.filter((k) => k.id !== kundeId),
    tabs: z.tabs.filter((t) => !ids.has(t.anwenderId)),
    ausstehendeLoeschungen: [
      ...z.ausstehendeLoeschungen,
      ...kunde.anwender.map((a) => partitionFuer(kunde.id, a.id)),
    ],
  });
}

/** Entfernt erledigte Partitionsnamen aus den ausstehenden Löschungen; nicht erledigte bleiben für den nächsten Start. */
export function loeschungenErledigt(z: AppZustand, erledigt: string[]): AppZustand {
  const fertig = new Set(erledigt);
  return { ...z, ausstehendeLoeschungen: z.ausstehendeLoeschungen.filter((n) => !fertig.has(n)) };
}

export { favoritAdresse };
export const MAX_FAVORITEN = 50;
export const MAX_TITEL = 200;

export const MAX_ORDNER = 20;
export const MAX_ORDNERNAME = 40;
export type FavoritErgebnis = { z: AppZustand; hinweis: string | null };

const HINWEIS_FAVORITEN = 'Höchstens 50 Favoriten';
const HINWEIS_ORDNER = 'Höchstens 20 Ordner';
const HINWEIS_DOPPELT = 'Diesen Ordner gibt es schon';
const HINWEIS_ADRESSE = 'Diese Seite lässt sich nicht als Favorit speichern';

function favoritBilden(titel: unknown, url: unknown): Favorit | null {
  const href = favoritAdresse(url);
  if (!href) return null;
  const ziel = href;
  const t = typeof titel === 'string' ? titel.trim().slice(0, MAX_TITEL) : '';
  return { titel: t || new URL(ziel).host, url: ziel };
}

/** Gültiger Ordnername (1-40 Zeichen, getrimmt) oder null. */
export function ordnerName(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > 0 && t.length <= MAX_ORDNERNAME ? t : null;
}

/** Bereinigt eine unbekannte Ordnerliste: ungültige und (ohne Groß-/Kleinschreibung) doppelte entfallen, höchstens 20. */
export function ordnerBereinigen(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const aus: string[] = [];
  const gesehen = new Set<string>();
  for (const e of v) {
    if (aus.length >= MAX_ORDNER) break;
    const n = ordnerName(e);
    if (!n || gesehen.has(n.toLowerCase())) continue;
    gesehen.add(n.toLowerCase());
    aus.push(n);
  }
  return aus;
}

const ordnerFinden = (ordner: string[], name: string) => ordner.find((o) => o.toLowerCase() === name.toLowerCase());

/** Bereinigt eine unbekannte Favoritenliste (Laden, Import): ungültige und doppelte Einträge entfallen, höchstens 50; unbekannte Ordner entfallen am Favoriten. */
export function favoritenBereinigen(v: unknown, ordner: string[]): Favorit[] {
  if (!Array.isArray(v)) return [];
  const aus: Favorit[] = [];
  const gesehen = new Set<string>();
  for (const e of v) {
    if (aus.length >= MAX_FAVORITEN) break;
    if (typeof e !== 'object' || e === null) continue;
    const r = e as Record<string, unknown>;
    const f = favoritBilden(r.titel, r.url);
    if (!f || gesehen.has(f.url)) continue;
    gesehen.add(f.url);
    const o = typeof r.ordner === 'string' ? ordnerFinden(ordner, r.ordner.trim()) : undefined;
    aus.push(o ? { ...f, ordner: o } : f);
  }
  return aus;
}

function anwenderVon(z: AppZustand, anwenderId: Id): Anwender | undefined {
  return z.kunden.flatMap((k) => k.anwender).find((a) => a.id === anwenderId);
}

function anwenderErsetzen(z: AppZustand, anwenderId: Id, f: (a: Anwender) => Anwender): AppZustand {
  return { ...z, kunden: z.kunden.map((k) => ({ ...k, anwender: k.anwender.map((a) => (a.id === anwenderId ? f(a) : a)) })) };
}

const ohneOrdner = ({ ordner: _o, ...rest }: Favorit): Favorit => rest;

/** Legt einen Ordner an (am Ende der Ordnerliste). */
export function ordnerAnlegen(z: AppZustand, anwenderId: Id, name: string): FavoritErgebnis {
  const a = anwenderVon(z, anwenderId);
  const n = ordnerName(name);
  if (!a || !n) return { z, hinweis: null };
  if (ordnerFinden(a.favoritenOrdner, n)) return { z, hinweis: HINWEIS_DOPPELT };
  if (a.favoritenOrdner.length >= MAX_ORDNER) return { z, hinweis: HINWEIS_ORDNER };
  return { z: anwenderErsetzen(z, anwenderId, (x) => ({ ...x, favoritenOrdner: [...x.favoritenOrdner, n] })), hinweis: null };
}

/** Speichert einen Favoriten (neu oder vorhandene Adresse); fehlender Ordner wird angelegt. Ordnerwechsel hängt ans Ende. */
export function favoritSetzen(z: AppZustand, anwenderId: Id, p: { titel: string; url: string; ordner: string | null }): FavoritErgebnis {
  const a = anwenderVon(z, anwenderId);
  if (!a) return { z, hinweis: null };
  const f = favoritBilden(p.titel, p.url);
  if (!f) return { z, hinweis: HINWEIS_ADRESSE };
  const bisher = a.favoriten.find((x) => x.url === f.url);
  if (!bisher && a.favoriten.length >= MAX_FAVORITEN) return { z, hinweis: HINWEIS_FAVORITEN };
  let ordner = a.favoritenOrdner;
  let ziel: string | undefined;
  if (p.ordner !== null) {
    const n = ordnerName(p.ordner);
    if (!n) return { z, hinweis: null };
    ziel = ordnerFinden(ordner, n);
    if (!ziel) {
      if (ordner.length >= MAX_ORDNER) return { z, hinweis: HINWEIS_ORDNER };
      ziel = n;
      ordner = [...ordner, n];
    }
  }
  const eintrag: Favorit = ziel ? { ...f, ordner: ziel } : f;
  const favoriten =
    bisher && bisher.ordner === ziel
      ? a.favoriten.map((x) => (x.url === f.url ? eintrag : x))
      : [...a.favoriten.filter((x) => x.url !== f.url), eintrag];
  return { z: anwenderErsetzen(z, anwenderId, (x) => ({ ...x, favoritenOrdner: ordner, favoriten })), hinweis: null };
}

/** Ändert nur den Titel (leer = Host). */
export function favoritUmbenennen(z: AppZustand, anwenderId: Id, url: string, titel: string): AppZustand {
  const a = anwenderVon(z, anwenderId);
  if (!a || !a.favoriten.some((x) => x.url === url)) return z;
  const t = titel.trim().slice(0, MAX_TITEL) || new URL(url).host;
  return anwenderErsetzen(z, anwenderId, (x) => ({ ...x, favoriten: x.favoriten.map((f) => (f.url === url ? { ...f, titel: t } : f)) }));
}

/** Verschiebt in einen vorhandenen Ordner oder (null) in die Leiste; steht danach am Ende. */
export function favoritVerschieben(z: AppZustand, anwenderId: Id, url: string, ordner: string | null): AppZustand {
  const a = anwenderVon(z, anwenderId);
  const f = a?.favoriten.find((x) => x.url === url);
  if (!a || !f) return z;
  const ziel = ordner === null ? undefined : ordnerFinden(a.favoritenOrdner, ordner.trim());
  if (ordner !== null && !ziel) return z;
  const eintrag = ziel ? { ...f, ordner: ziel } : ohneOrdner(f);
  return anwenderErsetzen(z, anwenderId, (x) => ({ ...x, favoriten: [...x.favoriten.filter((y) => y.url !== url), eintrag] }));
}

export function favoritEntfernen(z: AppZustand, anwenderId: Id, url: string): AppZustand {
  const a = anwenderVon(z, anwenderId);
  if (!a || !a.favoriten.some((x) => x.url === url)) return z;
  return anwenderErsetzen(z, anwenderId, (x) => ({ ...x, favoriten: x.favoriten.filter((f) => f.url !== url) }));
}

/** Benennt einen Ordner um; nur Groß-/Kleinschreibung ändern ist erlaubt, ein anderer vorhandener Name nicht. */
export function ordnerUmbenennen(z: AppZustand, anwenderId: Id, alt: string, neu: string): FavoritErgebnis {
  const a = anwenderVon(z, anwenderId);
  const n = ordnerName(neu);
  const bisher = a ? ordnerFinden(a.favoritenOrdner, alt) : undefined;
  if (!a || !n || !bisher) return { z, hinweis: null };
  const anderer = ordnerFinden(a.favoritenOrdner, n);
  if (anderer && anderer !== bisher) return { z, hinweis: HINWEIS_DOPPELT };
  return {
    z: anwenderErsetzen(z, anwenderId, (x) => ({
      ...x,
      favoritenOrdner: x.favoritenOrdner.map((o) => (o === bisher ? n : o)),
      favoriten: x.favoriten.map((f) => (f.ordner === bisher ? { ...f, ordner: n } : f)),
    })),
    hinweis: null,
  };
}

/** Entfernt den Ordner; seine Favoriten wandern in alter Reihenfolge ans Ende der Leiste. */
export function ordnerEntfernen(z: AppZustand, anwenderId: Id, name: string): AppZustand {
  const a = anwenderVon(z, anwenderId);
  const o = a ? ordnerFinden(a.favoritenOrdner, name) : undefined;
  if (!a || !o) return z;
  return anwenderErsetzen(z, anwenderId, (x) => ({
    ...x,
    favoritenOrdner: x.favoritenOrdner.filter((n) => n !== o),
    favoriten: [...x.favoriten.filter((f) => f.ordner !== o), ...x.favoriten.filter((f) => f.ordner === o).map(ohneOrdner)],
  }));
}
