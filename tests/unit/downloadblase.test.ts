import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ WebContentsView: class {} }));

import { BLASE_AUTO_MS, BLASE_BREITE, blasenLage, Downloadblase, type BlasenAnsicht } from '../../src/main/downloadblase';
import type { BlasenStand, DownloadAnsicht } from '../../src/shared/api';

const dl = (id: string, status: DownloadAnsicht['status'] = 'laeuft'): DownloadAnsicht => ({
  id,
  kundeId: 'k1',
  datei: `${id}.txt`,
  ordner: '/dl',
  status,
  empfangen: 0,
  gesamt: 0,
  oeffnenErlaubt: true,
});

const BEREICH = { x: 0, y: 100, width: 1000, height: 600 };

function aufbau() {
  let fokus: (drin: boolean) => void = () => undefined;
  const a = {
    lagen: [] as { x: number; y: number; width: number; height: number }[],
    sichtbar: false,
    staende: [] as BlasenStand[],
    fokussiert: 0,
    zerstoert: false,
  };
  const ansicht: BlasenAnsicht = {
    webContents: {} as never,
    lage: (r) => void a.lagen.push(r),
    sichtbar: (v) => void (a.sichtbar = v),
    stand: (s) => void a.staende.push(s),
    fokus: () => void a.fokussiert++,
    zerstoeren: () => void (a.zerstoert = true),
  };
  let zeit = 1000;
  const aenderung = vi.fn();
  const erzeugen = vi.fn((f: (drin: boolean) => void) => {
    fokus = f;
    return ansicht;
  });
  const blase = new Downloadblase(erzeugen, aenderung, () => zeit);
  blase.bereichSetzen(BEREICH);
  return {
    blase,
    a,
    aenderung,
    erzeugen,
    fokus: (drin: boolean) => fokus(drin),
    vorspulen: (ms: number) => {
      zeit += ms;
      vi.advanceTimersByTime(ms);
    },
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('blasenLage', () => {
  it('liegt oben rechts in der Seitenfläche, so hoch wie der Inhalt', () => {
    expect(blasenLage(BEREICH, 150)).toEqual({ x: 1000 - BLASE_BREITE - 8, y: 104, width: BLASE_BREITE, height: 150 });
  });

  it('wird nie höher als die Seitenfläche und verschwindet, wenn die Fläche fehlt', () => {
    expect(blasenLage(BEREICH, 5000)?.height).toBe(600 - 8);
    expect(blasenLage({ x: 0, y: 0, width: 0, height: 0 }, 150)).toBeNull();
    expect(blasenLage({ x: 0, y: 0, width: 150, height: 600 }, 150)).toBeNull();
  });
});

describe('Downloadblase', () => {
  it('öffnet bei neuem Download ohne Fokus und schließt nach BLASE_AUTO_MS', () => {
    const t = aufbau();
    t.blase.aktualisieren('k1', [dl('a')]);
    expect(t.erzeugen).not.toHaveBeenCalled();
    t.blase.automatisch();
    expect(t.blase.istOffen()).toBe(true);
    expect(t.a.sichtbar).toBe(true);
    expect(t.a.fokussiert).toBe(0);
    expect(t.a.staende.at(-1)).toEqual({ downloads: [dl('a')] });
    expect(t.aenderung).toHaveBeenCalled();
    t.vorspulen(BLASE_AUTO_MS - 1);
    expect(t.blase.istOffen()).toBe(true);
    t.vorspulen(1);
    expect(t.blase.istOffen()).toBe(false);
    expect(t.a.sichtbar).toBe(false);
  });

  it('bleibt offen, solange der Zeiger darin ist, und schließt danach wieder verzögert', () => {
    const t = aufbau();
    t.blase.aktualisieren('k1', [dl('a')]);
    t.blase.automatisch();
    t.blase.zeiger(true);
    t.vorspulen(BLASE_AUTO_MS * 3);
    expect(t.blase.istOffen()).toBe(true);
    t.blase.zeiger(false);
    t.vorspulen(BLASE_AUTO_MS);
    expect(t.blase.istOffen()).toBe(false);
  });

  it('Klick aufs Symbol öffnet mit Fokus ohne Zeitablauf; Fokusverlust schließt', () => {
    const t = aufbau();
    t.blase.aktualisieren('k1', [dl('a', 'fertig')]);
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(true);
    expect(t.a.fokussiert).toBe(1);
    t.fokus(true);
    t.vorspulen(BLASE_AUTO_MS * 3);
    expect(t.blase.istOffen()).toBe(true);
    t.fokus(false);
    expect(t.blase.istOffen()).toBe(false);
    // Der Klick aufs Symbol, der den Fokusverlust ausgelöst hat, öffnet nicht gleich wieder.
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(false);
    t.vorspulen(1000);
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(true);
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(false);
  });

  it('ein Klick in die automatisch geöffnete Blase hält sie offen', () => {
    const t = aufbau();
    t.blase.aktualisieren('k1', [dl('a')]);
    t.blase.automatisch();
    t.fokus(true);
    t.vorspulen(BLASE_AUTO_MS * 2);
    expect(t.blase.istOffen()).toBe(true);
    // Ein weiterer Download setzt keinen Zeitablauf, solange sie fest offen ist.
    t.blase.automatisch();
    t.vorspulen(BLASE_AUTO_MS * 2);
    expect(t.blase.istOffen()).toBe(true);
  });

  it('Kundenwechsel, leere Liste und fehlende Seitenfläche schließen', () => {
    const t = aufbau();
    t.blase.aktualisieren('k1', [dl('a')]);
    t.blase.umschalten();
    t.blase.aktualisieren('k2', [dl('b')]);
    expect(t.blase.istOffen()).toBe(false);
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(true);
    t.blase.aktualisieren('k2', []);
    expect(t.blase.istOffen()).toBe(false);
    t.blase.aktualisieren('k2', [dl('b')]);
    t.vorspulen(1000);
    t.blase.umschalten();
    t.blase.bereichSetzen({ x: 0, y: 0, width: 0, height: 0 });
    expect(t.blase.istOffen()).toBe(false);
    expect(t.a.sichtbar).toBe(false);
  });

  it('öffnet nicht ohne Downloads und folgt Höhe und Fläche', () => {
    const t = aufbau();
    t.blase.automatisch();
    t.blase.umschalten();
    expect(t.blase.istOffen()).toBe(false);
    t.blase.aktualisieren('k1', [dl('a')]);
    t.blase.umschalten();
    t.blase.hoeheSetzen(222);
    expect(t.a.lagen.at(-1)).toEqual(blasenLage(BEREICH, 222));
    t.blase.bereichSetzen({ ...BEREICH, width: 800 });
    expect(t.a.lagen.at(-1)?.x).toBe(800 - BLASE_BREITE - 8);
    t.blase.zerstoeren();
    expect(t.a.zerstoert).toBe(true);
    expect(t.blase.istOffen()).toBe(false);
  });
});
