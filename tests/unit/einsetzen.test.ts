import { describe, expect, it, vi } from 'vitest';
import type { Anmeldedaten } from '../../src/shared/model';

const ipc = vi.hoisted(() => {
  const l = new Map<string, Set<(e: unknown, a: unknown) => void>>();
  return {
    l,
    on: (k: string, f: (e: unknown, a: unknown) => void) => {
      if (!l.has(k)) l.set(k, new Set());
      l.get(k)!.add(f);
    },
    removeListener: (k: string, f: (e: unknown, a: unknown) => void) => void l.get(k)?.delete(f),
    anzahl: () => [...l.values()].reduce((n, s) => n + s.size, 0),
    senden: (k: string, e: unknown, a: unknown) => [...(l.get(k) ?? [])].forEach((f) => f(e, a)),
  };
});
vi.mock('electron', () => ({ ipcMain: { on: ipc.on, removeListener: ipc.removeListener } }));

import { einsetzenEntscheiden, feldAbfragen, MELDUNG_OHNE_HERKUNFT, feldBestaetigen, hostVon, mitZeitlimit, rahmenEigenerProzess, zielzeile, einsetzTabWaehlen } from '../../src/main/einsetzen';

const daten: Anmeldedaten = {
  anmeldename: 'frank.beispiel',
  passwort: 'Testwert-1',
  seiten: [{ host: 'portal.example.test', passwort: 'Testwert-2' }],
};
const PW_MELDUNG = 'Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.';

describe('einsetzenEntscheiden: Passwort', () => {
  it('Seiten-Passwort bei genau diesem Host', () => {
    expect(einsetzenEntscheiden({ aktion: 'passwort', art: 'password', host: 'portal.example.test', daten })).toEqual({
      ok: true, text: 'Testwert-2', meldung: 'Passwort eingesetzt (Seiten-Passwort für portal.example.test).',
    });
  });
  it('Standard bei anderem Host und bei www (D-14)', () => {
    for (const host of ['andere.example.test', 'www.portal.example.test']) {
      expect(einsetzenEntscheiden({ aktion: 'passwort', art: 'password', host, daten })).toEqual({
        ok: true, text: 'Testwert-1', meldung: 'Passwort eingesetzt (Standard-Passwort).',
      });
    }
  });
  it('nur in Passwortfelder', () => {
    for (const art of ['text', 'email', 'sonstiges'] as const) {
      expect(einsetzenEntscheiden({ aktion: 'passwort', art, host: 'a.example.test', daten })).toEqual({ ok: false, meldung: PW_MELDUNG });
    }
    expect(einsetzenEntscheiden({ aktion: 'passwort', art: 'keins', host: 'a.example.test', daten })).toEqual({ ok: false, meldung: 'Kein Feld ausgewählt.' });
  });
});

describe('einsetzenEntscheiden: Rahmen ohne erkennbare Herkunft (D-16)', () => {
  it('Passwort: nichts einsetzen, auch ohne Seiten-Passwörter', () => {
    const nurStandard: Anmeldedaten = { anmeldename: 'x', passwort: 'Testwert-Standard', seiten: [] };
    for (const d of [daten, nurStandard]) {
      expect(einsetzenEntscheiden({ aktion: 'passwort', art: 'password', host: null, daten: d })).toEqual({ ok: false, meldung: MELDUNG_OHNE_HERKUNFT });
    }
  });
  it('Anmeldename bleibt möglich', () => {
    expect(einsetzenEntscheiden({ aktion: 'name', art: 'text', host: null, daten })).toEqual({ ok: true, text: 'frank.beispiel', meldung: 'Anmeldename eingesetzt.' });
  });
});

