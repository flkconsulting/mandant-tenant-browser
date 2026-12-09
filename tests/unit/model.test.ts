import { describe, expect, it } from 'vitest';
import {
  anwenderAendern, anwenderAnlegen, startAdressenAendern, favoritAdresse, favoritUmschalten, MAX_FAVORITEN, anwenderLoeschen, kundeAendern, kundeAnlegen, kundeLoeschen, kundeWaehlen, kuerzelVorschlag,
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

describe('anwenderAendern / kundeAendern (D-5)', () => {
  function mitTab() {
    const b = basis();
    const t = tabHinzufuegen(b.z, b.a1.id, 'https://a.example', 'A');
    const z = { ...t.z, ausstehendeLoeschungen: ['persist:x'] };
    return { ...b, z };
  }

  it('anwenderAendern setzt Name, Kürzel und Start-Adressen als Kopie', () => {
    const { z, kunde, a1 } = mitTab();
    const adressen = ['https://start.example'];
    const neu = anwenderAendern(z, a1.id, { name: 'Neu', kuerzel: 'NE', startAdressen: adressen });
    adressen.push('https://spaeter.example');
    const a = neu.kunden[0].anwender.find((x) => x.id === a1.id)!;
    expect(a).toMatchObject({ name: 'Neu', kuerzel: 'NE', id: a1.id, kundeId: kunde.id });
    expect(a.startAdressen).toEqual(['https://start.example']);
    expect(neu.kunden[0].anwender[1]).toBe(z.kunden[0].anwender[1]);
  });

  it('startAdressenAendern ersetzt nur die erste Start-Adresse', () => {
    const alt = ['https://a.example/', 'https://b.example/', 'https://c.example/'];
    expect(startAdressenAendern(alt, 'https://neu.example/')).toEqual(['https://neu.example/', 'https://b.example/', 'https://c.example/']);
    expect(startAdressenAendern(alt, null)).toEqual(['https://b.example/', 'https://c.example/']);
    expect(startAdressenAendern([], 'https://neu.example/')).toEqual(['https://neu.example/']);
    expect(startAdressenAendern([], null)).toEqual([]);
    expect(alt).toHaveLength(3);
  });

  it('kundeAendern setzt Felder; ruhend und Anwender bleiben', () => {
    const { z, kunde } = mitTab();
    const ruhend = ruhenUmschalten(z, kunde.id);
    const neu = kundeAendern(ruhend, kunde.id, { name: 'Fabrikam', kuerzel: 'FA', farbe: '#abcdef', downloadOrdner: '/d' });
    expect(neu.kunden[0]).toMatchObject({ name: 'Fabrikam', kuerzel: 'FA', farbe: '#abcdef', downloadOrdner: '/d', ruhend: true });
    expect(neu.kunden[0].anwender).toBe(ruhend.kunden[0].anwender);
  });

  it('Partition, Tabs und ausstehende Löschungen bleiben', () => {
    const { z, kunde, a1 } = mitTab();
    const vorher = partitionFuer(kunde.id, a1.id);
    let neu = anwenderAendern(z, a1.id, { name: 'N', kuerzel: 'N', startAdressen: [] });
    neu = kundeAendern(neu, kunde.id, { name: 'K', kuerzel: 'K', farbe: '#000', downloadOrdner: '' });
    expect(partitionFuer(neu.kunden[0].id, neu.kunden[0].anwender[0].id)).toBe(vorher);
    expect(neu.tabs).toBe(z.tabs);
    expect(neu.ausstehendeLoeschungen).toBe(z.ausstehendeLoeschungen);
  });

  it('unbekannte ID liefert denselben Zustand', () => {
    const { z } = mitTab();
    const id = '00000000-0000-0000-0000-000000000000';
    expect(anwenderAendern(z, id, { name: 'x', kuerzel: 'x', startAdressen: [] })).toBe(z);
    expect(kundeAendern(z, id, { name: 'x', kuerzel: 'x', farbe: '#0', downloadOrdner: '' })).toBe(z);
  });

  it('lässt den alten Zustand unverändert', () => {
    const { z, kunde, a1 } = mitTab();
    const kopie = structuredClone(z);
    anwenderAendern(z, a1.id, { name: 'N', kuerzel: 'N', startAdressen: ['u'] });
    kundeAendern(z, kunde.id, { name: 'K', kuerzel: 'K', farbe: '#000', downloadOrdner: '/x' });
    expect(z).toEqual(kopie);
  });
});

describe('Favoriten (D-6)', () => {
  const fav = (z: AppZustand, id: string) => z.kunden.flatMap((k) => k.anwender).find((a) => a.id === id)!.favoriten;

  it('anwenderAnlegen liefert leere Favoriten', () => {
    expect(basis().a1.favoriten).toEqual([]);
  });

  it('fügt hinzu und entfernt bei gleicher URL (normalisiert) wieder; nur dieser Anwender ändert sich', () => {
    const { z, a1, a2 } = basis();
    const z1 = favoritUmschalten(z, a1.id, { titel: 'Start', url: 'https://Beispiel.test/a' });
    expect(fav(z1, a1.id)).toEqual([{ titel: 'Start', url: 'https://beispiel.test/a' }]);
    expect(fav(z1, a2.id)).toEqual([]);
    const z2 = favoritUmschalten(z1, a1.id, { titel: 'x', url: 'https://beispiel.test/a#/seite' });
    expect(fav(z2, a1.id).map((f) => f.url)).toEqual(['https://beispiel.test/a', 'https://beispiel.test/a#/seite']);
    expect(fav(favoritUmschalten(z2, a1.id, { titel: 'x', url: 'https://beispiel.test/a#/seite' }), a1.id).map((f) => f.url)).toEqual(['https://beispiel.test/a']);
    const z3 = favoritUmschalten(z1, a1.id, { titel: 'x', url: 'https://BEISPIEL.test/a' });
    expect(fav(z3, a1.id)).toEqual([]);
  });

  it('lehnt bei 50 Favoriten den 51. ab', () => {
    const { z, a1 } = basis();
    let s = z;
    for (let i = 0; i < MAX_FAVORITEN; i++) s = favoritUmschalten(s, a1.id, { titel: 't', url: `https://beispiel.test/${i}` });
    expect(fav(s, a1.id)).toHaveLength(50);
    expect(favoritUmschalten(s, a1.id, { titel: 't', url: 'https://beispiel.test/neu' })).toBe(s);
  });

  it('lehnt ungültige Adressen ab', () => {
    const { z, a1 } = basis();
    for (const url of ['javascript:alert(1)', 'file:///x', 'https://u:p@beispiel.test/', 'ftp://beispiel.test/', 'kaputt', `https://beispiel.test/${'a'.repeat(2048)}`]) {
      expect(favoritAdresse(url)).toBeNull();
      expect(favoritUmschalten(z, a1.id, { titel: 't', url })).toBe(z);
    }
  });

  describe('Token-Parameter (D-8)', () => {
    const namen = ['access_token', 'id_token', 'refresh_token', 'code', 'token', 'client_secret', 'SAMLResponse'];
    it.each(namen)('%s in Query, #-Teil und #/pfad?… ergibt null', (n) => {
      expect(favoritAdresse(`https://beispiel.test/p?${n}=fake`)).toBeNull();
      expect(favoritAdresse(`https://beispiel.test/p?a=1&${n}=fake`)).toBeNull();
      expect(favoritAdresse(`https://beispiel.test/p#${n}=fake`)).toBeNull();
      expect(favoritAdresse(`https://beispiel.test/p#a=1&${n}=fake`)).toBeNull();
      expect(favoritAdresse(`https://beispiel.test/p#/pfad?${n}=fake`)).toBeNull();
    });
    it('Name ohne Groß/Klein', () => {
      expect(favoritAdresse('https://beispiel.test/p?Code=x')).toBeNull();
      expect(favoritAdresse('https://beispiel.test/p#SAMLRESPONSE=x')).toBeNull();
    });
    it('harmlose Adressen bleiben gültig und unverändert', () => {
      expect(favoritAdresse('https://beispiel.test/p#/users/123')).toBe('https://beispiel.test/p#/users/123');
      expect(favoritAdresse('https://beispiel.test/p?view=code-review')).toBe('https://beispiel.test/p?view=code-review');
      expect(favoritAdresse('https://beispiel.test/p#/a?view=x&b=2')).toBe('https://beispiel.test/p#/a?view=x&b=2');
    });
  });

  it('lehnt Adressen ab, deren normalisierte Form über 2048 wächst', () => {
    const url = `https://beispiel.test/${'ä'.repeat(500)}`;
    expect(url.length).toBeLessThanOrEqual(2048);
    expect(new URL(url).href.length).toBeGreaterThan(2048);
    expect(favoritAdresse(url)).toBeNull();
  });

  it('kürzt den Titel auf 200 Zeichen; leerer Titel wird der Host', () => {
    const { z, a1 } = basis();
    const z1 = favoritUmschalten(z, a1.id, { titel: 'x'.repeat(300), url: 'https://beispiel.test/' });
    expect(fav(z1, a1.id)[0].titel).toHaveLength(200);
    const z2 = favoritUmschalten(z, a1.id, { titel: '  ', url: 'https://beispiel.test/p' });
    expect(fav(z2, a1.id)[0].titel).toBe('beispiel.test');
  });

  it('unbekannter Anwender: Zustand unverändert', () => {
    const { z } = basis();
    expect(favoritUmschalten(z, 'nix', { titel: 't', url: 'https://beispiel.test/' })).toBe(z);
  });

  it('Favoriten bleiben bei anwenderAendern und kundeAendern; anwenderLoeschen entfernt sie mit dem Anwender', () => {
    const { z, kunde, a1 } = basis();
    const z1 = favoritUmschalten(z, a1.id, { titel: 't', url: 'https://beispiel.test/' });
    const z2 = anwenderAendern(z1, a1.id, { name: 'Neu', kuerzel: 'NE', startAdressen: [] });
    const z3 = kundeAendern(z2, kunde.id, { name: 'Neu', kuerzel: 'NE', farbe: '#000000', downloadOrdner: '' });
    expect(fav(z3, a1.id)).toHaveLength(1);
    const z4 = anwenderLoeschen(z3, a1.id);
    expect(z4.kunden[0].anwender.some((a) => a.id === a1.id)).toBe(false);
  });
});
