import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { anwenderAnlegen, kundeAnlegen, leererZustand } from '../../src/main/model';
import { exportieren, importieren } from '../../src/main/austausch';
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
