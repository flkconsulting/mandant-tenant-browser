import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { ausfuehrbar, Downloadliste, MAX_DOWNLOADS } from '../../src/main/downloadliste';
import { groesse, statusText } from '../../src/shared/download';

const pfad = (n: string) => path.join('/dl', 'Kunde', n);

describe('Downloadliste', () => {
  it('führt einen Download von laufend bis fertig, mit Datei und Ordner', () => {
    const l = new Downloadliste();
    l.hinzufuegen('d1', 'k1', pfad('bericht.pdf'));
    l.fortschritt('d1', 50, 200);
    expect(l.ansicht()[0]).toMatchObject({ datei: 'bericht.pdf', ordner: path.join('/dl', 'Kunde'), status: 'laeuft', empfangen: 50, gesamt: 200, oeffnenErlaubt: true });
    l.beenden('d1', 'fertig');
    l.fortschritt('d1', 999, 999);
    expect(l.ansicht()[0]).toMatchObject({ status: 'fertig', empfangen: 50 });
    expect(l.pfad('d1')).toBe(pfad('bericht.pdf'));
  });

  it('räumt nur Erledigte des Kunden und ohne Kunden ab, laufende bleiben', () => {
    const l = new Downloadliste();
    l.hinzufuegen('a', 'k1', pfad('a'));
    l.hinzufuegen('b', 'k1', pfad('b'));
    l.hinzufuegen('c', 'k2', pfad('c'));
    l.hinzufuegen('d', null, pfad('d'), 'fehler');
    l.beenden('a', 'fertig');
    l.beenden('c', 'fertig');
    l.erledigteEntfernen('k1');
    expect(l.ansicht().map((d) => d.id)).toEqual(['b', 'c']);
    expect(l.laufendeVon('k1')).toEqual(['b']);
    l.kundeEntfernen('k1');
    expect(l.ansicht().map((d) => d.id)).toEqual(['c']);
  });

  it('fuerKunde: Downloads des Kunden und ohne Kunden, neueste zuerst', () => {
    const l = new Downloadliste();
    l.hinzufuegen('a', 'k1', pfad('a'));
    l.hinzufuegen('b', 'k2', pfad('b'));
    l.hinzufuegen('c', null, pfad('c'), 'fehler');
    l.hinzufuegen('d', 'k1', pfad('d'));
    expect(l.fuerKunde('k1').map((d) => d.id)).toEqual(['d', 'c', 'a']);
    expect(l.fuerKunde(null)).toEqual([]);
  });

  it('hält höchstens MAX_DOWNLOADS, ältere erledigte fallen weg', () => {
    const l = new Downloadliste();
    for (let i = 0; i < MAX_DOWNLOADS + 5; i++) {
      l.hinzufuegen(`d${i}`, 'k', pfad(`f${i}`));
      if (i > 0) l.beenden(`d${i}`, 'fertig');
    }
    const ids = l.ansicht().map((d) => d.id);
    expect(ids).toHaveLength(MAX_DOWNLOADS);
    expect(ids[0]).toBe('d0');
    expect(ids).toContain(`d${MAX_DOWNLOADS + 4}`);
  });

  it('Programme und Skripte dürfen nicht geöffnet werden', () => {
    expect(ausfuehrbar('setup.EXE')).toBe(true);
    expect(ausfuehrbar('x.sh')).toBe(true);
    expect(ausfuehrbar('bericht.pdf')).toBe(false);
    const l = new Downloadliste();
    l.hinzufuegen('d', 'k', pfad('tool.msi'));
    expect(l.ansicht()[0].oeffnenErlaubt).toBe(false);
  });
});

describe('statusText', () => {
  it('zeigt Prozent, Größe ohne bekannte Gesamtgröße und Endzustände', () => {
    expect(statusText({ status: 'laeuft', empfangen: 50, gesamt: 200 })).toBe('lädt … 25 %');
    expect(statusText({ status: 'laeuft', empfangen: 3 * 1024 * 1024, gesamt: 0 })).toBe('lädt … 3,0 MB');
    expect(statusText({ status: 'fertig', empfangen: 1, gesamt: 1 })).toBe('fertig');
    expect(statusText({ status: 'abgebrochen', empfangen: 0, gesamt: 0 })).toBe('abgebrochen');
    expect(statusText({ status: 'fehler', empfangen: 0, gesamt: 0 })).toBe('fehlgeschlagen');
    expect(groesse(512)).toBe('512 B');
    expect(groesse(2048)).toBe('2 KB');
  });
});
