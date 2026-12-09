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
