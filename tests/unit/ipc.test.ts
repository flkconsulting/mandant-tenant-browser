import { describe, expect, it, vi } from 'vitest';
import { befehlPruefen, blasenBefehlPruefen, ipcAnfragenRegistrieren, ipcBlaseRegistrieren, ipcRegistrieren, ipcTabfensterRegistrieren, tabfensterBefehlPruefen, vonOberflaeche } from '../../src/main/ipc';

const handler = vi.hoisted(() => ({ map: new Map<string, (e: unknown, ...a: unknown[]) => unknown>() }));
vi.mock('electron', () => ({
  ipcMain: { handle: (k: string, f: (e: unknown, ...a: unknown[]) => unknown) => handler.map.set(k, f) },
}));

const ui = { isDestroyed: () => false, mainFrame: { f: 1 } };
const richtig = { sender: ui, senderFrame: ui.mainFrame };
const uiFn = () => ui as never;

describe('befehlPruefen', () => {
  it('akzeptiert gültige Befehle', () => {
    expect(befehlPruefen({ art: 'kundeAnlegen', name: 'Contoso', farbe: '#1b64d1', kuerzel: 'CO' })).toEqual({
      art: 'kundeAnlegen', name: 'Contoso', farbe: '#1b64d1', kuerzel: 'CO',
    });
    expect(befehlPruefen({ art: 'tabOeffnen', anwenderId: 'wegwerf', kundeId: 'k' })).not.toBeNull();
    expect(befehlPruefen({ art: 'seitenleisteUmschalten' })).toEqual({ art: 'seitenleisteUmschalten' });
    expect(befehlPruefen({ art: 'favoritenleisteUmschalten' })).toEqual({ art: 'favoritenleisteUmschalten' });
    expect(befehlPruefen({ art: 'seitenBereich', x: 0, y: 1, width: 2, height: 3 })).not.toBeNull();
    expect(befehlPruefen({ art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A' })).not.toBeNull();
    expect(befehlPruefen({ art: 'downloadsUmschalten' })).toEqual({ art: 'downloadsUmschalten' });
    // Download-Aktionen kommen nur aus der Blase, nicht aus der Oberfläche.
    expect(befehlPruefen({ art: 'downloadOeffnen', downloadId: 'd' })).toBeNull();
    expect(befehlPruefen({ art: 'downloadsAufraeumen', kundeId: 'k' })).toBeNull();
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

  it('prüft die Suche auf der Seite', () => {
    const s = { art: 'seitensuche', text: 'abc', richtung: 'neu' };
    expect(befehlPruefen(s)).toEqual(s);
    expect(befehlPruefen({ ...s, text: '' })).not.toBeNull();
    expect(befehlPruefen({ ...s, text: 'x'.repeat(201) })).toBeNull();
    expect(befehlPruefen({ ...s, richtung: 'x' })).toBeNull();
    expect(befehlPruefen({ art: 'seitensucheBeenden', x: 1 })).toEqual({ art: 'seitensucheBeenden' });
  });

  it('prüft den Zoom-Befehl', () => {
    const z = { art: 'zoom', tabId: 't', richtung: 'groesser' };
    expect(befehlPruefen(z)).toEqual(z);
    expect(befehlPruefen({ ...z, richtung: 2 })).toBeNull();
    expect(befehlPruefen({ ...z, tabId: 7 })).toBeNull();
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
    expect(befehlPruefen({ art: 'favoritUmschalten', tabId: 't' })).toBeNull();
    const s1 = { art: 'favoritSetzen', tabId: 't', titel: 'T', ordner: 'O' };
    expect(befehlPruefen(s1)).toEqual(s1);
    expect(befehlPruefen({ ...s1, ordner: null })).toEqual({ ...s1, ordner: null });
    // Adresse stammt aus dem Hauptprozess, nicht aus dem Befehl.
    expect(befehlPruefen({ ...s1, url: 'https://a.example/', x: 1 })).toEqual(s1);
    expect(befehlPruefen({ ...s1, titel: 'x'.repeat(200) })).not.toBeNull();
    for (const x of [{ tabId: undefined }, { tabId: '' }, { titel: 'x'.repeat(201) }, { titel: 5 }, { ordner: 'x'.repeat(41) }, { ordner: 5 }, { ordner: undefined }]) {
      expect(befehlPruefen({ ...s1, ...x })).toBeNull();
    }
    const e = { art: 'favoritEntfernen', anwenderId: 'a', url: 'https://a.example/' };
    expect(befehlPruefen(e)).toEqual(e);
    expect(befehlPruefen({ ...e, url: 'x'.repeat(2048) })).not.toBeNull();
    for (const x of [{ url: 'x'.repeat(2049) }, { url: '' }, { url: 5 }, { anwenderId: '' }, { anwenderId: 'x'.repeat(101) }, { anwenderId: undefined }]) {
      expect(befehlPruefen({ ...e, ...x })).toBeNull();
    }
    expect(befehlPruefen({ ...e, titel: 'x' })).toEqual(e);
  });

  it('prüft die neuen Ordner- und Menübefehle', () => {
    const url = 'https://a.example/';
    const faelle: { b: Record<string, unknown>; schlecht: Record<string, unknown>[] }[] = [
      { b: { art: 'favoritUmbenennen', anwenderId: 'a', url, titel: 'T' }, schlecht: [{ titel: 'x'.repeat(201) }, { titel: 5 }, { url: 'x'.repeat(2049) }, { url: 5 }, { anwenderId: '' }] },
      { b: { art: 'favoritVerschieben', anwenderId: 'a', url, ordner: 'O' }, schlecht: [{ ordner: 'x'.repeat(41) }, { ordner: 5 }, { ordner: undefined }, { url: 'x'.repeat(2049) }] },
      { b: { art: 'ordnerAnlegen', anwenderId: 'a', name: 'N' }, schlecht: [{ name: 'x'.repeat(41) }, { name: 5 }, { anwenderId: undefined }] },
      { b: { art: 'ordnerUmbenennen', anwenderId: 'a', alt: 'A', neu: 'N' }, schlecht: [{ alt: 'x'.repeat(41) }, { neu: 'x'.repeat(41) }, { alt: 5 }, { neu: 5 }] },
      { b: { art: 'ordnerEntfernen', anwenderId: 'a', name: 'N' }, schlecht: [{ name: 'x'.repeat(41) }, { name: 5 }] },
      { b: { art: 'favoritenMenue', anwenderId: 'a', ziel: { art: 'favorit', url }, x: 1, y: 2 }, schlecht: [{ x: NaN }, { y: Infinity }, { x: '1' }, { ziel: { art: 'nix' } }, { ziel: { art: 'favorit', url: 5 } }, { ziel: { art: 'favorit', url: 'x'.repeat(2049) } }, { ziel: { art: 'ordner', name: 'x'.repeat(41) } }, { ziel: null }, { ziel: undefined }] },
    ];
    for (const { b, schlecht } of faelle) {
      expect(befehlPruefen(b)).toEqual(b);
      expect(befehlPruefen({ ...b, extra: 'x' })).toEqual(b);
      for (const x of schlecht) expect(befehlPruefen({ ...b, ...x }), JSON.stringify(x)).toBeNull();
    }
    const m = { art: 'favoritenMenue', anwenderId: 'a', x: 1, y: 2 };
    expect(befehlPruefen({ ...m, ziel: { art: 'ordner', name: 'O' } })).toEqual({ ...m, ziel: { art: 'ordner', name: 'O' } });
    expect(befehlPruefen({ ...m, ziel: { art: 'ordnerOeffnen', name: 'O', z: 1 } })).toEqual({ ...m, ziel: { art: 'ordnerOeffnen', name: 'O' } });
    expect(befehlPruefen({ ...m, ziel: { art: 'leiste', q: 1 } })).toEqual({ ...m, ziel: { art: 'leiste' } });
  });
});

describe('befehlPruefen: Anmeldedaten', () => {
  const daten = { anmeldename: 'anna@kunde.example.test', passwort: 'Testwert-1', seiten: [{ host: 'Portal.Example.Test', passwort: 'Testwert-2' }] };
  const befehl = { art: 'anmeldedatenSetzen', anwenderId: 'a', anmeldedaten: daten };

  it('lässt gültige Anmeldedaten unverändert durch und entfernt überzählige Felder', () => {
    expect(befehlPruefen(befehl)).toEqual(befehl);
    const r = befehlPruefen({ ...befehl, extra: 1, anmeldedaten: { ...daten, extra: 2, seiten: [{ host: 'h.example.test', passwort: 'x', extra: 3 }] } });
    expect(r).toEqual({ art: 'anmeldedatenSetzen', anwenderId: 'a', anmeldedaten: { ...daten, seiten: [{ host: 'h.example.test', passwort: 'x' }] } });
  });

  it('verwirft ungültige Anmeldedaten', () => {
    const seiten51 = Array.from({ length: 51 }, (_, i) => ({ host: `h${i}.example.test`, passwort: 'x' }));
    expect(befehlPruefen({ ...befehl, anmeldedaten: { ...daten, seiten: seiten51 } })).not.toBeNull();
    expect(befehlPruefen({ ...befehl, anmeldedaten: { ...daten, seiten: [...seiten51, { host: 'z.example.test', passwort: 'x' }] } })).toBeNull();
    for (const d of [
      { ...daten, anmeldename: 'x'.repeat(201) },
      { ...daten, passwort: 'x'.repeat(501) },
      { ...daten, seiten: [{ host: 'a.example.test', passwort: 'x'.repeat(501) }] },
      { ...daten, seiten: 'nein' },
      { ...daten, seiten: [{ host: 'a.example.test' }] },
      { ...daten, seiten: [{ host: 5, passwort: 'x' }] },
      { ...daten, seiten: [null] },
      { ...daten, anmeldename: 5 },
      null,
    ]) expect(befehlPruefen({ ...befehl, anmeldedaten: d })).toBeNull();
    expect(befehlPruefen({ art: 'anmeldedatenSetzen', anwenderId: 'a' })).toBeNull();
    expect(befehlPruefen({ ...befehl, anwenderId: 5 })).toBeNull();
  });

  it('anwenderAnlegen mit optionalen Anmeldedaten', () => {
    const n = { art: 'anwenderAnlegen', kundeId: 'k', name: 'A', kuerzel: 'A' };
    expect(befehlPruefen({ ...n, anmeldedaten: daten })).toEqual({ ...n, anmeldedaten: daten });
    expect(befehlPruefen({ ...n, anmeldedaten: { ...daten, passwort: 'x'.repeat(501) } })).toBeNull();
    expect(befehlPruefen(n)).toEqual(n);
  });

  it('loggt beim Ablehnen und bei Fehlern keinen Wert aus dem Befehl', () => {
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const ausfuehren = vi.fn(() => {
      throw new Error('Testwert-1');
    });
    ipcRegistrieren(uiFn, ausfuehren);
    const h = handler.map.get('kb:befehl')!;
    h(richtig, { ...befehl, anmeldedaten: { ...daten, seiten: 'Testwert-1' } });
    h(richtig, { ...befehl, anmeldedaten: { ...daten, passwort: 'Testwert-1'.repeat(100) } });
    h({ sender: {}, senderFrame: ui.mainFrame }, befehl);
    expect(ausfuehren).not.toHaveBeenCalled();
    h(richtig, befehl);
    expect(ausfuehren).toHaveBeenCalledTimes(1);
    expect(fehler).toHaveBeenCalledTimes(4);
    expect(JSON.stringify([...fehler.mock.calls, ...log.mock.calls])).not.toContain('Testwert-1');
    fehler.mockRestore();
    log.mockRestore();
  });
});

describe('vonOberflaeche und ipcAnfragenRegistrieren', () => {
  it('vonOberflaeche prüft Sender, Frame und Fenster', () => {
    expect(vonOberflaeche(richtig, uiFn)).toBe(true);
    expect(vonOberflaeche({ sender: {}, senderFrame: ui.mainFrame }, uiFn)).toBe(false);
    expect(vonOberflaeche({ sender: ui, senderFrame: {} }, uiFn)).toBe(false);
    expect(vonOberflaeche(richtig, () => null)).toBe(false);
    expect(vonOberflaeche(richtig, () => ({ ...ui, isDestroyed: () => true }) as never)).toBe(false);
  });

  it('liefert nur an die Oberfläche und nur für gültige Ids', () => {
    const d = { anmeldename: 'a', passwort: 'Testwert-1', seiten: [] };
    const lesen = vi.fn((id: string) => (id === 'a' ? d : null));
    ipcAnfragenRegistrieren(uiFn, { anmeldedatenLesen: lesen, anmeldungZiel: async () => '' });
    const h = handler.map.get('kb:anmeldedaten')!;
    expect(h(richtig, 'a')).toEqual(d);
    expect(h(richtig, 'unbekannt')).toBeNull();
    expect(lesen).toHaveBeenCalledTimes(2);
    lesen.mockClear();
    expect(h({ sender: {}, senderFrame: ui.mainFrame }, 'a')).toBeNull();
    expect(h({ sender: ui, senderFrame: {} }, 'a')).toBeNull();
    for (const x of [5, null, undefined, '', 'x'.repeat(101), { id: 'a' }]) expect(h(richtig, x)).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it('gibt bei einem Fehler null zurück und loggt nur die Fehlerklasse', () => {
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    ipcAnfragenRegistrieren(uiFn, { anmeldedatenLesen: () => { throw new Error('Testwert-1'); }, anmeldungZiel: async () => '' });
    expect(handler.map.get('kb:anmeldedaten')!(richtig, 'a')).toBeNull();
    expect(JSON.stringify(fehler.mock.calls)).not.toContain('Testwert-1');
    fehler.mockRestore();
  });

  it('Zielzeile nur für die Oberfläche und gültige Ids; Fehler ergeben leeren Text ohne Wert im Log', async () => {
    const ziel = vi.fn(async (id: string) => `Ziel: ${id}`);
    ipcAnfragenRegistrieren(uiFn, { anmeldedatenLesen: () => null, anmeldungZiel: ziel });
    const h = handler.map.get('kb:anmeldung-ziel')!;
    expect(await h(richtig, 'a')).toBe('Ziel: a');
    expect(await h({ sender: {}, senderFrame: ui.mainFrame }, 'a')).toBe('');
    expect(await h(richtig, 5)).toBe('');
    expect(ziel).toHaveBeenCalledTimes(1);
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    ipcAnfragenRegistrieren(uiFn, { anmeldedatenLesen: () => null, anmeldungZiel: async () => { throw new Error('Testwert-1'); } });
    expect(await handler.map.get('kb:anmeldung-ziel')!(richtig, 'a')).toBe('');
    expect(JSON.stringify(fehler.mock.calls)).not.toContain('Testwert-1');
    fehler.mockRestore();
  });
});

describe('befehlPruefen anmeldungEinsetzen', () => {
  it('akzeptiert nur gültige Aktionen', () => {
    expect(befehlPruefen({ art: 'anmeldungEinsetzen', anwenderId: 'a', aktion: 'name' })).toEqual({ art: 'anmeldungEinsetzen', anwenderId: 'a', aktion: 'name' });
    expect(befehlPruefen({ art: 'anmeldungEinsetzen', anwenderId: 'a', aktion: 'passwort' })).not.toBeNull();
    expect(befehlPruefen({ art: 'anmeldungEinsetzen', anwenderId: 'a', aktion: 'x' })).toBeNull();
    expect(befehlPruefen({ art: 'anmeldungEinsetzen', anwenderId: '', aktion: 'name' })).toBeNull();
    expect(befehlPruefen({ art: 'anmeldungEinsetzen', aktion: 'name' })).toBeNull();
  });
});

describe('Blasenkanal', () => {
  it('blasenBefehlPruefen lässt nur Download-Aktionen und Blasen-Rückmeldungen durch', () => {
    expect(blasenBefehlPruefen({ art: 'downloadZeigen', downloadId: 'd', pfad: '/etc/passwd' })).toEqual({ art: 'downloadZeigen', downloadId: 'd' });
    expect(blasenBefehlPruefen({ art: 'downloadOeffnen', downloadId: 'd' })).not.toBeNull();
    expect(blasenBefehlPruefen({ art: 'downloadAbbrechen', downloadId: 'd' })).not.toBeNull();
    expect(blasenBefehlPruefen({ art: 'downloadsAufraeumen', kundeId: 'fremd' })).toEqual({ art: 'downloadsAufraeumen' });
    expect(blasenBefehlPruefen({ art: 'blaseHoehe', hoehe: 120 })).toEqual({ art: 'blaseHoehe', hoehe: 120 });
    expect(blasenBefehlPruefen({ art: 'blaseZeiger', drin: true })).toEqual({ art: 'blaseZeiger', drin: true });
    expect(blasenBefehlPruefen({ art: 'blaseSchliessen' })).toEqual({ art: 'blaseSchliessen' });
    for (const x of [
      { art: 'downloadOeffnen' },
      { art: 'downloadOeffnen', downloadId: 'x'.repeat(101) },
      { art: 'blaseHoehe', hoehe: -1 },
      { art: 'blaseHoehe', hoehe: 5000 },
      { art: 'blaseHoehe', hoehe: Number.NaN },
      { art: 'blaseZeiger', drin: 'ja' },
      { art: 'kundeLoeschen', kundeId: 'k' },
      { art: 'navigieren', tabId: 't', eingabe: 'x.de' },
      null,
      'downloadOeffnen',
    ]) expect(blasenBefehlPruefen(x)).toBeNull();
  });

  it('nimmt nur Befehle der Blase an; die Oberfläche ist dort kein Absender', () => {
    const blase = { isDestroyed: () => false, mainFrame: { f: 2 } };
    const ausfuehren = vi.fn();
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    ipcBlaseRegistrieren(() => blase as never, ausfuehren);
    const h = handler.map.get('kb:blase')!;
    h({ sender: blase, senderFrame: blase.mainFrame }, { art: 'blaseSchliessen' });
    h(richtig, { art: 'blaseSchliessen' });
    h({ sender: blase, senderFrame: {} }, { art: 'blaseSchliessen' });
    h({ sender: blase, senderFrame: blase.mainFrame }, { art: 'kundeLoeschen', kundeId: 'k' });
    expect(ausfuehren).toHaveBeenCalledTimes(1);
    expect(ausfuehren).toHaveBeenCalledWith({ art: 'blaseSchliessen' });
    fehler.mockRestore();
  });
});

describe('eigene Tab-Fenster', () => {
  it('prüft die Befehle der Leiste', () => {
    expect(tabfensterBefehlPruefen({ art: 'zurueckholen', tabId: 'fremd' })).toEqual({ art: 'zurueckholen' });
    expect(tabfensterBefehlPruefen({ art: 'navigieren', eingabe: 'x'.repeat(2048) })).not.toBeNull();
    for (const x of [null, 5, {}, { art: 'navigieren' }, { art: 'navigieren', eingabe: 'x'.repeat(2049) }, { art: 'kundeLoeschen', kundeId: 'k' }]) {
      expect(tabfensterBefehlPruefen(x)).toBeNull();
    }
  });

  it('bestimmt den Tab am Absender und weist fremde Absender ab', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const leiste = (n: number) => ({ isDestroyed: () => false, mainFrame: { n } });
    const a = leiste(1);
    const b = leiste(2);
    const aus = vi.fn();
    ipcTabfensterRegistrieren(() => [['ta', a], ['tb', b]] as never, aus);
    const f = handler.map.get('kb:tabfenster')!;
    f({ sender: b, senderFrame: b.mainFrame }, { art: 'vor', tabId: 'ta' });
    expect(aus.mock.calls).toEqual([['tb', { art: 'vor' }]]);
    f(richtig, { art: 'vor' });
    f({ sender: b, senderFrame: { n: 3 } }, { art: 'vor' });
    f({ sender: a, senderFrame: a.mainFrame }, { art: 'boese' });
    expect(aus).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
