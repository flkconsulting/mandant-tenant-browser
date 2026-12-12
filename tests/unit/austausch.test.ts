import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { anwenderAnlegen, favoritSetzen, ordnerAnlegen, kundeAnlegen, leererZustand } from '../../src/main/model';
import { exportieren, importieren } from '../../src/main/austausch';
import { anmeldedatenSetzen } from '../../src/main/anmeldedaten';
import { downloadZiel, downloadZielReservieren, ordnerNameBereinigen } from '../../src/main/downloads';
import type { Kunde } from '../../src/shared/model';

function beispiel() {
  let z = leererZustand();
  const a = kundeAnlegen(z, { name: 'Alpha GmbH', kuerzel: 'AG', farbe: '#336699', downloadOrdner: '/geheim/ordner' });
  z = a.z;
  z = anwenderAnlegen(z, a.kunde.id, { name: 'Anna', kuerzel: 'AN', startAdressen: ['https://admin.microsoft.com/'] }).z;
  z = anwenderAnlegen(z, a.kunde.id, { name: 'Bob', kuerzel: 'BO', startAdressen: [] }).z;
  const b = kundeAnlegen(z, { name: 'Beta AG', kuerzel: 'BA', farbe: '#aa0000', downloadOrdner: '' });
  return b.z;
}

describe('exportieren', () => {
  it('enthält keine id, tabs, url, cookies', () => {
    const z = { ...beispiel(), tabs: [{ id: 't', anwenderId: 'x', url: 'https://x.test/?q=1', titel: 'T', zuletztAngesehen: 1, geschlafen: false }] };
    const json = exportieren(z);
    const o = JSON.parse(json);
    expect(o.format).toBe('mandant-tenant-browser-liste');
    expect(o.version).toBe(1);
    expect(json).not.toMatch(/"(id|kundeId|tabs|url|cookies|downloadOrdner|ruhend)"/);
    expect(json).not.toContain('/geheim');
  });
});

describe('importieren', () => {
  it('Export -> Import in leeren Zustand: gleiche Daten, neue IDs', () => {
    const z = beispiel();
    const r = importieren(leererZustand(), exportieren(z));
    expect(r.neu).toBe(2);
    expect(r.uebersprungen).toBe(0);
    const rein = (k: Kunde[]) => k.map((x) => ({ n: x.name, k: x.kuerzel, f: x.farbe, a: x.anwender.map((y) => [y.name, y.kuerzel, y.startAdressen]) }));
    expect(rein(r.z.kunden)).toEqual(rein(z.kunden));
    const alt = new Set(z.kunden.flatMap((k) => [k.id, ...k.anwender.map((a) => a.id)]));
    for (const k of r.z.kunden) {
      expect(alt.has(k.id)).toBe(false);
      for (const a of k.anwender) {
        expect(alt.has(a.id)).toBe(false);
        expect(a.kundeId).toBe(k.id);
      }
    }
  });

  it('zweites Importieren überspringt gleichnamige Kunden', () => {
    const json = exportieren(beispiel());
    const r1 = importieren(leererZustand(), json);
    const r2 = importieren(r1.z, json);
    expect(r2.neu).toBe(0);
    expect(r2.uebersprungen).toBe(2);
    expect(r2.z.kunden).toHaveLength(2);
  });

  it('überspringt Kunden, deren Name sich nur in der Unicode-Normalform unterscheidet', () => {
    const z = kundeAnlegen(leererZustand(), { name: 'Müller AG', kuerzel: 'MA', farbe: '#336699', downloadOrdner: '' }).z;
    const json = JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 1, kunden: [{ name: 'Müller AG', kuerzel: 'MB', anwender: [] }] });
    const r = importieren(z, json);
    expect(r.neu).toBe(0);
    expect(r.uebersprungen).toBe(1);
  });

  it('falsches Format wirft die Meldung', () => {
    for (const s of ['{}', 'kein json', '[]', 'null', JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 2, kunden: [] }), JSON.stringify({ format: 'x', version: 1, kunden: [] }), JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 1 })]) {
      expect(() => importieren(leererZustand(), s)).toThrow('Keine Kundenliste des Mandant-Tenant-Browsers');
    }
  });

  it('prüft Eingaben streng', () => {
    const lang = 'x'.repeat(500);
    const json = JSON.stringify({
      format: 'mandant-tenant-browser-liste',
      version: 1,
      kunden: [
        { name: 'Gut', kuerzel: 'GU', farbe: 'rot; background:url(x)', anwender: [{ name: 'A', kuerzel: 'A', startAdressen: ['javascript:alert(1)', 'file:///etc/passwd', 'https://ok.test/x', 'http://127.0.0.1:1/', 'https://u:p@evil.test/', 'https://nutzer@evil.test/', 'HTTPS://Ok.Test', 42] }, { name: '', kuerzel: 'B', startAdressen: [] }] },
        { name: '', kuerzel: 'X', farbe: '#112233', anwender: [] },
        { name: lang, kuerzel: 'X', farbe: '#112233', anwender: [] },
        { name: 'Kuerzel leer', kuerzel: '', farbe: '#112233', anwender: [] },
        'unsinn',
        null,
      ],
    });
    const r = importieren(leererZustand(), json);
    expect(r.neu).toBe(1);
    expect(r.uebersprungen).toBe(5);
    const k = r.z.kunden[0];
    expect(k.farbe).toMatch(/^#[0-9a-f]{6}$/i);
    expect(k.farbe).not.toContain('rot');
    expect(k.anwender).toHaveLength(1);
    expect(k.anwender[0].startAdressen).toEqual(['https://ok.test/x', 'http://127.0.0.1:1/', 'https://ok.test/']);
    expect(k.downloadOrdner).toBe('');
  });
});

