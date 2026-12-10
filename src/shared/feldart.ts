// Feldart des fokussierten Feldes: wenig DOM, damit Tests ohne Browser laufen.
export type FeldArt = 'password' | 'text' | 'email' | 'sonstiges' | 'keins';

export interface FeldKnoten {
  tagName: string;
  type?: string;
  readOnly?: boolean;
  disabled?: boolean;
  isContentEditable?: boolean;
  shadowRoot?: { activeElement: FeldKnoten | null } | null;
}

export const KANAL_FELD_FRAGE = 'kb:feld-frage';
export const KANAL_FELD_ANTWORT = 'kb:feld-antwort';

export interface FeldFrage {
  id: string;
}

export interface FeldAntwort {
  id: string;
  art: FeldArt;
}

export function feldArtVon(aktiv: FeldKnoten | null): FeldArt {
  if (!aktiv) return 'keins';
  let knoten: FeldKnoten = aktiv;
  // Offene Shadow-Roots: das aktive Element im Root ist das eigentliche Feld.
  while (knoten.shadowRoot) {
    const innen = knoten.shadowRoot.activeElement;
    if (!innen) return 'sonstiges';
    knoten = innen;
  }
  const tag = knoten.tagName.toUpperCase();
  // Ohne fokussiertes Feld ist `body` (oder `html`) aktiv.
  if (tag === 'BODY' || tag === 'HTML') return 'keins';
  if (tag !== 'INPUT') return 'sonstiges';
  if (knoten.readOnly || knoten.disabled) return 'sonstiges';
  const typ = (knoten.type ?? '').toLowerCase();
  return typ === 'password' || typ === 'text' || typ === 'email' ? typ : 'sonstiges';
}
