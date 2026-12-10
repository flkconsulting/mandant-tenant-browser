import { describe, expect, it } from 'vitest';
import { feldArtVon, type FeldKnoten } from '../../src/shared/feldart';

const eingabe = (type: string, extra: Partial<FeldKnoten> = {}): FeldKnoten => ({ tagName: 'INPUT', type, ...extra });

describe('feldArtVon', () => {
  it('erkennt password, text und email', () => {
    expect(feldArtVon(eingabe('password'))).toBe('password');
    expect(feldArtVon(eingabe('text'))).toBe('text');
    expect(feldArtVon(eingabe('email'))).toBe('email');
  });
  it('ignoriert Groß-/Kleinschreibung des Typs', () => {
    expect(feldArtVon(eingabe('PASSWORD'))).toBe('password');
  });
  it('andere Typen und Elemente sind sonstiges', () => {
    for (const t of ['search', 'number', 'checkbox']) expect(feldArtVon(eingabe(t))).toBe('sonstiges');
    expect(feldArtVon({ tagName: 'TEXTAREA' })).toBe('sonstiges');
    expect(feldArtVon({ tagName: 'DIV', isContentEditable: true })).toBe('sonstiges');
    expect(feldArtVon({ tagName: 'IFRAME' })).toBe('sonstiges');
    expect(feldArtVon({ tagName: 'BODY' })).toBe('keins');
    expect(feldArtVon({ tagName: 'html' })).toBe('keins');
  });
  it('readonly und disabled sind sonstiges', () => {
    expect(feldArtVon(eingabe('password', { readOnly: true }))).toBe('sonstiges');
    expect(feldArtVon(eingabe('text', { disabled: true }))).toBe('sonstiges');
  });
  it('folgt offenen Shadow-Roots', () => {
    const host = (aktiv: FeldKnoten | null): FeldKnoten => ({ tagName: 'DIV', shadowRoot: { activeElement: aktiv } });
    expect(feldArtVon(host(eingabe('password')))).toBe('password');
    expect(feldArtVon(host(host(eingabe('text'))))).toBe('text');
    expect(feldArtVon(host(null))).toBe('sonstiges');
  });
  it('null ist keins', () => {
    expect(feldArtVon(null)).toBe('keins');
  });
});