describe('downloadZiel', () => {
  const kunde = (name: string, ordner = ''): Kunde => ({ id: 'i', name, kuerzel: 'K', farbe: '#000000', ruhend: false, downloadOrdner: ordner, anwender: [] });
  const wurzel = path.join('/dl');

  it('bereinigt den Kundennamen', () => {
    const p = downloadZiel(kunde('A/B: C'), 'x.pdf', () => false, wurzel);
    const ordner = path.basename(path.dirname(p));
    expect(ordner).not.toMatch(/[/:]/);
    expect(path.dirname(path.dirname(p))).toBe(path.join(wurzel, 'Mandant-Tenant-Browser'));
  });

  it('nummeriert bei Namensgleichheit', () => {
    const erstes = downloadZiel(kunde('K'), 'x.pdf', () => false, wurzel);
    expect(downloadZiel(kunde('K'), 'x.pdf', (p) => p === erstes, wurzel)).toBe(path.join(path.dirname(erstes), 'x (2).pdf'));
    const zwei = path.join(path.dirname(erstes), 'x (2).pdf');
    expect(downloadZiel(kunde('K'), 'x.pdf', (p) => p === erstes || p === zwei, wurzel)).toBe(path.join(path.dirname(erstes), 'x (3).pdf'));
  });

  it('nutzt den eigenen Ordner des Kunden', () => {
    expect(downloadZiel(kunde('K', '/mein/ordner'), 'a.txt', () => false, wurzel)).toBe(path.join('/mein/ordner', 'a.txt'));
  });

  it('ohne Kunde: Wurzel von Mandant-Tenant-Browser', () => {
    expect(downloadZiel(null, 'a.txt', () => false, wurzel)).toBe(path.join(wurzel, 'Mandant-Tenant-Browser', 'a.txt'));
  });

  it('Dateiname aus dem Netz kann den Ordner nicht verlassen', () => {
    const p = downloadZiel(kunde('K'), '../../evil.txt', () => false, wurzel);
    expect(path.dirname(p)).toBe(path.join(wurzel, 'Mandant-Tenant-Browser', 'K'));
  });
});

