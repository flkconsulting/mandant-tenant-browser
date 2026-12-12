import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { downloadZiel, kundenOrdnerName } from '../../src/main/downloads';
import type { Kunde } from '../../src/shared/model';

const kunde = (id: string, name: string, downloadOrdner = ''): Kunde =>
  ({ id, name, kuerzel: 'XX', farbe: '#336699', downloadOrdner, ruhend: false, anwender: [] }) as unknown as Kunde;

const A = kunde('aaaaaaaa-0000-4000-8000-000000000001', 'A/B');
const B = kunde('bbbbbbbb-0000-4000-8000-000000000002', 'A:B');
const C = kunde('cccccccc-0000-4000-8000-000000000003', 'Anderer');

describe('kundenOrdnerName', () => {
  it('nimmt den bereinigten Namen, wenn er eindeutig ist', () => {
    expect(kundenOrdnerName(C, [A, B, C])).toBe('Anderer');
  });
  it('hängt bei gleichem bereinigtem Namen die ersten 8 Zeichen der ID an, für jeden Beteiligten', () => {
    expect(kundenOrdnerName(A, [A, B, C])).toBe('A_B-aaaaaaaa');
    expect(kundenOrdnerName(B, [A, B, C])).toBe('A_B-bbbbbbbb');
  });
  it('erkennt gleiche Namen', () => {
    const x = kunde('11111111-0000-4000-8000-000000000001', 'Muster');
    const y = kunde('22222222-0000-4000-8000-000000000002', 'Muster');
    expect(kundenOrdnerName(x, [x, y])).toBe('Muster-11111111');
    expect(kundenOrdnerName(y, [x, y])).toBe('Muster-22222222');
  });
  it('unterscheidet nicht nach Groß- und Kleinschreibung (Mac/Windows)', () => {
    const x = kunde('11111111-0000-4000-8000-000000000001', 'Muster');
    const y = kunde('22222222-0000-4000-8000-000000000002', 'MUSTER');
    expect(kundenOrdnerName(x, [x, y])).toBe('Muster-11111111');
    expect(kundenOrdnerName(y, [x, y])).toBe('MUSTER-22222222');
  });
  it('bleibt ohne Konflikt unverändert, auch wenn nur ein Kunde existiert', () => {
    expect(kundenOrdnerName(A, [A])).toBe('A_B');
  });
});

describe('downloadZiel mit Kundenliste', () => {
  it('trennt kollidierende Kunden in verschiedene Ordner', () => {
    const z1 = downloadZiel(A, 'x.txt', () => false, '/d', [A, B]);
    const z2 = downloadZiel(B, 'x.txt', () => false, '/d', [A, B]);
    expect(z1).toBe(path.join('/d', 'Mandant-Tenant-Browser', 'A_B-aaaaaaaa', 'x.txt'));
    expect(z2).not.toBe(z1);
  });
  it('lässt einen eigenen Download-Ordner unangetastet', () => {
    const e = kunde(A.id, 'A/B', '/eigen');
    expect(downloadZiel(e, 'x.txt', () => false, '/d', [e, B])).toBe(path.join('/eigen', 'x.txt'));
  });
});

describe('downloadZiel mit Steuer- und Richtungszeichen im Dateinamen', () => {
  const wurzel = path.join(path.sep, 'dl');
  const nie = () => false;
  const ordner = path.join(wurzel, 'Mandant-Tenant-Browser', 'Anderer');

  it('entfernt Zeichen, die die Schreibrichtung umkehren (Endung vortäuschen)', () => {
    const ziel = downloadZiel(C, 'rechnung‮fdp.exe', nie, wurzel, [C]);
    expect(path.dirname(ziel)).toBe(ordner);
    expect(path.basename(ziel)).toBe('rechnung_fdp.exe');
    expect(ziel).not.toMatch(/[‎‏‪-‮⁦-⁩]/);
  });

  it('entfernt alle Richtungs-Steuerzeichen und C1-Steuerzeichen', () => {
    const roh = 'a‎b‏c‪d‫e‬f⁦g⁧h⁨i⁩j\u007Fk\u0085l\u009Fm.txt';
    expect(path.basename(downloadZiel(C, roh, nie, wurzel, [C]))).toBe('a_b_c_d_e_f_g_h_i_j_k_l_m.txt');
  });

  it('Pfadteile bestimmen nicht den Ablageort', () => {
    for (const roh of ['../../boese.txt', '..\\..\\boese.txt', '/etc/boese.txt', '\u0000../boese.txt']) {
      expect(path.dirname(downloadZiel(C, roh, nie, wurzel, [C]))).toBe(ordner);
    }
  });

  it('kürzt sehr lange Namen auf höchstens 200 Zeichen und behält die Endung', () => {
    const datei = path.basename(downloadZiel(C, `${'x'.repeat(5000)}.pdf`, nie, wurzel, [C]));
    expect(datei.length).toBeLessThanOrEqual(200);
    expect(datei.endsWith('.pdf')).toBe(true);
  });
});

describe('kundenOrdnerName mit Richtungszeichen', () => {
  it('Kundenname mit Richtungszeichen ergibt einen bereinigten Ordner', () => {
    expect(kundenOrdnerName(kunde('dddddddd-0000-4000-8000-000000000004', 'Kunde‮abc'), [])).toBe('Kunde_abc');
  });
});

describe('Unicode in Kunden- und Dateinamen (Deep-Lauf 12.12.)', () => {
  const einsam = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

  it('trennt Kunden, deren Namen sich nur in der Unicode-Normalform unterscheiden (Mac legt beide in denselben Ordner)', () => {
    const x = kunde('11111111-0000-4000-8000-000000000001', 'Müller'); // NFD
    const y = kunde('22222222-0000-4000-8000-000000000002', 'Müller'); // NFC
    const ox = kundenOrdnerName(x, [x, y]);
    const oy = kundenOrdnerName(y, [x, y]);
    expect(ox.normalize('NFC').toLowerCase()).not.toBe(oy.normalize('NFC').toLowerCase());
    expect(ox).toBe('Müller-11111111');
    expect(oy).toBe('Müller-22222222');
  });

  it('kürzt lange Dateinamen nach Bytes, ohne Endung oder Zeichen zu zerteilen', () => {
    for (const zeichen of ['漢', '😀', 'a']) {
      const ziel = downloadZiel(null, `${zeichen.repeat(300)}.pdf`, () => false, '/d');
      const name = path.basename(ziel);
      expect(name.endsWith('.pdf')).toBe(true);
      expect(Buffer.byteLength(name)).toBeLessThanOrEqual(200);
      expect(einsam.test(name)).toBe(false);
    }
  });

  it('kürzt lange Kundennamen für den Ordner nach Bytes, ohne Zeichen zu zerteilen', () => {
    const k = kunde('33333333-0000-4000-8000-000000000003', 'a' + '😀'.repeat(100));
    const name = kundenOrdnerName(k, [k]);
    expect(Buffer.byteLength(name)).toBeLessThanOrEqual(240);
    expect(einsam.test(name)).toBe(false);
  });
});
