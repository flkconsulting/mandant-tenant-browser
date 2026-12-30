import { describe, expect, it, vi } from 'vitest';
import { verlaufMerken } from '../../src/main/tabs';

vi.mock('electron', () => ({ BrowserWindow: class {}, WebContentsView: class {}, session: {}, app: {} }));

describe('verlaufMerken', () => {
  const e = (n: number) => ({ url: `https://a.test/${n}`, title: String(n), pageState: `zustand${n}` });
  it('behält den Seitenzustand nur beim sichtbaren Eintrag', () => {
    expect(verlaufMerken([e(0), e(1), e(2)], 1)).toEqual({
      index: 1,
      entries: [{ url: 'https://a.test/0', title: '0' }, e(1), { url: 'https://a.test/2', title: '2' }],
    });
  });
  it('ohne gültigen Eintrag: nichts', () => {
    expect(verlaufMerken([], -1)).toBeUndefined();
  });
});