describe('einsetzenEntscheiden: Anmeldename', () => {
  it('in Text- und E-Mail-Feld', () => {
    for (const art of ['text', 'email'] as const) {
      expect(einsetzenEntscheiden({ aktion: 'name', art, host: 'a.example.test', daten })).toEqual({
        ok: true, text: 'frank.beispiel', meldung: 'Anmeldename eingesetzt.',
      });
    }
  });
  it('Meldungen für Passwortfeld, sonstiges und keins', () => {
    expect(einsetzenEntscheiden({ aktion: 'name', art: 'password', host: null, daten })).toEqual({ ok: false, meldung: 'Anmeldename nicht in ein Passwortfeld.' });
    expect(einsetzenEntscheiden({ aktion: 'name', art: 'sonstiges', host: null, daten })).toEqual({ ok: false, meldung: 'Hier lässt sich kein Anmeldename einsetzen.' });
    expect(einsetzenEntscheiden({ aktion: 'name', art: 'keins', host: null, daten })).toEqual({ ok: false, meldung: 'Kein Feld ausgewählt.' });
  });
});

describe('einsetzenEntscheiden: leere Werte und Geheimhaltung', () => {
  it('Nichts hinterlegt', () => {
    const leer: Anmeldedaten = { anmeldename: '', passwort: '', seiten: [{ host: 'portal.example.test', passwort: '' }] };
    for (const d of [undefined, leer]) {
      expect(einsetzenEntscheiden({ aktion: 'name', art: 'text', host: 'portal.example.test', daten: d })).toEqual({ ok: false, meldung: 'Nichts hinterlegt.' });
      expect(einsetzenEntscheiden({ aktion: 'passwort', art: 'password', host: 'portal.example.test', daten: d })).toEqual({ ok: false, meldung: 'Nichts hinterlegt.' });
    }
  });
  it('keine Meldung enthält einen Wert', () => {
    const alle = [];
    for (const aktion of ['name', 'passwort'] as const)
      for (const art of ['password', 'text', 'email', 'sonstiges', 'keins'] as const)
        for (const host of ['portal.example.test', null]) alle.push(einsetzenEntscheiden({ aktion, art, host, daten }).meldung);
    const s = JSON.stringify(alle);
    expect(s).not.toContain('Testwert');
    expect(s).not.toContain('frank.beispiel');
  });
});

describe('zielzeile', () => {
  it('Passwortfeld mit Seiten- und Standard-Passwort', () => {
    expect(zielzeile({ art: 'password', host: 'portal.example.test', daten })).toBe('Ziel: Passwortfeld auf portal.example.test · Seiten-Passwort');
    expect(zielzeile({ art: 'password', host: 'andere.example.test', daten })).toBe('Ziel: Passwortfeld auf andere.example.test · Standard-Passwort');
  });
  it('Textfeld, ohne Feld, ohne Host', () => {
    expect(zielzeile({ art: 'text', host: 'a.example.test', daten })).toBe('Ziel: Textfeld auf a.example.test');
    expect(zielzeile({ art: 'keins', host: 'a.example.test', daten })).toBe('Ziel: kein Feld ausgewählt');
    expect(zielzeile({ art: 'password', host: null, daten })).toBe('Ziel: Passwortfeld · Herkunft unbekannt, kein Passwort');
  });
  it('Passwortfeld ohne hinterlegtes Passwort: nichts hinterlegt', () => {
    expect(zielzeile({ art: 'password', host: 'a.example.test', daten: undefined })).toBe('Ziel: Passwortfeld auf a.example.test · nichts hinterlegt');
    expect(zielzeile({ art: 'password', host: 'a.example.test', daten: { anmeldename: 'x', passwort: '', seiten: [] } })).toBe('Ziel: Passwortfeld auf a.example.test · nichts hinterlegt');
  });
  it('enthält nie einen Wert', () => {
    expect(zielzeile({ art: 'password', host: 'portal.example.test', daten })).not.toContain('Testwert');
    expect(zielzeile({ art: 'text', host: 'x.example.test', daten })).not.toContain('frank.beispiel');
  });
});

