import { describe, expect, it } from 'vitest';
import { alsPopup, popupTitel } from '../../src/main/popup';

describe('popupTitel', () => {
  it('stellt Kunde und Anwender-Kürzel voran', () => {
    expect(popupTitel('Testkunde · A1', 'Anmelden')).toBe('Testkunde · A1 · Anmelden');
  });
  it('zeigt ohne Seitentitel nur das Präfix', () => {
    expect(popupTitel('Testkunde · A1', '')).toBe('Testkunde · A1');
  });
});

describe('alsPopup', () => {
  it('öffnet ein eigenes Fenster nur, wenn Chromium es auch täte', () => {
    expect(alsPopup({ features: 'width=400,height=300', disposition: 'new-window' })).toBe(true);
    expect(alsPopup({ features: 'noopener,width=400', disposition: 'new-window' })).toBe(true);
  });
  it('öffnet noopener/noreferrer ohne Fenstermaße als Tab', () => {
    expect(alsPopup({ features: 'noopener,noreferrer', disposition: 'foreground-tab' })).toBe(false);
  });
  it('öffnet Links ohne Fenstermerkmale als Tab, auch mit Umschalt-Klick', () => {
    expect(alsPopup({ features: '', disposition: 'foreground-tab' })).toBe(false);
    expect(alsPopup({ features: '', disposition: 'background-tab' })).toBe(false);
    expect(alsPopup({ features: '', disposition: 'new-window' })).toBe(false);
  });
});
