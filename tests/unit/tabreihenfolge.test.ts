import { describe, expect, it } from 'vitest';
import { befehlPruefen } from '../../src/main/ipc';
import { anwenderAnlegen, kundeAnlegen, leererZustand, tabHinzufuegen, tabVerschieben } from '../../src/main/model';
import type { AppZustand } from '../../src/shared/model';

/** Kunde 1 mit Tabs a, b, c (zwei Anwender), dazwischen Tab x von Kunde 2. */
function aufbau(): { z: AppZustand; id: Record<string, string>; namen: (z: AppZustand) => string } {
  const k1 = kundeAnlegen(leererZustand(), { name: 'Eins', farbe: '#111111', downloadOrdner: '' });
  const k2 = kundeAnlegen(k1.z, { name: 'Zwei', farbe: '#222222', downloadOrdner: '' });
  const a1 = anwenderAnlegen(k2.z, k1.kunde.id, { name: 'A', kuerzel: 'A', startAdressen: [] });
  const a2 = anwenderAnlegen(a1.z, k1.kunde.id, { name: 'B', kuerzel: 'B', startAdressen: [] });
  const a3 = anwenderAnlegen(a2.z, k2.kunde.id, { name: 'C', kuerzel: 'C', startAdressen: [] });
  let z = a3.z;
  const id: Record<string, string> = {};
  for (const [name, anw] of [['a', a1.anwender.id], ['b', a1.anwender.id], ['x', a3.anwender.id], ['c', a2.anwender.id]]) {
    const r = tabHinzufuegen(z, anw, 'about:blank', name);
    z = r.z;
    id[name] = r.tab.id;
  }
  return { z, id, namen: (s) => s.tabs.map((t) => t.titel).join('') };
}

describe('tabVerschieben', () => {
  it('reiht vor einem anderen Tab desselben Kunden ein, auch über Anwender hinweg', () => {
    const { z, id, namen } = aufbau();
    expect(namen(z)).toBe('abxc');
    expect(namen(tabVerschieben(z, id.c, id.a))).toBe('cabx');
    expect(namen(tabVerschieben(z, id.a, id.c))).toBe('bxac');
  });
  it('null reiht hinter dem letzten Tab des Kunden ein', () => {
    const { z, id, namen } = aufbau();
    expect(namen(tabVerschieben(z, id.a, null))).toBe('bxca');
  });
  it('lässt aktiven Tab und Zuordnung zum Anwender unverändert', () => {
    const { z, id } = aufbau();
    const n = tabVerschieben(z, id.a, null);
    expect(n.aktiverTabId).toBe(z.aktiverTabId);
    expect(n.tabs.find((t) => t.id === id.a)).toEqual(z.tabs.find((t) => t.id === id.a));
  });
  it('ändert nichts bei fremdem Kunden, unbekannten Tabs oder sich selbst als Ziel', () => {
    const { z, id } = aufbau();
    expect(tabVerschieben(z, id.a, id.x)).toBe(z);
    expect(tabVerschieben(z, id.a, 'fehlt')).toBe(z);
    expect(tabVerschieben(z, 'fehlt', id.a)).toBe(z);
    expect(tabVerschieben(z, id.a, id.a)).toBe(z);
  });
});

describe('befehlPruefen: Tab verschieben und Tab-Menü', () => {
  it('nimmt gültige Befehle als saubere Kopie an', () => {
    expect(befehlPruefen({ art: 'tabVerschieben', tabId: 't', vorTabId: null, extra: 1 })).toEqual({ art: 'tabVerschieben', tabId: 't', vorTabId: null });
    expect(befehlPruefen({ art: 'tabVerschieben', tabId: 't', vorTabId: 'u' })).toEqual({ art: 'tabVerschieben', tabId: 't', vorTabId: 'u' });
    expect(befehlPruefen({ art: 'tabMenue', tabId: 't', x: 1, y: 2 })).toEqual({ art: 'tabMenue', tabId: 't', x: 1, y: 2 });
  });
  it('verwirft fehlende oder falsche Felder', () => {
    expect(befehlPruefen({ art: 'tabVerschieben', tabId: 't' })).toBeNull();
    expect(befehlPruefen({ art: 'tabVerschieben', tabId: 't', vorTabId: 5 })).toBeNull();
    expect(befehlPruefen({ art: 'tabVerschieben', vorTabId: null })).toBeNull();
    expect(befehlPruefen({ art: 'tabMenue', tabId: 't', x: 1 })).toBeNull();
    expect(befehlPruefen({ art: 'tabMenue', tabId: 't', x: NaN, y: 2 })).toBeNull();
  });
});
