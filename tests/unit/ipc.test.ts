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

  it('verwirft falsche Feldtypen und Grenzen', () => {
    expect(befehlPruefen({ art: 'kundeAnlegen', name: '', farbe: '#1b64d1' })).toBeNull();
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'A', farbe: 'red; x' })).toBeNull();
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'A', farbe: '#1b64d1', kuerzel: 'ABCD' })).toBeNull();
    expect(befehlPruefen({ art: 'tabSchliessen', tabId: 7 })).toBeNull();
    expect(befehlPruefen({ art: 'navigieren', tabId: 't', eingabe: 'x'.repeat(2001) })).toBeNull();
    expect(befehlPruefen({ art: 'seitenBereich', x: 0, y: 0, width: NaN, height: 1 })).toBeNull();
    expect(befehlPruefen({ art: 'seitenBereich', x: '0', y: 0, width: 1, height: 1 })).toBeNull();
    expect(befehlPruefen({ art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A', startAdresse: 5 })).toBeNull();
  });
});
