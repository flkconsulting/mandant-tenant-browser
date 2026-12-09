import { describe, expect, it } from 'vitest';
import { popupTitel } from '../../src/main/popup';

describe('popupTitel', () => {
  it('stellt Kunde und Anwender-Kürzel voran', () => {
    expect(popupTitel('Testkunde · A1', 'Anmelden')).toBe('Testkunde · A1 · Anmelden');
  });
  it('zeigt ohne Seitentitel nur das Präfix', () => {
    expect(popupTitel('Testkunde · A1', '')).toBe('Testkunde · A1');
  });
});
