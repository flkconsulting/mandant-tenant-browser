import { randomUUID } from 'node:crypto';
import type { Anwender, AppZustand, Favorit, Id, Kunde, Tab } from '../shared/model';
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

export const MAX_FAVORITEN = 50;
const MAX_URL = 2048;
const MAX_TITEL = 200;

/** Prüft eine Favoriten-Adresse: nur http/https, ohne Zugangsdaten, höchstens 2048 Zeichen. Liefert die normalisierte Adresse. */
export function favoritAdresse(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > MAX_URL) return null;
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.username === '' && u.password === '' ? u.href : null;
  } catch {
    return null;
  }
}

/** Fragment gehört nicht zur Identität eines Favoriten. */
function ohneFragment(href: string): string {
  const u = new URL(href);
  u.hash = '';
  return u.href;
}

function favoritBilden(titel: unknown, url: unknown): Favorit | null {
  const href = favoritAdresse(url);
  if (!href) return null;
  const ziel = ohneFragment(href);
  const t = typeof titel === 'string' ? titel.trim().slice(0, MAX_TITEL) : '';
  return { titel: t || new URL(ziel).host, url: ziel };
}

/** Bereinigt eine unbekannte Favoritenliste (Laden, Import): ungültige und doppelte Einträge entfallen, höchstens 50. */
export function favoritenBereinigen(v: unknown): Favorit[] {
  if (!Array.isArray(v)) return [];
  const aus: Favorit[] = [];
  const gesehen = new Set<string>();
  for (const e of v) {
    if (aus.length >= MAX_FAVORITEN) break;
    if (typeof e !== 'object' || e === null) continue;
    const f = favoritBilden((e as Record<string, unknown>).titel, (e as Record<string, unknown>).url);
    if (!f || gesehen.has(f.url)) continue;
    gesehen.add(f.url);
    aus.push(f);
  }
  return aus;
}

/** Schaltet einen Favoriten des Anwenders um: vorhanden (gleiche normalisierte URL) wird entfernt, sonst angehängt. */
export function favoritUmschalten(z: AppZustand, anwenderId: Id, p: { titel: string; url: string }): AppZustand {
  const f = favoritBilden(p.titel, p.url);
  if (!f || !kundeVonAnwender(z, anwenderId)) return z;
  const aktuell = z.kunden.flatMap((k) => k.anwender).find((a) => a.id === anwenderId)!.favoriten;
  const vorhanden = aktuell.some((x) => x.url === f.url);
  if (!vorhanden && aktuell.length >= MAX_FAVORITEN) return z;
  const neu = vorhanden ? aktuell.filter((x) => x.url !== f.url) : [...aktuell, f];
  return {
    ...z,
    kunden: z.kunden.map((k) => ({
      ...k,
      anwender: k.anwender.map((a) => (a.id === anwenderId ? { ...a, favoriten: neu } : a)),
    })),
  };
}
