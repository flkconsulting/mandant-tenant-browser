import { describe, expect, it } from 'vitest';
import {
  anmeldedatenBereinigen, anmeldedatenSetzen, hostNormalisieren, passwortWaehlen,
  MAX_ANMELDENAME, MAX_PASSWORT, MAX_SEITEN,
} from '../../src/main/anmeldedaten';
import * as geteilt from '../../src/shared/anmeldedaten';
import { anwenderAnlegen, kundeAnlegen, leererZustand } from '../../src/main/model';
import type { Anmeldedaten } from '../../src/shared/model';

function basis() {
  const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
  const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
  return { z: a.z, anwender: a.anwender };
}
const seiten = (n: number) => Array.from({ length: n }, (_, i) => ({ host: `s${i}.example.test`, passwort: `Testwert-${i}` }));

describe('Grenzen', () => {
  it('Werte und Re-Export', () => {
    expect([MAX_ANMELDENAME, MAX_PASSWORT, MAX_SEITEN]).toEqual([200, 500, 50]);
    expect(geteilt.MAX_SEITEN).toBe(50);
    expect(geteilt.hostNormalisieren).toBe(hostNormalisieren);
  });
});

describe('hostNormalisieren', () => {
  it.each([
    ['HTTPS://Portal.Example.test:8443/pfad?x=1', 'portal.example.test'],
    ['portal.example.test', 'portal.example.test'],
    ['bücher.example', 'xn--bcher-kva.example'],
    ['  www.example.test ', 'www.example.test'],
  ])('%s', (e, a) => expect(hostNormalisieren(e)).toBe(a));
  it.each([[''], ['   '], ['a b'], ['user:pw@host.example'], [5], [null]])('ungültig: %s', (e) =>
    expect(hostNormalisieren(e)).toBeNull());
});

describe('anmeldedatenBereinigen', () => {
  it('Normalfall unverändert', () => {
    const d: Anmeldedaten = { anmeldename: 'admin@example.test', passwort: 'Testwert-1', seiten: [{ host: 'a.example.test', passwort: 'Testwert-2' }] };
    expect(anmeldedatenBereinigen(d)).toEqual(d);
  });
  it('doppelter Host: erster gewinnt, klein geschrieben', () => {
    const r = anmeldedatenBereinigen({ anmeldename: 'x', passwort: '', seiten: [{ host: 'A.example.test', passwort: 'Testwert-1' }, { host: 'a.example.test', passwort: 'Testwert-2' }] });
    expect(r?.seiten).toEqual([{ host: 'a.example.test', passwort: 'Testwert-1' }]);
  });
  it('höchstens 50 Seiten', () => {
    expect(anmeldedatenBereinigen({ anmeldename: 'x', passwort: '', seiten: seiten(60) })?.seiten).toHaveLength(50);
  });
  it('zu lange Felder', () => {
    const r = anmeldedatenBereinigen({
      anmeldename: 'a'.repeat(201), passwort: 'Testwert-1',
      seiten: [{ host: 'a.example.test', passwort: 'p'.repeat(501) }, { host: 'b.example.test', passwort: 'Testwert-2' }],
    });
    expect(r).toEqual({ anmeldename: '', passwort: 'Testwert-1', seiten: [{ host: 'b.example.test', passwort: 'Testwert-2' }] });
    expect(anmeldedatenBereinigen({ anmeldename: 'x', passwort: 'p'.repeat(501), seiten: [] })?.passwort).toBe('');
  });
  it('falsche Typen ohne Absturz', () => {
    expect(anmeldedatenBereinigen({ anmeldename: 'x', passwort: 5, seiten: 'x' })).toEqual({ anmeldename: 'x', passwort: '', seiten: [] });
    expect(anmeldedatenBereinigen({ anmeldename: 'x', passwort: '', seiten: [null, 5, { host: 'a b', passwort: 'q' }, { host: 'a.example.test', passwort: 7 }] })?.seiten).toEqual([]);
    expect(anmeldedatenBereinigen('x')).toBeUndefined();
  });
  it('alles leer oder undefined', () => {
    expect(anmeldedatenBereinigen({ anmeldename: '', passwort: '', seiten: [] })).toBeUndefined();
    expect(anmeldedatenBereinigen(undefined)).toBeUndefined();
  });
  it('Passwort wird nicht getrimmt', () => {
    expect(anmeldedatenBereinigen({ anmeldename: '', passwort: ' x ', seiten: [] })?.passwort).toBe(' x ');
  });
});

