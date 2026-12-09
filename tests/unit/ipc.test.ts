import { describe, expect, it } from 'vitest';
import { befehlPruefen } from '../../src/main/ipc';

describe('befehlPruefen', () => {
  it('akzeptiert gültige Befehle', () => {
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'Contoso', farbe: '#1b64d1', kuerzel: 'CO' })).toEqual({
      art: 'kundeAnlegen', name: 'Contoso', farbe: '#1b64d1', kuerzel: 'CO',
    });
    expect(befehlPruefen({ art: 'tabOeffnen', anwenderId: 'wegwerf', kundeId: 'k' })).not.toBeNull();
    expect(befehlPruefen({ art: 'seitenleisteUmschalten' })).toEqual({ art: 'seitenleisteUmschalten' });
    expect(befehlPruefen({ art: 'seitenBereich', x: 0, y: 1, width: 2, height: 3 })).not.toBeNull();
    expect(befehlPruefen({ art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A' })).not.toBeNull();
  });

  it('verwirft unbekannte Arten und Nicht-Objekte', () => {
    for (const x of [null, undefined, 5, 'x', [], { art: 'boese' }, {}, { art: 5 }]) {
      expect(befehlPruefen(x)).toBeNull();
    }
  });

  it('URL-Grenze ist 2048 für navigieren und anwenderAendern', () => {
    const a = { art: 'anwenderAendern', anwenderId: 'a', name: 'A', kuerzel: 'A' };
    expect(befehlPruefen({ art: 'navigieren', tabId: 't', eingabe: 'x'.repeat(2048) })).not.toBeNull();
    expect(befehlPruefen({ art: 'navigieren', tabId: 't', eingabe: 'x'.repeat(2049) })).toBeNull();
    expect(befehlPruefen({ ...a, startAdresse: 'x'.repeat(2048) })).not.toBeNull();
    expect(befehlPruefen({ ...a, startAdresse: 'x'.repeat(2049) })).toBeNull();
    const n = { art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A' };
    expect(befehlPruefen({ ...n, startAdresse: 'x'.repeat(2048) })).not.toBeNull();
    expect(befehlPruefen({ ...n, startAdresse: 'x'.repeat(2049) })).toBeNull();
  });

  it('verwirft falsche Feldtypen und Grenzen', () => {
    expect(befehlPruefen({ art: 'kundeAnlegen', name: '', farbe: '#1b64d1' })).toBeNull();
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'A', farbe: 'red; x' })).toBeNull();
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'A', farbe: '#1b64d1', kuerzel: 'ABCD' })).toBeNull();
    expect(befehlPruefen({ art: 'tabSchliessen', tabId: 7 })).toBeNull();
    expect(befehlPruefen({ art: 'navigieren', tabId: 't', eingabe: 'x'.repeat(2049) })).toBeNull();
    expect(befehlPruefen({ art: 'seitenBereich', x: 0, y: 0, width: NaN, height: 1 })).toBeNull();
    expect(befehlPruefen({ art: 'seitenBereich', x: '0', y: 0, width: 1, height: 1 })).toBeNull();
    expect(befehlPruefen({ art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A', startAdresse: 5 })).toBeNull();
  });

  it('prüft die Befehle zum Ändern', () => {
    const a = { art: 'anwenderAendern', anwenderId: 'a', name: 'N', kuerzel: 'NN', startAdresse: '' };
    expect(befehlPruefen(a)).toEqual(a);
    const k = { art: 'kundeAendern', kundeId: 'k', name: 'N', kuerzel: 'NN', farbe: '#112233' };
    expect(befehlPruefen(k)).toEqual(k);
    expect(befehlPruefen({ ...k, downloadOrdner: '' })).toEqual({ ...k, downloadOrdner: '' });
    expect(befehlPruefen({ art: 'downloadOrdnerWaehlen', kundeId: 'k' })).toEqual({ art: 'downloadOrdnerWaehlen', kundeId: 'k' });
    for (const x of [{ name: '' }, { name: 'x'.repeat(101) }, { kuerzel: 'ABCD' }, { kuerzel: '' }, { anwenderId: undefined }]) {
      expect(befehlPruefen({ ...a, ...x })).toBeNull();
    }
    for (const x of [{ name: '' }, { name: 'x'.repeat(101) }, { kuerzel: 'ABCD' }, { farbe: 'red' }, { farbe: '#12345' }, { kundeId: undefined }, { downloadOrdner: '/tmp' }, { downloadOrdner: null }]) {
      expect(befehlPruefen({ ...k, ...x })).toBeNull();
    }
    expect(befehlPruefen({ ...a, startAdresse: 5 })).toBeNull();
    expect(befehlPruefen({ art: 'downloadOrdnerWaehlen' })).toBeNull();
    expect(befehlPruefen({ art: 'downloadOrdnerWaehlen', kundeId: 'k', pfad: '/etc' })).toEqual({ art: 'downloadOrdnerWaehlen', kundeId: 'k' });
    expect(befehlPruefen({ ...a, pfad: '/etc' })).toEqual(a);
    expect(befehlPruefen({ ...k, pfad: '/etc' })).toEqual(k);
  });

  it('prüft die Befehle zu Favoriten', () => {
    expect(befehlPruefen({ art: 'favoritUmschalten', tabId: 't' })).toEqual({ art: 'favoritUmschalten', tabId: 't' });
    for (const x of [{ tabId: undefined }, { tabId: 5 }, { tabId: 'x'.repeat(101) }, { tabId: '' }]) {
      expect(befehlPruefen({ art: 'favoritUmschalten', ...x })).toBeNull();
    }
    // Titel und Adresse stammen aus dem Hauptprozess, nicht aus dem Befehl.
    expect(befehlPruefen({ art: 'favoritUmschalten', tabId: 't', titel: 'x', url: 'https://a.example/' })).toEqual({ art: 'favoritUmschalten', tabId: 't' });
    const e = { art: 'favoritEntfernen', anwenderId: 'a', url: 'https://a.example/' };
    expect(befehlPruefen(e)).toEqual(e);
    expect(befehlPruefen({ ...e, url: 'x'.repeat(2048) })).not.toBeNull();
    for (const x of [{ url: 'x'.repeat(2049) }, { url: '' }, { url: 5 }, { anwenderId: '' }, { anwenderId: 'x'.repeat(101) }, { anwenderId: undefined }]) {
      expect(befehlPruefen({ ...e, ...x })).toBeNull();
    }
    expect(befehlPruefen({ ...e, titel: 'x' })).toEqual(e);
  });
});
