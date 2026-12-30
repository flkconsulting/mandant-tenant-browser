import { describe, expect, it } from 'vitest';
import { speicherText } from '../../src/main/speicherbericht';

const t = (kunde: string, pid: number, titel = 'Seite') => ({ kunde, kuerzel: 'A1', titel, pid });
const kb = new Map([[1, 100 * 1024], [2, 300 * 1024], [3, 50 * 1024]]);

describe('speicherText', () => {
  it('größte Kunden und Tabs zuerst', () => {
    expect(speicherText([t('Eins', 1), t('Zwei', 3, 'Klein'), t('Zwei', 2, 'Groß')], kb)).toBe(
      'Zwei: 350 MB\n    A1 · Groß: 300 MB\n    A1 · Klein: 50 MB\n\nEins: 100 MB\n    A1 · Seite: 100 MB',
    );
  });
  it('ein gemeinsamer Prozess zählt einmal', () => {
    expect(speicherText([t('Eins', 1, 'a'), t('Eins', 1, 'b')], kb)).toBe('Eins: 100 MB\n    A1 · a: 100 MB (gemeinsam)\n    A1 · b: 100 MB (gemeinsam)');
  });
  it('ohne geladene Tabs und bei unbekanntem Prozess', () => {
    expect(speicherText([], kb)).toBe('Kein Tab ist geladen.');
    expect(speicherText([t('Eins', 99)], kb)).toBe('Kein Tab ist geladen.');
  });
  it('kürzt lange Titel', () => {
    expect(speicherText([t('Eins', 1, 'x'.repeat(200))], kb)).toContain(`${'x'.repeat(44)}…`);
  });
});