describe('anmeldedatenSetzen', () => {
  const daten: Anmeldedaten = { anmeldename: 'admin', passwort: 'Testwert-1', seiten: [{ host: 'a.example.test', passwort: 'Testwert-2' }] };
  it('ersetzt vollständig', () => {
    const { z, anwender } = basis();
    const r1 = anmeldedatenSetzen(z, anwender.id, daten);
    expect(r1.hinweis).toBeNull();
    expect(r1.z.kunden[0].anwender[0].anmeldedaten).toEqual(daten);
    const neu = { anmeldename: 'u2', passwort: '', seiten: [] };
    expect(anmeldedatenSetzen(r1.z, anwender.id, neu).z.kunden[0].anwender[0].anmeldedaten).toEqual(neu);
  });
  it('unbekannter Anwender', () => {
    const { z } = basis();
    const r = anmeldedatenSetzen(z, 'nix', daten);
    expect(r.z).toBe(z);
    expect(r.hinweis).toBeNull();
  });
  it('51 Seiten', () => {
    const { z, anwender } = basis();
    const r = anmeldedatenSetzen(z, anwender.id, { ...daten, seiten: seiten(51) });
    expect(r.hinweis).toBe('Höchstens 50 Seiten');
    expect(r.z).toBe(z);
  });
  it('ungültiger Host', () => {
    const { z, anwender } = basis();
    const r = anmeldedatenSetzen(z, anwender.id, { ...daten, seiten: [{ host: 'a b', passwort: 'x' }] });
    expect(r.hinweis).toBe('Ungültige Seite');
    expect(r.z).toBe(z);
  });
  it('alles leer entfernt anmeldedaten', () => {
    const { z, anwender } = basis();
    const r1 = anmeldedatenSetzen(z, anwender.id, daten);
    const r2 = anmeldedatenSetzen(r1.z, anwender.id, { anmeldename: '', passwort: '', seiten: [] });
    expect(r2.z.kunden[0].anwender[0].anmeldedaten).toBeUndefined();
    expect('anmeldedaten' in r2.z.kunden[0].anwender[0]).toBe(false);
  });
});

describe('passwortWaehlen', () => {
  const d: Anmeldedaten = { anmeldename: '', passwort: 'Testwert-S', seiten: [{ host: 'example.test', passwort: 'Testwert-1' }] };
  it('genau gleicher Host', () => expect(passwortWaehlen(d, 'example.test')).toEqual({ passwort: 'Testwert-1', quelle: 'seite' }));
  it('www und Subdomäne: Standard (D-14)', () => {
    expect(passwortWaehlen(d, 'www.example.test')).toEqual({ passwort: 'Testwert-S', quelle: 'standard' });
    expect(passwortWaehlen(d, 'sub.example.test')).toEqual({ passwort: 'Testwert-S', quelle: 'standard' });
  });
  it('Host null: Standard', () => expect(passwortWaehlen(d, null)).toEqual({ passwort: 'Testwert-S', quelle: 'standard' }));
  it('nichts Passendes', () => {
    expect(passwortWaehlen({ ...d, passwort: '' }, 'x.example.test')).toBeNull();
    expect(passwortWaehlen(undefined, 'example.test')).toBeNull();
  });
  it('leeres Seiten-Passwort: null', () => {
    expect(passwortWaehlen({ anmeldename: '', passwort: 'Testwert-S', seiten: [{ host: 'example.test', passwort: '' }] }, 'example.test')).toBeNull();
  });
});
