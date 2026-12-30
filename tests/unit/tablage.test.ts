import { describe, expect, it } from 'vitest';
import { ladefehlerText, naechsteLage } from '../../src/main/tablage';

describe('naechsteLage', () => {
  it('laden und fertig', () => {
    expect(naechsteLage(null, { art: 'start' })).toEqual({ art: 'laedt' });
    expect(naechsteLage({ art: 'laedt' }, { art: 'stopp' })).toBeNull();
  });
  it('ein Fehler bleibt nach dem Ladeende stehen und endet mit dem nächsten Laden', () => {
    const f = naechsteLage({ art: 'laedt' }, { art: 'fehler', code: -102 });
    expect(f).toEqual({ art: 'fehler', text: 'Der Server lehnt die Verbindung ab.' });
    expect(naechsteLage(f, { art: 'stopp' })).toBe(f);
    expect(naechsteLage(f, { art: 'start' })).toEqual({ art: 'laedt' });
  });
  it('Abbruch (-3) ist kein Fehler', () => {
    expect(naechsteLage({ art: 'laedt' }, { art: 'fehler', code: -3 })).toEqual({ art: 'laedt' });
  });
  it('Absturz und Hänger; Hänger endet, wenn die Seite wieder antwortet', () => {
    expect(naechsteLage(null, { art: 'absturz' })?.art).toBe('fehler');
    const h = naechsteLage(null, { art: 'haengt' });
    expect(h?.art).toBe('haengt');
    expect(naechsteLage(h, { art: 'antwortet' })).toBeNull();
    expect(naechsteLage(null, { art: 'antwortet' })).toBeNull();
  });
  it('Zertifikatsfehler und unbekannte Codes', () => {
    expect(ladefehlerText(-201)).toContain('Zertifikat');
    expect(ladefehlerText(-324)).toContain('-324');
  });
});