describe('downloadZiel Grenzfälle', () => {
  const kunde: Kunde = { id: 'i', name: 'K', kuerzel: 'K', farbe: '#000000', ruhend: false, downloadOrdner: '', anwender: [] };

  it('parallele Downloads gleichen Namens bekommen verschiedene Ziele', () => {
    const res = new Set<string>();
    const a = downloadZielReservieren(kunde, 'x.pdf', () => false, res, '/dl');
    const b = downloadZielReservieren(kunde, 'x.pdf', () => false, res, '/dl');
    expect(b.ziel).not.toBe(a.ziel);
    expect(path.basename(b.ziel)).toBe('x (2).pdf');
    a.freigeben();
    expect(downloadZielReservieren(kunde, 'x.pdf', () => false, res, '/dl').ziel).toBe(a.ziel);
  });

  it('liefert nach der Obergrenze nie einen vorhandenen Pfad', () => {
    const belegt = new Set<string>();
    const vorh = (p: string) => !/\([0-9a-f]{8}\)/.test(p);
    const z = downloadZiel(kunde, 'x.pdf', (p) => { belegt.add(p); return vorh(p); }, '/dl');
    expect(vorh(z)).toBe(false);
    expect(z.endsWith('.pdf')).toBe(true);
  });

  it('kürzt nur den Stamm langer Dateinamen, die Endung bleibt', () => {
    const z = downloadZiel(kunde, `${'a'.repeat(400)}.pdf`, () => false, '/dl');
    expect(path.basename(z).endsWith('.pdf')).toBe(true);
    expect(path.basename(z).length).toBeLessThanOrEqual(200);
  });
});