describe('einsetzTabWaehlen (D-13, Spec 7.4.1)', () => {
  const gehoertA = (id: string): boolean => id.startsWith('a');
  it('Pop-up eines eigenen Tabs gewinnt vor dem aktiven Tab', () => {
    expect(einsetzTabWaehlen({ popupTabId: 'a1', aktivTabId: 'a2', gehoertDazu: gehoertA })).toEqual({ tabId: 'a1', popup: true });
  });
  it('Pop-up eines fremden Tabs: Rückfall auf den aktiven Tab', () => {
    expect(einsetzTabWaehlen({ popupTabId: 'b1', aktivTabId: 'a2', gehoertDazu: gehoertA })).toEqual({ tabId: 'a2', popup: false });
  });
  it('Tab im eigenen Fenster: nach dem Pop-up, vor dem aktiven Tab, nur beim eigenen Anwender', () => {
    expect(einsetzTabWaehlen({ popupTabId: 'a1', eigenerTabId: 'a3', aktivTabId: 'a2', gehoertDazu: gehoertA })).toEqual({ tabId: 'a1', popup: true });
    expect(einsetzTabWaehlen({ popupTabId: null, eigenerTabId: 'a3', aktivTabId: 'a2', gehoertDazu: gehoertA })).toEqual({ tabId: 'a3', popup: false });
    expect(einsetzTabWaehlen({ popupTabId: null, eigenerTabId: 'b3', aktivTabId: 'a2', gehoertDazu: gehoertA })).toEqual({ tabId: 'a2', popup: false });
  });
  it('ohne Pop-up der aktive Tab, ohne beides null', () => {
    expect(einsetzTabWaehlen({ popupTabId: null, aktivTabId: 'b2', gehoertDazu: gehoertA })).toEqual({ tabId: 'b2', popup: false });
    expect(einsetzTabWaehlen({ popupTabId: null, aktivTabId: null, gehoertDazu: gehoertA })).toBeNull();
  });
});

describe('hostVon', () => {
  it('nur http und https', () => {
    expect(hostVon({ url: 'https://Portal.Example.test:8443/x' } as never)).toBe('portal.example.test');
    expect(hostVon({ url: 'file:///x' } as never)).toBeNull();
    expect(hostVon({ url: 'about:blank' } as never)).toBeNull();
    expect(hostVon({ url: 'kaputt' } as never)).toBeNull();
  });
  it('ohne eigene Adresse: Host aus der Herkunft (D-16)', () => {
    expect(hostVon({ url: 'about:blank', origin: 'https://portal.example.test' } as never)).toBe('portal.example.test');
    expect(hostVon({ url: 'about:srcdoc', origin: 'https://portal.example.test:8443' } as never)).toBe('portal.example.test');
    expect(hostVon({ url: 'blob:https://portal.example.test/0a1b', origin: 'https://portal.example.test' } as never)).toBe('portal.example.test');
    expect(hostVon({ url: '', origin: 'http://a.example.test' } as never)).toBe('a.example.test');
  });
  it('undurchsichtige oder fremde Herkunft: kein Host', () => {
    expect(hostVon({ url: 'about:srcdoc', origin: 'null' } as never)).toBeNull();
    expect(hostVon({ url: 'data:text/html,x', origin: 'null' } as never)).toBeNull();
    expect(hostVon({ url: 'file:///x', origin: 'file://' } as never)).toBeNull();
  });
  it('eigene http-Adresse geht vor der Herkunft (Sandbox-Rahmen)', () => {
    expect(hostVon({ url: 'https://login.example.test/x', origin: 'null' } as never)).toBe('login.example.test');
  });
});

