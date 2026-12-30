import { describe, expect, it, vi } from 'vitest';
import { appMenueVorlage, nachbarTab } from '../../src/main/appmenue';

const aktionen = () => ({
  neuerTab: vi.fn(), tabSchliessen: vi.fn(), tabWechseln: vi.fn(), neuLaden: vi.fn(), zoom: vi.fn(), kundenSuche: vi.fn(), seitensuche: vi.fn(), weitersuchen: vi.fn(), seitenleiste: vi.fn(), devtools: vi.fn(), alsPdf: vi.fn(), speicher: vi.fn(),
});
const punkte = (mac: boolean) => appMenueVorlage(mac, 'MTB', aktionen()).flatMap((m) => m.submenu as { role?: string; accelerator?: string; label?: string }[]);

describe('appMenueVorlage', () => {
  it('Cmd/Strg+W schließt den Tab, nicht das Fenster; kein Kürzel ist doppelt', () => {
    for (const mac of [true, false]) {
      const alle = punkte(mac);
      expect(alle.find((p) => p.accelerator === 'CmdOrCtrl+W')?.label).toBe('Tab schließen');
      expect(alle.find((p) => p.role === 'close')?.accelerator).toBe('CmdOrCtrl+Shift+W');
      const k = alle.map((p) => p.accelerator).filter(Boolean);
      expect(new Set(k).size).toBe(k.length);
    }
  });
  it('enthält keine Rollen, die auf die Oberfläche statt auf den Tab wirken', () => {
    const rollen = [...punkte(true), ...punkte(false)].map((p) => p.role?.toLowerCase());
    for (const r of ['reload', 'forcereload', 'toggledevtools', 'zoomin', 'zoomout', 'resetzoom']) expect(rollen).not.toContain(r);
  });
});

describe('nachbarTab', () => {
  it('läuft im Kreis', () => {
    expect(nachbarTab(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(nachbarTab(['a', 'b', 'c'], 'a', -1)).toBe('c');
  });
  it('ohne aktiven Tab: erster oder letzter; ein oder kein Tab: nichts', () => {
    expect(nachbarTab(['a', 'b'], null, 1)).toBe('a');
    expect(nachbarTab(['a', 'b'], null, -1)).toBe('b');
    expect(nachbarTab(['a'], 'a', 1)).toBeNull();
    expect(nachbarTab([], null, 1)).toBeNull();
  });
});
