import { describe, expect, it, vi } from 'vitest';
import { seitenMenueVorlage, type SeitenKlick } from '../../src/main/seitenmenue';

const nichts: SeitenKlick = {
  linkURL: '', mediaType: 'none', hasImageContents: false, srcURL: '', isEditable: false, selectionText: '',
  editFlags: { canCut: false, canCopy: false, canPaste: false, canSelectAll: true },
};
const helfer = () => ({
  linkOeffnen: vi.fn(), textKopieren: vi.fn(), bildKopieren: vi.fn(), bildSichern: vi.fn(), ausschneiden: vi.fn(), kopieren: vi.fn(),
  einfuegen: vi.fn(), allesAuswaehlen: vi.fn(), zurueck: vi.fn(), vor: vi.fn(), neuLaden: vi.fn(), alsPdf: vi.fn(),
});
const nav = { zurueck: true, vor: false };
const namen = (p: Partial<SeitenKlick>) => seitenMenueVorlage({ ...nichts, ...p }, nav, helfer()).map((x) => x.label ?? '-');

describe('seitenMenueVorlage', () => {
  it('freie Fläche: Navigation', () => {
    const v = seitenMenueVorlage(nichts, nav, helfer());
    expect(v.map((x) => [x.label, x.enabled])).toEqual([['Zurück', true], ['Vor', false], ['Neu laden', undefined], ['Als PDF sichern', undefined]]);
  });
  it('Link und Auswahl getrennt; fremde Schemata sind kein Link', () => {
    expect(namen({ linkURL: 'https://a.test/x', selectionText: 'x' })).toEqual(['Link in neuem Tab öffnen', 'Link-Adresse kopieren', '-', 'Kopieren']);
    for (const linkURL of ['javascript:alert(1)', 'file:///etc/passwd', 'mailto:a@b.test']) expect(namen({ linkURL })).toEqual(['Zurück', 'Vor', 'Neu laden', 'Als PDF sichern']);
  });
  it('Bild: Sichern nur bei http(s)', () => {
    expect(namen({ mediaType: 'image', hasImageContents: true, srcURL: 'https://a.test/b.png' })).toEqual(['Bild kopieren', 'Bild sichern']);
    expect(namen({ mediaType: 'image', hasImageContents: true, srcURL: 'data:image/png;base64,AA' })).toEqual(['Bild kopieren']);
  });
  it('Feld: Kopieren folgt der Erlaubnis der Seite (Passwortfeld)', () => {
    const v = seitenMenueVorlage({ ...nichts, isEditable: true, editFlags: { canCut: false, canCopy: false, canPaste: true, canSelectAll: true } }, nav, helfer());
    expect(v.map((x) => [x.label, x.enabled])).toEqual([['Ausschneiden', false], ['Kopieren', false], ['Einfügen', true], ['Alles auswählen', true]]);
  });
  it('gibt die Adresse des Links weiter', () => {
    const h = helfer();
    const v = seitenMenueVorlage({ ...nichts, linkURL: 'https://a.test/x' }, nav, h);
    for (const x of v) (x.click as () => void)();
    expect(h.linkOeffnen).toHaveBeenCalledWith('https://a.test/x');
    expect(h.textKopieren).toHaveBeenCalledWith('https://a.test/x');
  });
});
