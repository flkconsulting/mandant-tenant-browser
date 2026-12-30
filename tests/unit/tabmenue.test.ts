import { describe, expect, it, vi } from 'vitest';
import { tabMenueVorlage } from '../../src/main/tabmenue';

const klick = (x: { click?: unknown }) => (x.click as () => void)();

describe('tabMenueVorlage', () => {
  it('bietet Duplizieren und einen neuen Tab für den Anwender des Tabs', () => {
    const h = { duplizieren: vi.fn(), neuerTab: vi.fn(), eigenesFenster: vi.fn() };
    const v = tabMenueVorlage('A & B', h);
    expect(v.map((x) => x.label)).toEqual(['Tab duplizieren', 'Neuer Tab für A && B', undefined, 'In eigenem Fenster öffnen']);
    klick(v[0]);
    expect(h.duplizieren).toHaveBeenCalledOnce();
    expect(h.neuerTab).not.toHaveBeenCalled();
    klick(v[1]);
    expect(h.neuerTab).toHaveBeenCalledOnce();
    klick(v[3]);
    expect(h.eigenesFenster).toHaveBeenCalledOnce();
  });
  it('nennt beim Wegwerf-Tab keinen Anwender', () => {
    const v = tabMenueVorlage(null, { duplizieren: vi.fn(), neuerTab: vi.fn(), eigenesFenster: vi.fn() });
    expect(v.map((x) => x.label)).toEqual(['Tab duplizieren', 'Neuer Wegwerf-Tab', undefined, 'In eigenem Fenster öffnen']);
  });
});