describe('ordnerNameBereinigen', () => {
  it('ist unter Windows sicher', () => {
    expect(ordnerNameBereinigen('a<b>c:d"e/f\\g|h?i*j')).not.toMatch(/[<>:"/\\|?*]/);
    expect(ordnerNameBereinigen('Name. ')).toBe('Name');
    for (const n of ['CON', 'con', 'NUL', 'COM1', 'lpt9', 'CON.txt']) expect(ordnerNameBereinigen(n)).not.toMatch(/^(con|nul|com1|lpt9)(\.|$)/i);
    for (const n of ['', '..', '.', '   ', '...']) {
      const r = ordnerNameBereinigen(n);
      expect(r.length).toBeGreaterThan(0);
      expect(['.', '..']).not.toContain(r);
    }
  });
});

describe('Favoriten im Austausch (D-6)', () => {
  function mitFavoriten() {
    const k = kundeAnlegen(leererZustand(), { name: 'Alpha GmbH', kuerzel: 'AG', farbe: '#336699', downloadOrdner: '' });
    const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Anna', kuerzel: 'AN', startAdressen: [] });
    const z = favoritSetzen(favoritSetzen(a.z, a.anwender.id, { titel: 'Eins', url: 'https://beispiel.test/1', ordner: null }).z, a.anwender.id, { titel: 'Zwei', url: 'https://beispiel.test/2', ordner: null }).z;
    return z;
  }
  const liste = (favoriten: unknown) =>
    JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 1, kunden: [{ name: 'K', kuerzel: 'K', farbe: '#336699', anwender: [{ name: 'A', kuerzel: 'A', startAdressen: [], favoriten }] }] });

  it('Export enthält die Favoriten; Export -> Import ergibt dieselben', () => {
    const z = mitFavoriten();
    const o = JSON.parse(exportieren(z));
    expect(o.kunden[0].anwender[0].favoriten).toEqual([
      { titel: 'Eins', url: 'https://beispiel.test/1' },
      { titel: 'Zwei', url: 'https://beispiel.test/2' },
    ]);
    const r = importieren(leererZustand(), exportieren(z));
    expect(r.z.kunden[0].anwender[0].favoriten).toEqual(z.kunden[0].anwender[0].favoriten);
  });

  it('Import filtert ungültige, doppelte und überzählige Einträge', () => {
    const viele = Array.from({ length: 60 }, (_, i) => ({ titel: 't', url: `https://beispiel.test/${i}` }));
    const r = importieren(
      leererZustand(),
      liste([
        { titel: 'a', url: 'javascript:alert(1)' },
        { titel: 'b', url: 'file:///x' },
        { titel: 'c', url: 'https://u:p@beispiel.test/' },
        { titel: 'd', url: 'https://beispiel.test/dup' },
        { titel: 'd2', url: 'https://beispiel.test/dup' },
        { titel: 'f1', url: 'https://beispiel.test/#/a' },
        { titel: 'f2', url: 'https://beispiel.test/#/b' },
        { titel: 'x'.repeat(300), url: 'https://beispiel.test/lang' },
        ...viele,
      ]),
    );
    const f = r.z.kunden[0].anwender[0].favoriten;
    expect(f.length).toBeLessThanOrEqual(50);
    expect(f.map((x) => x.url).filter((u) => u.endsWith('/dup'))).toHaveLength(1);
    expect(f.every((x) => /^https:\/\/beispiel\.test\//.test(x.url) && !x.url.includes('@'))).toBe(true);
    expect(f.find((x) => x.url.endsWith('/lang'))!.titel).toHaveLength(200);
    expect(f.filter((x) => x.url.includes('#/'))).toHaveLength(2);
    expect(new Set(f.map((x) => x.url)).size).toBe(f.length);
  });

  it('Import verwirft Favoriten mit Token-Parameter (D-8)', () => {
    const r = importieren(
      leererZustand(),
      liste([
        { titel: 'a', url: 'https://beispiel.test/p?id_token=fake' },
        { titel: 'b', url: 'https://beispiel.test/p#access_token=fake&x=1' },
        { titel: 'g', url: 'https://beispiel.test/ok' },
      ]),
    );
    expect(r.z.kunden[0].anwender[0].favoriten.map((x) => x.url)).toEqual(['https://beispiel.test/ok']);
  });

  it('Import ohne favoriten funktioniert wie bisher', () => {
    expect(importieren(leererZustand(), liste(undefined)).z.kunden[0].anwender[0].favoriten).toEqual([]);
  });
});

describe('Favoriten-Ordner im Austausch', () => {
  const u = (n: number) => `https://beispiel.test/${n}`;
  function mitOrdnern() {
    const k = kundeAnlegen(leererZustand(), { name: 'Alpha GmbH', kuerzel: 'AG', farbe: '#336699', downloadOrdner: '' });
    const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Anna', kuerzel: 'AN', startAdressen: [] });
    let z = favoritSetzen(a.z, a.anwender.id, { titel: 'Eins', url: u(1), ordner: 'Test' }).z;
    z = favoritSetzen(z, a.anwender.id, { titel: 'Zwei', url: u(2), ordner: null }).z;
    return ordnerAnlegen(z, a.anwender.id, 'Leer').z;
  }

  it('Export enthält favoritenOrdner und ordner nur bei Favoriten im Ordner; Rundreise gleich', () => {
    const z = mitOrdnern();
    const o = JSON.parse(exportieren(z));
    expect(o.version).toBe(1);
    expect(o.kunden[0].anwender[0].favoritenOrdner).toEqual(['Test', 'Leer']);
    expect(o.kunden[0].anwender[0].favoriten).toEqual([
      { titel: 'Eins', url: u(1), ordner: 'Test' },
      { titel: 'Zwei', url: u(2) },
    ]);
    const r = importieren(leererZustand(), exportieren(z));
    expect(r.z.kunden[0].anwender[0].favoritenOrdner).toEqual(['Test', 'Leer']);
    expect(r.z.kunden[0].anwender[0].favoriten).toEqual(z.kunden[0].anwender[0].favoriten);
  });

  it('Import mit 25 Ordnern behält 20; Favoriten verworfener Ordner liegen in der Leiste', () => {
    const ordner = Array.from({ length: 25 }, (_, i) => `O${i}`);
    const json = JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 1, kunden: [{ name: 'K', kuerzel: 'K', farbe: '#336699', anwender: [{ name: 'A', kuerzel: 'A', startAdressen: [], favoritenOrdner: ordner, favoriten: [{ titel: 'x', url: u(1), ordner: 'O24' }, { titel: 'y', url: u(2), ordner: 'O3' }] }] }] });
    const a = importieren(leererZustand(), json).z.kunden[0].anwender[0];
    expect(a.favoritenOrdner).toHaveLength(20);
    expect(a.favoriten).toEqual([{ titel: 'x', url: u(1) }, { titel: 'y', url: u(2), ordner: 'O3' }]);
  });
});

