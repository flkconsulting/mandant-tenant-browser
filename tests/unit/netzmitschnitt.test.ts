import { describe, expect, it } from 'vitest';
// @ts-expect-error reines JS-Skript ohne Typen
import { auswerten, hostVon, lesenText } from '../../scripts/netzmitschnitt.mjs';

const netlog = {
  constants: {},
  events: [
    { type: 1, params: { url: 'https://login.example.test/oauth?code=geheim#x' } },
    { type: 1, params: { url: 'https://login.example.test/andere' } },
    { type: 2, params: { host: 'fonts.gstatic.com:443' } },
    { type: 2, params: { host: 'clients2.google.com:443' } },
    { type: 1, params: { url: 'https://update.googleapis.com/service/update2' } },
    { type: 1, params: { url: 'https://edgedl.me.gvt1.com/x' } },
    { type: 1, params: { url: 'https://ad.doubleclick.net/p' } },
    { type: 1, params: { url: 'https://lh3.googleusercontent.com/a' } },
    { type: 1, params: { url: 'https://notgoogle.example.test/' } },
    { type: 3, params: { source_dependency: 5 } },
    { type: 4 },
  ],
};

describe('netzmitschnitt', () => {
  it('trennt Google-Domains vom Rest und fasst doppelte zusammen', () => {
    const r = auswerten(netlog);
    expect(r.google).toEqual([
      'ad.doubleclick.net',
      'clients2.google.com',
      'edgedl.me.gvt1.com',
      'fonts.gstatic.com',
      'lh3.googleusercontent.com',
      'update.googleapis.com',
    ]);
    expect(r.rest).toEqual(['login.example.test', 'notgoogle.example.test']);
  });

  it('liefert nur Hosts, nie Pfad oder Query', () => {
    expect(hostVon('https://a.example.test:8443/pfad?token=x')).toBe('a.example.test');
    expect(hostVon('[::1]:443')).toBe('[::1]');
    expect(hostVon('kein host!')).toBeNull();
  });

  it('toleriert ein leeres NetLog', () => {
    expect(auswerten({})).toEqual({ google: [], rest: [] });
  });

  it('liest einen vollständigen Mitschnitt', () => {
    expect(lesenText(JSON.stringify(netlog)).events).toHaveLength(netlog.events.length);
  });

  it('liest einen abgebrochenen Mitschnitt ohne schließende Klammern', () => {
    const abgebrochen = '{"constants":{},"events":[\n{"params":{"url":"https://a.example.test/x"}},\n{"params":{"host":"fonts.gstatic.com:443"}},\n';
    expect(auswerten(lesenText(abgebrochen))).toEqual({ google: ['fonts.gstatic.com'], rest: ['a.example.test'] });
  });

  it('verwirft ein mitten im Ereignis abgeschnittenes Ende', () => {
    const abgebrochen = '{"constants":{},"events":[\n{"params":{"url":"https://a.example.test/x"}},\n{"params":{"url":"https://b.exa';
    expect(auswerten(lesenText(abgebrochen)).rest).toEqual(['a.example.test']);
  });

  it('nennt bei unlesbarem Log keinen Text daraus', () => {
    const geheim = 'COOKIE_GEHEIM_12345';
    let meldung = '';
    try {
      lesenText(`{"events":[ ${geheim} kaputt`);
    } catch (e) {
      meldung = String((e as Error).message);
    }
    expect(meldung).toBe('NetLog nicht lesbar.');
    expect(meldung).not.toContain(geheim);
  });
});
