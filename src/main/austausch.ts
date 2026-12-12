import type { AppZustand, Favorit } from '../shared/model';
import { anwenderAnlegen, favoritAdresse, favoritenBereinigen, kundeAnlegen, ordnerBereinigen } from './model';

const FORMAT = 'mandant-tenant-browser-liste';
export const FORMATFEHLER = 'Keine Kundenliste des Mandant-Tenant-Browsers';
const MAX_NAME = 200;
const MAX_KUERZEL = 20;
const MAX_KUNDEN = 1000;
const MAX_ANWENDER = 1000;
const MAX_ADRESSEN = 20;
const FARBE = /^#[0-9a-fA-F]{6}$/;
const STANDARD_FARBE = '#336699';

export function exportieren(z: AppZustand): string {
  const liste = {
    format: FORMAT,
    version: 1,
    kunden: z.kunden.map((k) => ({
      name: k.name,
      kuerzel: k.kuerzel,
      farbe: k.farbe,
      anwender: k.anwender.map((a) => ({
        name: a.name, kuerzel: a.kuerzel, startAdressen: [...a.startAdressen],
        favoritenOrdner: [...a.favoritenOrdner],
        favoriten: a.favoriten.map((f) => (f.ordner ? { titel: f.titel, url: f.url, ordner: f.ordner } : { titel: f.titel, url: f.url })),
      })),
    })),
  };
  return JSON.stringify(liste, null, 2);
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

const istObjekt = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Liest eine Kundenliste (nicht vertrauenswürdige Eingabe); neue IDs, gleichnamige Kunden werden übersprungen. */
export function importieren(z: AppZustand, json: string): { z: AppZustand; neu: number; uebersprungen: number } {
  let o: unknown;
  try {
    o = JSON.parse(json);
  } catch {
    throw new Error(FORMATFEHLER);
  }
  if (!istObjekt(o) || o.format !== FORMAT || o.version !== 1 || !Array.isArray(o.kunden)) throw new Error(FORMATFEHLER);

  let stand = z;
  let neu = 0;
  let uebersprungen = 0;
  const namen = new Set(z.kunden.map((k) => k.name.trim().normalize('NFC').toLowerCase()));
  for (const eintrag of o.kunden.slice(0, MAX_KUNDEN)) {
    const name = istObjekt(eintrag) ? text(eintrag.name, MAX_NAME) : null;
    const kuerzel = istObjekt(eintrag) ? text(eintrag.kuerzel, MAX_KUERZEL) : null;
    if (!istObjekt(eintrag) || !name || !kuerzel || namen.has(name.normalize('NFC').toLowerCase())) {
      uebersprungen++;
      continue;
    }
    namen.add(name.normalize('NFC').toLowerCase());
    const farbe = typeof eintrag.farbe === 'string' && FARBE.test(eintrag.farbe) ? eintrag.farbe : STANDARD_FARBE;
    const angelegt = kundeAnlegen(stand, { name, kuerzel, farbe, downloadOrdner: '' });
    stand = angelegt.z;
    const anwender = Array.isArray(eintrag.anwender) ? eintrag.anwender.slice(0, MAX_ANWENDER) : [];
    for (const a of anwender) {
      if (!istObjekt(a)) continue;
      const aName = text(a.name, MAX_NAME);
      const aKuerzel = text(a.kuerzel, MAX_KUERZEL);
      if (!aName || !aKuerzel) continue;
      const adressen = (Array.isArray(a.startAdressen) ? a.startAdressen.slice(0, MAX_ADRESSEN) : [])
        .map(favoritAdresse)
        .filter((x): x is string => x !== null);
      const angelegtA = anwenderAnlegen(stand, angelegt.kunde.id, { name: aName, kuerzel: aKuerzel, startAdressen: adressen });
      const ordner = ordnerBereinigen(a.favoritenOrdner);
      const favoriten = favoritenBereinigen(a.favoriten, ordner);
      stand = favoriten.length === 0 && ordner.length === 0 ? angelegtA.z : mitFavoriten(angelegtA.z, angelegtA.anwender.id, favoriten, ordner);
    }
    neu++;
  }
  return { z: stand, neu, uebersprungen };
}

function mitFavoriten(z: AppZustand, anwenderId: string, favoriten: Favorit[], favoritenOrdner: string[]): AppZustand {
  return {
    ...z,
    kunden: z.kunden.map((k) => ({ ...k, anwender: k.anwender.map((x) => (x.id === anwenderId ? { ...x, favoriten, favoritenOrdner } : x)) })),
  };
}