describe('Anmeldedaten im Austausch', () => {
  it('Export enthält keine Anmeldedaten, Import übernimmt sie nicht', () => {
    const z = beispiel();
    const anna = z.kunden[0].anwender[0];
    const mit = anmeldedatenSetzen(z, anna.id, {
      anmeldename: 'frank.beispiel',
      passwort: 'Testwert-1',
      seiten: [{ host: 'portal.example.test', passwort: 'Testwert-2' }],
    }).z;
    const json = exportieren(mit);
    for (const w of ['frank.beispiel', 'Testwert-1', 'Testwert-2', 'anmeldedaten']) expect(json).not.toContain(w);
    expect(JSON.parse(json).version).toBe(1);

    const o = JSON.parse(json);
    o.kunden[0].anwender[0].anmeldedaten = { anmeldename: 'x', passwort: 'y', seiten: [] };
    const r = importieren(leererZustand(), JSON.stringify(o));
    for (const k of r.z.kunden) for (const a of k.anwender) expect(a.anmeldedaten).toBeUndefined();
    expect(JSON.stringify(r.z)).not.toContain('anmeldedaten');
  });
});

describe('importieren mit manipulierter Datei (Sicherheit)', () => {
  const ID_FREMD = '00000000-0000-4000-8000-000000000011';

  it('übernimmt keine IDs, Partitionen, Download-Ordner, Tabs oder Zustandsfelder aus der Datei', () => {
    const vorher = beispiel();
    const datei = {
      format: 'mandant-tenant-browser-liste',
      version: 1,
      aktiverKundeId: ID_FREMD,
      kunden: [
        {
          id: ID_FREMD, name: 'Gamma', kuerzel: 'GA', farbe: '#123456', downloadOrdner: '/etc', ruhend: true,
          anwender: [{ id: ID_FREMD, partition: `persist:k-${ID_FREMD}-a-${ID_FREMD}`, name: 'Eve', kuerzel: 'EV', startAdressen: [], tabs: [{ url: 'https://x.test/' }] }],
        },
      ],
    };
    const r = importieren(vorher, JSON.stringify(datei));
    const gamma = r.z.kunden.find((k) => k.name === 'Gamma')!;
    expect(gamma.id).not.toBe(ID_FREMD);
    expect(gamma.downloadOrdner).toBe('');
    expect(gamma.anwender[0].id).not.toBe(ID_FREMD);
    expect(JSON.stringify(r.z)).not.toContain(ID_FREMD);
    expect(r.z.aktiverKundeId).toBe(vorher.aktiverKundeId);
    // Bestehende Kunden bleiben unverändert.
    expect(r.z.kunden.slice(0, vorher.kunden.length)).toEqual(vorher.kunden);
  });

  it('__proto__ in der Datei verändert keine Objekt-Prototypen', () => {
    const json = '{"format":"mandant-tenant-browser-liste","version":1,"kunden":[{"name":"P","kuerzel":"P","__proto__":{"boese":1},"anwender":[{"name":"A","kuerzel":"A","__proto__":{"boese":1}}]}]}';
    const r = importieren(leererZustand(), json);
    expect(r.neu).toBe(1);
    expect(({} as Record<string, unknown>).boese).toBeUndefined();
    expect((r.z.kunden[0] as unknown as Record<string, unknown>).boese).toBeUndefined();
  });

  it('tief verschachtelte Datei scheitert sauber mit der Formatmeldung oder wird ignoriert', () => {
    const tief = '['.repeat(200_000) + ']'.repeat(200_000);
    const json = `{"format":"mandant-tenant-browser-liste","version":1,"kunden":[{"name":"T","kuerzel":"T","anwender":${tief}}]}`;
    let ergebnis: unknown;
    try {
      ergebnis = importieren(leererZustand(), json);
    } catch (e) {
      ergebnis = (e as Error).message;
    }
    expect(['Keine Kundenliste des Mandant-Tenant-Browsers', 1]).toContain(
      typeof ergebnis === 'string' ? ergebnis : (ergebnis as { neu: number }).neu,
    );
  });
});
