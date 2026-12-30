import { describe, expect, it } from 'vitest';
import { ZOOM_STUFEN, zoomBereinigen, zoomStufe, zoomTaste } from '../../src/main/zoom';

const taste = (key: string, mehr: object = {}) => ({ type: 'keyDown', key, control: false, meta: true, alt: false, shift: false, ...mehr });

describe('zoomStufe', () => {
  it('geht eine Stufe weiter und bleibt an den Grenzen stehen', () => {
    expect(zoomStufe(1, 'groesser')).toBe(1.1);
    expect(zoomStufe(1, 'kleiner')).toBe(0.9);
    expect(zoomStufe(3, 'groesser')).toBe(3);
    expect(zoomStufe(0.5, 'kleiner')).toBe(0.5);
    expect(zoomStufe(2.5, 'zuruecksetzen')).toBe(1);
  });
  it('ungültige Werte gelten als 100 %', () => {
    for (const x of [undefined, null, NaN, '1.5', 0, -1, 99, 1.23]) expect(zoomBereinigen(x)).toBe(1);
    for (const s of ZOOM_STUFEN) expect(zoomBereinigen(s)).toBe(s);
  });
});

describe('zoomTaste', () => {
  it('erkennt +, =, - und 0 mit der Taste der Plattform', () => {
    expect(zoomTaste(taste('+'), true)).toBe('groesser');
    expect(zoomTaste(taste('+', { shift: true }), true)).toBe('groesser');
    expect(zoomTaste(taste('='), true)).toBe('groesser');
    expect(zoomTaste(taste('-'), true)).toBe('kleiner');
    expect(zoomTaste(taste('0'), true)).toBe('zuruecksetzen');
    expect(zoomTaste(taste('-', { meta: false, control: true }), false)).toBe('kleiner');
  });
  it('ignoriert andere Kombinationen', () => {
    expect(zoomTaste(taste('+', { meta: false }), true)).toBeNull();
    expect(zoomTaste(taste('-', { meta: false, control: true }), true)).toBeNull();
    expect(zoomTaste(taste('+', { alt: true }), true)).toBeNull();
    // Deutsche Tastatur: Umschalt+0 liefert „=“ und ist kein Zoom.
    expect(zoomTaste(taste('=', { shift: true }), true)).toBeNull();
    expect(zoomTaste({ ...taste('+'), type: 'keyUp' }, true)).toBeNull();
  });
});
