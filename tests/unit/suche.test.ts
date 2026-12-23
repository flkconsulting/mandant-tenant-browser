import { describe, expect, it } from 'vitest';
import type { AnwenderAnsicht, KundeAnsicht } from '../../src/shared/api';
import type { Tab } from '../../src/shared/model';
import { anzeigeTeile, markieren, suchen, suchWorte, zuletztBenutzt } from '../../src/shared/suche';

const anwender = (id: string, kundeId: string, name: string, startAdressen: string[] = []): AnwenderAnsicht => ({
  id, kundeId, name, kuerzel: 'XX', startAdressen, favoriten: [], favoritenOrdner: [], anmeldung: { name: false, passwort: false, seiten: 0 },
});
const kunde = (id: string, name: string, namen: string[] = [], ruhend = false): KundeAnsicht => ({
  id, name, kuerzel: 'KK', farbe: '#336699', ruhend, downloadOrdner: '', anwender: namen.map((n, i) => anwender(`${id}-${i}`, id, n)),
});
const tab = (anwenderId: string, zuletztAngesehen: number): Tab => ({ id: `t-${anwenderId}-${zuletztAngesehen}`, anwenderId, url: 'about:blank', titel: '', zuletztAngesehen, geschlafen: false });
const kurz = (kunden: KundeAnsicht[], frage: string) => suchen(kunden, frage).map((t) => (t.anwender ? `${t.kunde.name}/${t.anwender.name}` : t.kunde.name));

describe('suchen', () => {
  const kunden = [
    kunde('k1', 'Bernstein Werke', ['max.muster@bernstein.example', 'lea.test@bernstein.example']),
    kunde('k2', 'Alpenblick Logistik', ['max.muster@alpenblick.example']),
    kunde('k3', 'Neue Alpen GmbH'),
    kunde('k4', 'Alpha Ruht', ['max.muster@alpha.example'], true),
  ];
  it('leere Eingabe liefert nichts', () => {
    expect(suchen(kunden, '')).toEqual([]);
    expect(suchen(kunden, '  @ ')).toEqual([]);
  });
  it('Kunde: Namensanfang vor Namensteil, ruhende zuletzt; Groß-/Kleinschreibung egal', () => {
    expect(kurz(kunden, 'ALP')).toEqual([
      'Alpenblick Logistik', 'Alpenblick Logistik/max.muster@alpenblick.example', 'Neue Alpen GmbH', 'Alpha Ruht', 'Alpha Ruht/max.muster@alpha.example',
    ]);
  });
  it('Anwender über Name, Domain und zusammen mit dem Kundennamen', () => {
    expect(kurz(kunden, 'lea')).toEqual(['Bernstein Werke/lea.test@bernstein.example']);
    expect(kurz(kunden, 'max werke')).toEqual(['Bernstein Werke/max.muster@bernstein.example']);
    expect(kurz(kunden, 'max@alpenblick.example')).toEqual(['Alpenblick Logistik/max.muster@alpenblick.example']);
  });
  it('Kundenname allein listet nicht alle seine Anwender', () => {
    expect(kurz(kunden, 'werke')).toEqual(['Bernstein Werke']);
  });
  it('ohne Treffer leer', () => expect(suchen(kunden, 'zzz')).toEqual([]));
});

describe('anzeigeTeile', () => {
  it('trennt am @, sonst Host der Start-Adresse, sonst leer', () => {
    expect(anzeigeTeile(anwender('a', 'k', 'max.muster@firma.example'))).toEqual({ haupt: 'max.muster', sub: 'firma.example' });
    expect(anzeigeTeile(anwender('a', 'k', 'Max', ['https://admin.firma.example/x']))).toEqual({ haupt: 'Max', sub: 'admin.firma.example' });
    expect(anzeigeTeile(anwender('a', 'k', 'Max', ['kaputt']))).toEqual({ haupt: 'Max', sub: '' });
    expect(anzeigeTeile(anwender('a', 'k', '@max'))).toEqual({ haupt: '@max', sub: '' });
    expect(anzeigeTeile(anwender('a', 'k', 'max@'))).toEqual({ haupt: 'max@', sub: '' });
  });
});

describe('markieren', () => {
  it('zerlegt in Treffer und Rest, überlappende Wörter verschmelzen', () => {
    expect(markieren('Bernstein', suchWorte('ern rns'))).toEqual([
      { text: 'B', treffer: false }, { text: 'erns', treffer: true }, { text: 'tein', treffer: false },
    ]);
    expect(markieren('Abc', [])).toEqual([{ text: 'Abc', treffer: false }]);
  });
});

describe('zuletztBenutzt', () => {
  it('nach jüngstem Tab, ohne aktiven, ruhende und Kunden ohne Tab', () => {
    const kunden = [kunde('k1', 'A', ['a']), kunde('k2', 'B', ['b']), kunde('k3', 'C', ['c']), kunde('k4', 'D', ['d'], true), kunde('k5', 'E', ['e'])];
    const tabs = [tab('k1-0', 10), tab('k2-0', 5), tab('k2-0', 30), tab('k3-0', 99), tab('k4-0', 98)];
    expect(zuletztBenutzt(kunden, tabs, 'k3', 3).map((k) => k.name)).toEqual(['B', 'A']);
    expect(zuletztBenutzt(kunden, tabs, 'k3', 1).map((k) => k.name)).toEqual(['B']);
  });
});
