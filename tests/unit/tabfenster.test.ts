import { describe, expect, it, vi } from 'vitest';
import { seitenFlaeche } from '../../src/main/tabfenster';

vi.mock('electron', () => ({ BrowserWindow: class {}, app: { isPackaged: false } }));

describe('seitenFlaeche', () => {
  it('liegt unter der Leiste, mit Hinweis eine Zeile tiefer', () => {
    expect(seitenFlaeche(1000, 700, false)).toEqual({ x: 0, y: 46, width: 1000, height: 654 });
    expect(seitenFlaeche(1000, 700, true)).toEqual({ x: 0, y: 80, width: 1000, height: 620 });
  });
  it('wird nie negativ', () => {
    expect(seitenFlaeche(1000, 20, true).height).toBe(0);
  });
});
