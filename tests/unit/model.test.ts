import { describe, expect, it } from 'vitest';
import {
  anwenderAnlegen, anwenderLoeschen, kundeAnlegen, kundeLoeschen, kundeWaehlen, kuerzelVorschlag,
  leererZustand, loeschungenErledigt, ruhenUmschalten, seitenleisteUmschalten, tabHinzufuegen, tabSchliessen, tabWaehlen,
} from '../../src/main/model';
import { partitionFuer } from '../../src/main/partition';
import type { AppZustand } from '../../src/shared/model';

function basis() {
  const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
  const a1 = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
  const a2 = anwenderAnlegen(a1.z, k.kunde.id, { name: 'User', kuerzel: 'US', startAdressen: [] });
  return { z: a2.z, kunde: k.kunde, a1: a1.anwender, a2: a2.anwender };
}

describe('kuerzelVorschlag', () => {
  it('liefert Initialen bzw. erste zwei Buchstaben', () => {
    expect(kuerzelVorschlag('Testbenutzer Meier')).toBe('TM');
    expect(kuerzelVorschlag('Admin')).toBe('AD');
    expect(kuerzelVorschlag('Contoso')).toBe('CO');
    expect(kuerzelVorschlag('  ')).toBe('');
  });
});

describe('leererZustand', () => {
  it('hat Standardwerte', () => {
    const z = leererZustand();
    expect(z.version).toBe(1);
    expect(z.einstellungen.tabSchlafMinuten).toBe(30);
    expect(z.kunden).toEqual([]);
    expect(z.aktiverTabId).toBeNull();
  });
});

describe('kundeAnlegen', () => {
  it('nimmt Kürzel-Vorschlag als Standard und lässt Überschreiben zu', () => {
    const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#1', downloadOrdner: '' });
    expect(k.kunde.kuerzel).toBe('CO');
    const k2 = kundeAnlegen(k.z, { name: 'Contoso', farbe: '#1', downloadOrdner: '', kuerzel: 'XY' });
    expect(k2.kunde.kuerzel).toBe('XY');
    expect(k2.z.kunden).toHaveLength(2);
  });
  it('verändert den alten Zustand nicht', () => {
    const alt = leererZustand();
    const kopie = structuredClone(alt);
    kundeAnlegen(alt, { name: 'Contoso', farbe: '#1', downloadOrdner: '' });
    expect(alt).toEqual(kopie);
  });
});

describe('tabHinzufuegen', () => {
  it('fügt hinter dem letzten Tab desselben Anwenders ein und macht ihn aktiv', () => {
    const { z, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'https://a/1', 'A1');
    const t2 = tabHinzufuegen(t1.z, a2.id, 'https://b/1', 'B1');
    const t3 = tabHinzufuegen(t2.z, a1.id, 'https://a/2', 'A2');
    expect(t3.z.tabs.map((t) => t.titel)).toEqual(['A1', 'A2', 'B1']);
    expect(t3.z.aktiverTabId).toBe(t3.tab.id);
  });
});

describe('tabWaehlen', () => {
  it('stempelt den verlassenen und den gewählten Tab neu', () => {
    const { z, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'https://a/1', 'A1');
    const t2 = tabHinzufuegen(t1.z, a2.id, 'https://b/1', 'B1');
    const alt = { ...t2.z, tabs: t2.z.tabs.map((t) => ({ ...t, zuletztAngesehen: 1 })) };
    // t2 ist aktiv; Wechsel auf t1 stempelt beide.
    const vorher = Date.now();
    const r = tabWaehlen(alt, t1.tab.id);
    expect(r.aktiverTabId).toBe(t1.tab.id);
    for (const t of r.tabs) expect(t.zuletztAngesehen).toBeGreaterThanOrEqual(vorher);
  });
  it('lässt unbeteiligte Tabs unverändert', () => {
    const { z, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'https://a/1', 'A1');
    const t2 = tabHinzufuegen(t1.z, a2.id, 'https://b/1', 'B1');
    const t3 = tabHinzufuegen(t2.z, a1.id, 'https://a/2', 'A2');
    const alt = { ...t3.z, tabs: t3.z.tabs.map((t) => ({ ...t, zuletztAngesehen: 1 })) };
    const r = tabWaehlen(alt, t1.tab.id); // aktiv war t3
    expect(r.tabs.find((t) => t.id === t2.tab.id)?.zuletztAngesehen).toBe(1);
  });
});

describe('unbekannte Eltern-IDs', () => {
  it('tabHinzufuegen und anwenderAnlegen werfen ohne die ID zu nennen', () => {
    const { z } = basis();
    expect(() => tabHinzufuegen(z, 'geheim-anwender', 'u', 't')).toThrow(/^(?!.*geheim-anwender)/);
    expect(() => tabHinzufuegen(z, 'geheim-anwender', 'u', 't')).toThrow();
    expect(() => anwenderAnlegen(z, 'geheim-kunde', { name: 'x', kuerzel: 'X', startAdressen: [] })).toThrow();
    try {
      anwenderAnlegen(z, 'geheim-kunde', { name: 'x', kuerzel: 'X', startAdressen: [] });
    } catch (e) {
      expect((e as Error).message).not.toContain('geheim');
    }
  });
});

