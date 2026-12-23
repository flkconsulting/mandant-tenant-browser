import type { ZoomRichtung } from '../shared/api';

/** Zoomstufen wie in Chrome, begrenzt auf 50 bis 300 %. */
export const ZOOM_STUFEN = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const;

/** Gespeicherter Wert → gültige Stufe; alles andere gilt als 100 %. */
export function zoomBereinigen(x: unknown): number {
  return (ZOOM_STUFEN as readonly unknown[]).includes(x) ? (x as number) : 1;
}

/** Nächste Stufe; an den Grenzen bleibt sie stehen. */
export function zoomStufe(aktuell: number, richtung: ZoomRichtung): number {
  if (richtung === 'zuruecksetzen') return 1;
  const i = ZOOM_STUFEN.indexOf(zoomBereinigen(aktuell) as (typeof ZOOM_STUFEN)[number]);
  const ziel = i + (richtung === 'groesser' ? 1 : -1);
  return ZOOM_STUFEN[Math.min(ZOOM_STUFEN.length - 1, Math.max(0, ziel))];
}

interface Taste {
  type: string;
  key: string;
  control: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}

/** Cmd (Mac) bzw. Strg mit +, − oder 0. „+“ liegt auf US-Tastaturen auf Umschalt+„=“, deshalb gilt dort auch „=“ ohne Umschalt. */
export function zoomTaste(input: Taste, mac: boolean): ZoomRichtung | null {
  if (input.type !== 'keyDown' || input.alt) return null;
  if (mac ? !input.meta || input.control : !input.control || input.meta) return null;
  if (input.key === '+') return 'groesser';
  if (input.shift) return null;
  if (input.key === '=') return 'groesser';
  if (input.key === '-') return 'kleiner';
  return input.key === '0' ? 'zuruecksetzen' : null;
}
