import { describe, expect, it, vi } from 'vitest';
import type { MenuItemConstructorOptions } from 'electron';
import { menueText, menueVorlage } from '../../src/main/favoritenmenue';
import type { Anwender } from '../../src/shared/model';

const U1 = 'https://a.example.test/';
const U2 = 'https://b.example.test/';
const U3 = 'https://c.example.test/';

function anwender(): Anwender {
  return {
    id: 'an1',
    kundeId: 'k1',
    name: 'A',
    kuerzel: 'A',
    startAdressen: [],
    favoritenOrdner: ['Test', 'Test & Prod'],
    favoriten: [
      { titel: 'Lose', url: U1 },
      { titel: 'A & B', url: U2, ordner: 'Test' },
      { titel: 'Drei', url: U3, ordner: 'Test' },
    ],
  };
}

function fakes() {
  return { befehl: vi.fn(), auffordern: vi.fn(), oeffnen: vi.fn() };
}
const labels = (v: MenuItemConstructorOptions[] | undefined) => (v ?? []).map((x) => (x.type === 'separator' ? '<sep>' : x.label));
const klick = (x: MenuItemConstructorOptions) => (x.click as unknown as () => void)();
const finde = (v: MenuItemConstructorOptions[] | undefined, label: string) => (v ?? []).find((x) => x.label === label)!;
const untermenue = (x: MenuItemConstructorOptions) => x.submenu as MenuItemConstructorOptions[];

describe('menueText', () => {
  it('verdoppelt &', () => {
    expect(menueText('A & B')).toBe('A && B');
    expect(menueText('ohne')).toBe('ohne');
  });
});

describe('menueVorlage', () => {
  it('Favorit in der Leiste', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'favorit', url: U1 }, h);
    expect(labels(v)).toEqual(['Umbenennen …', 'Verschieben nach', '<sep>', 'Entfernen']);
    const sub = untermenue(finde(v, 'Verschieben nach'));
    expect(labels(sub)).toEqual(['Leiste', 'Test', 'Test && Prod']);
    expect(finde(sub, 'Leiste').enabled).toBe(false);
    expect(finde(sub, 'Test').enabled).not.toBe(false);
    klick(finde(sub, 'Test'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'favoritVerschieben', anwenderId: 'an1', url: U1, ordner: 'Test' });
    klick(finde(sub, 'Test && Prod'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'favoritVerschieben', anwenderId: 'an1', url: U1, ordner: 'Test & Prod' });
    klick(finde(v, 'Umbenennen …'));
    expect(h.auffordern).toHaveBeenCalledWith({ art: 'favoritUmbenennen', anwenderId: 'an1', url: U1, titel: 'Lose' });
    klick(finde(v, 'Entfernen'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'favoritEntfernen', anwenderId: 'an1', url: U1 });
  });

  it('Favorit im Ordner: eigener Ordner gesperrt, Leiste wählbar', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'favorit', url: U2 }, h);
    const sub = untermenue(finde(v, 'Verschieben nach'));
    expect(finde(sub, 'Leiste').enabled).not.toBe(false);
    expect(finde(sub, 'Test').enabled).toBe(false);
    klick(finde(sub, 'Leiste'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'favoritVerschieben', anwenderId: 'an1', url: U2, ordner: null });
  });

  it('Ordner', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'ordner', name: 'Test' }, h);
    expect(labels(v)).toEqual(['Umbenennen …', 'Neuer Ordner …', 'Ordner entfernen', '<sep>', 'A && B', 'Drei']);
    klick(finde(v, 'Umbenennen …'));
    expect(h.auffordern).toHaveBeenCalledWith({ art: 'ordnerUmbenennen', anwenderId: 'an1', name: 'Test' });
    klick(finde(v, 'Neuer Ordner …'));
    expect(h.auffordern).toHaveBeenCalledWith({ art: 'ordnerAnlegen', anwenderId: 'an1' });
    klick(finde(v, 'Ordner entfernen'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'ordnerEntfernen', anwenderId: 'an1', name: 'Test' });
    const fav = untermenue(finde(v, 'A && B'));
    expect(labels(fav)).toEqual(['Umbenennen …', 'Verschieben nach', '<sep>', 'Entfernen']);
    const sub = untermenue(finde(fav, 'Verschieben nach'));
    expect(finde(sub, 'Test').enabled).toBe(false);
    klick(finde(fav, 'Umbenennen …'));
    expect(h.auffordern).toHaveBeenCalledWith({ art: 'favoritUmbenennen', anwenderId: 'an1', url: U2, titel: 'A & B' });
    klick(finde(fav, 'Entfernen'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'favoritEntfernen', anwenderId: 'an1', url: U2 });
  });

  it('Ordnername mit & erscheint doppelt, Befehl trägt den echten Namen', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'ordner', name: 'Test & Prod' }, h);
    expect(labels(v)).toEqual(['Umbenennen …', 'Neuer Ordner …', 'Ordner entfernen', '<sep>']);
    klick(finde(v, 'Ordner entfernen'));
    expect(h.befehl).toHaveBeenCalledWith({ art: 'ordnerEntfernen', anwenderId: 'an1', name: 'Test & Prod' });
  });

  it('Ordner öffnen', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'ordnerOeffnen', name: 'Test' }, h);
    expect(labels(v)).toEqual(['A && B', 'Drei']);
    klick(finde(v, 'Drei'));
    expect(h.oeffnen).toHaveBeenCalledWith(U3);
  });

  it('leerer Ordner', () => {
    expect(menueVorlage(anwender(), { art: 'ordnerOeffnen', name: 'Test & Prod' }, fakes())).toEqual([{ label: '(leer)', enabled: false }]);
  });

  it('Leiste', () => {
    const h = fakes();
    const v = menueVorlage(anwender(), { art: 'leiste' }, h);
    expect(labels(v)).toEqual(['Neuer Ordner …']);
    klick(v[0]);
    expect(h.auffordern).toHaveBeenCalledWith({ art: 'ordnerAnlegen', anwenderId: 'an1' });
  });

  it('unbekannte Ziele ergeben ein leeres Menü', () => {
    expect(menueVorlage(anwender(), { art: 'favorit', url: 'https://x.example.test/' }, fakes())).toEqual([]);
    expect(menueVorlage(anwender(), { art: 'ordner', name: 'Nix' }, fakes())).toEqual([]);
  });
});