describe('tabSchliessen', () => {
  it('aktiver Tab: nächster Tab desselben Anwenders, sonst linker Nachbar, sonst null', () => {
    const { z, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const t2 = tabHinzufuegen(t1.z, a2.id, 'u', 'B1');
    const t3 = tabHinzufuegen(t2.z, a1.id, 'u', 'A2');
    // aktiv A2 -> schließen -> A1 (gleicher Anwender)
    const s1 = tabSchliessen(t3.z, t3.tab.id);
    expect(s1.aktiverTabId).toBe(t1.tab.id);
    // aktiv B1 schließen: kein anderer Tab von a2 -> linker Nachbar (A2)
    const w = tabWaehlen(t3.z, t2.tab.id);
    const s2 = tabSchliessen(w, t2.tab.id);
    expect(s2.aktiverTabId).toBe(t3.tab.id);
    // letzter Tab -> null
    const nurEiner = tabHinzufuegen(z, a1.id, 'u', 'X');
    expect(tabSchliessen(nurEiner.z, nurEiner.tab.id).aktiverTabId).toBeNull();
  });
  it('nicht aktiver Tab: Aktiver bleibt; unbekannte ID: Zustand unverändert', () => {
    const { z, a1 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const t2 = tabHinzufuegen(t1.z, a1.id, 'u', 'A2');
    expect(tabSchliessen(t2.z, t1.tab.id).aktiverTabId).toBe(t2.tab.id);
    expect(tabSchliessen(t2.z, 'gibts-nicht')).toEqual(t2.z);
  });
});

describe('auswahl und schalter', () => {
  it('tabWaehlen setzt Kunde und Zeit; unbekannt ändert nichts', () => {
    const { z, kunde, a1 } = basis();
    const t = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const w = tabWaehlen({ ...t.z, aktiverKundeId: null, aktiverTabId: null }, t.tab.id);
    expect(w.aktiverTabId).toBe(t.tab.id);
    expect(w.aktiverKundeId).toBe(kunde.id);
    expect(tabWaehlen(t.z, 'x')).toEqual(t.z);
  });
  it('kundeWaehlen ignoriert unbekannte Kunden', () => {
    const { z, kunde } = basis();
    expect(kundeWaehlen(z, kunde.id).aktiverKundeId).toBe(kunde.id);
    expect(kundeWaehlen(z, 'x')).toEqual(z);
  });
  it('ruhenUmschalten zweimal = wie vorher; Tabs bleiben', () => {
    const { z, kunde, a1 } = basis();
    const t = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const r1 = ruhenUmschalten(t.z, kunde.id);
    expect(r1.kunden[0].ruhend).toBe(true);
    expect(r1.tabs).toHaveLength(1);
    const r2 = ruhenUmschalten(r1, kunde.id);
    expect(r2.kunden[0].ruhend).toBe(false);
    expect(r2.tabs).toHaveLength(1);
  });
  it('seitenleisteUmschalten', () => {
    const z = leererZustand();
    expect(seitenleisteUmschalten(z).seitenleisteEingeklappt).toBe(!z.seitenleisteEingeklappt);
  });
});

describe('löschen', () => {
  it('anwenderLoeschen entfernt Tabs und merkt Partition vor', () => {
    const { z, kunde, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const t2 = tabHinzufuegen(t1.z, a2.id, 'u', 'B1');
    const r: AppZustand = anwenderLoeschen(t2.z, a1.id);
    expect(r.kunden[0].anwender.map((a) => a.id)).toEqual([a2.id]);
    expect(r.tabs.map((t) => t.id)).toEqual([t2.tab.id]);
    expect(r.ausstehendeLoeschungen).toEqual([partitionFuer(kunde.id, a1.id)]);
  });
  it('kundeLoeschen tut das für alle Anwender und räumt Aktivwerte', () => {
    const { z, kunde, a1, a2 } = basis();
    const t1 = tabHinzufuegen(z, a1.id, 'u', 'A1');
    const r = kundeLoeschen(kundeWaehlen(t1.z, kunde.id), kunde.id);
    expect(r.kunden).toEqual([]);
    expect(r.tabs).toEqual([]);
    expect(r.aktiverKundeId).toBeNull();
    expect(r.aktiverTabId).toBeNull();
    expect(r.ausstehendeLoeschungen.sort()).toEqual(
      [partitionFuer(kunde.id, a1.id), partitionFuer(kunde.id, a2.id)].sort(),
    );
  });
});

describe('loeschungenErledigt', () => {
  it('entfernt nur erledigte Namen und lässt den Rest ausstehen', () => {
    const { z, kunde, a1, a2 } = basis();
    const r = kundeLoeschen(z, kunde.id);
    const erledigt = partitionFuer(kunde.id, a1.id);
    const danach = loeschungenErledigt(r, [erledigt, 'persist:unbekannt']);
    expect(danach.ausstehendeLoeschungen).toEqual([partitionFuer(kunde.id, a2.id)]);
    expect(loeschungenErledigt(r, []).ausstehendeLoeschungen).toEqual(r.ausstehendeLoeschungen);
    expect(r.ausstehendeLoeschungen).toHaveLength(2);
  });
});