describe('feldAbfragen', () => {
  const frame = () => {
    const f = { send: vi.fn() };
    return f;
  };
  const idVon = (f: { send: ReturnType<typeof vi.fn> }): string => (f.send.mock.calls[0][1] as { id: string }).id;

  it('nimmt die richtige Antwort an', async () => {
    const f = frame();
    const vorher = ipc.anzahl();
    const p = feldAbfragen(f as never, 200);
    expect(f.send.mock.calls[0][0]).toBe('kb:feld-frage');
    ipc.senden('kb:feld-antwort', { senderFrame: f }, { id: idVon(f), art: 'password' });
    await expect(p).resolves.toBe('password');
    expect(ipc.anzahl()).toBe(vorher);
  });
  it('ignoriert falsche id und anderen Rahmen', async () => {
    const f = frame();
    const vorher = ipc.anzahl();
    const p = feldAbfragen(f as never, 30);
    ipc.senden('kb:feld-antwort', { senderFrame: f }, { id: 'falsch', art: 'password' });
    ipc.senden('kb:feld-antwort', { senderFrame: {} }, { id: idVon(f), art: 'password' });
    ipc.senden('kb:feld-antwort', { senderFrame: f }, { id: idVon(f), art: 'boese' });
    await expect(p).resolves.toBeNull();
    expect(ipc.anzahl()).toBe(vorher);
  });
  it('null ohne Antwort; Listener entfernt', async () => {
    const f = frame();
    const vorher = ipc.anzahl();
    await expect(feldAbfragen(f as never, 20)).resolves.toBeNull();
    expect(ipc.anzahl()).toBe(vorher);
  });
  it('null und aufgeräumt, wenn send wirft', async () => {
    const f = { send: vi.fn(() => { throw new Error('weg'); }) };
    const vorher = ipc.anzahl();
    await expect(feldAbfragen(f as never, 20)).resolves.toBeNull();
    expect(ipc.anzahl()).toBe(vorher);
  });
});

describe('rahmenEigenerProzess', () => {
  const haupt = { processId: 10 };
  it('Hauptrahmen und gleicher Prozess: erlaubt', () => {
    expect(rahmenEigenerProzess(haupt as never, haupt as never)).toBe(false);
    expect(rahmenEigenerProzess({ processId: 10 } as never, haupt as never)).toBe(false);
  });
  it('anderer Prozess: nicht erlaubt', () => {
    expect(rahmenEigenerProzess({ processId: 11 } as never, haupt as never)).toBe(true);
  });
});

describe('feldBestaetigen', () => {
  const rahmen = (url = 'http://a.example.test/') => ({ url, isDestroyed: () => false });
  it('gleiche Art und Adresse: bestätigt', async () => {
    const f = rahmen();
    expect(await feldBestaetigen(f as never, 'password', f.url, async () => 'password')).toBe(true);
  });
  it('geänderte Art: nicht bestätigt', async () => {
    const f = rahmen();
    expect(await feldBestaetigen(f as never, 'password', f.url, async () => 'text')).toBe(false);
    expect(await feldBestaetigen(f as never, 'password', f.url, async () => null)).toBe(false);
  });
  it('Adresse vorher oder während der Abfrage geändert: nicht bestätigt', async () => {
    const f = rahmen('http://b.example.test/');
    expect(await feldBestaetigen(f as never, 'password', 'http://a.example.test/', async () => 'password')).toBe(false);
    const g = rahmen();
    expect(
      await feldBestaetigen(g as never, 'password', g.url, async () => {
        g.url = 'http://c.example.test/';
        return 'password';
      }),
    ).toBe(false);
  });
  it('zerstörter Rahmen: nicht bestätigt', async () => {
    const f = { url: 'x', isDestroyed: () => true };
    expect(await feldBestaetigen(f as never, 'password', 'x', async () => 'password')).toBe(false);
  });
});

describe('mitZeitlimit', () => {
  it('liefert das Ergebnis oder lehnt nach Ablauf ab', async () => {
    await expect(mitZeitlimit(Promise.resolve(5), 50)).resolves.toBe(5);
    await expect(mitZeitlimit(new Promise(() => {}), 20)).rejects.toThrow();
  });
});
