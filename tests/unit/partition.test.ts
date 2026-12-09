import { describe, expect, it } from 'vitest';
import { partitionFuer, wegwerfPartition } from '../../src/main/partition';
import { anwenderAnlegen, kundeAnlegen, leererZustand, umbenennen } from '../../src/main/model';

describe('partition', () => {
  it('zwei Anwender mit gleichem Namen haben verschiedene Partitionen', () => {
    let { z, kunde } = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
    const a = anwenderAnlegen(z, kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
    const b = anwenderAnlegen(a.z, kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
    expect(partitionFuer(kunde.id, a.anwender.id)).not.toBe(partitionFuer(kunde.id, b.anwender.id));
  });

  it('Partitionsname enthält nur [a-z0-9:-], auch bei exotischem Anwendernamen', () => {
    const { z, kunde } = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
    const { anwender } = anwenderAnlegen(z, kunde.id, { name: 'a/b 😀', kuerzel: 'AB', startAdressen: [] });
    expect(partitionFuer(kunde.id, anwender.id)).toMatch(/^persist:k-[a-z0-9-]+-a-[a-z0-9-]+$/);
  });

  it('Umbenennen ändert die Partition nicht', () => {
    const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
    const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
    const vorher = partitionFuer(k.kunde.id, a.anwender.id);
    const z2 = umbenennen(a.z, { art: 'anwender', id: a.anwender.id, name: 'Neu' });
    expect(z2.kunden[0].anwender[0].name).toBe('Neu');
    expect(partitionFuer(z2.kunden[0].id, z2.kunden[0].anwender[0].id)).toBe(vorher);
  });

  it('wirft bei IDs außerhalb [0-9a-f-]', () => {
    expect(() => partitionFuer('x', '../a')).toThrow();
    expect(() => partitionFuer('abc-1', 'A')).toThrow();
    expect(() => partitionFuer('', 'a')).toThrow();
  });

  it('akzeptiert UUIDs und lehnt mehrdeutige Paare ab', () => {
    const k = '11111111-2222-3333-4444-555555555555';
    const a = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    expect(partitionFuer(k, a)).toBe(`persist:k-${k}-a-${a}`);
    expect(() => partitionFuer('1-a-2', '3')).toThrow();
    expect(() => partitionFuer('1', '2-a-3')).toThrow();
    expect(() => partitionFuer(k, a.toUpperCase())).toThrow();
  });

  it('Wegwerf-Partition ohne persist: und jedes Mal anders', () => {
    const a = wegwerfPartition();
    expect(a.startsWith('persist:')).toBe(false);
    expect(a.startsWith('wegwerf-')).toBe(true);
    expect(wegwerfPartition()).not.toBe(a);
  });
});
