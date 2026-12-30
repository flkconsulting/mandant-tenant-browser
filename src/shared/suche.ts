import type { AnwenderAnsicht, KundeAnsicht } from './api';
import type { Id, Tab } from './model';

/** Ein Treffer der Schnellsuche; `anwender` null = der Kunde selbst. */
export interface Treffer {
  kunde: KundeAnsicht;
  anwender: AnwenderAnsicht | null;
}

/** Suchwörter in Kleinschreibung; „@“ trennt wie ein Leerzeichen, damit Name und Domain einzeln passen. */
export function suchWorte(frage: string): string[] {
  return frage.toLowerCase().split(/[\s@]+/).filter(Boolean);
}

const enthaeltAlle = (text: string, worte: string[]): boolean => {
  const t = text.toLowerCase();
  return worte.every((w) => t.includes(w));
};

/**
 * Kunden über ihren Namen, Anwender über ihren Namen (samt Domain), auch zusammen mit dem Kundennamen.
 * Reihenfolge: Kundenname beginnt mit der Eingabe, enthält sie, nur Anwender passt; ruhende Kunden zuletzt.
 */
export function suchen(kunden: KundeAnsicht[], frage: string): Treffer[] {
  const worte = suchWorte(frage);
  if (worte.length === 0) return [];
  return kunden
    .map((kunde) => {
      const selbst = enthaeltAlle(kunde.name, worte);
      const anwender = kunde.anwender.filter((a) => {
        const eigen = a.name.toLowerCase();
        return worte.some((w) => eigen.includes(w)) && enthaeltAlle(`${a.name} ${kunde.name}`, worte);
      });
      const rang = (kunde.name.toLowerCase().startsWith(worte[0]) ? 0 : selbst ? 1 : 2) + (kunde.ruhend ? 10 : 0);
      return { kunde, selbst, anwender, rang };
    })
    .sort((a, b) => a.rang - b.rang || a.kunde.name.localeCompare(b.kunde.name, 'de'))
    .flatMap(({ kunde, selbst, anwender }) => [...(selbst ? [{ kunde, anwender: null }] : []), ...anwender.map((a) => ({ kunde, anwender: a }))]);
}

/** Zwei Zeilen je Anwender: Name vor dem „@“ und Domain; ohne „@“ der Host der Start-Adresse. */
export function anzeigeTeile(a: Pick<AnwenderAnsicht, 'name' | 'startAdressen'>): { haupt: string; sub: string } {
  const at = a.name.lastIndexOf('@');
  if (at > 0 && at < a.name.length - 1) return { haupt: a.name.slice(0, at), sub: a.name.slice(at + 1) };
  try {
    return { haupt: a.name, sub: a.startAdressen[0] ? new URL(a.startAdressen[0]).host : '' };
  } catch {
    return { haupt: a.name, sub: '' };
  }
}

/** Zerlegt einen Text in markierte und unmarkierte Stücke. */
export function markieren(text: string, worte: string[]): { text: string; treffer: boolean }[] {
  const tief = text.toLowerCase();
  // Selten ändert die Kleinschreibung die Länge; dann stimmen die Stellen nicht mehr.
  if (worte.length === 0 || tief.length !== text.length) return [{ text, treffer: false }];
  const an = new Array<boolean>(text.length).fill(false);
  for (const w of worte) for (let i = tief.indexOf(w); i >= 0; i = tief.indexOf(w, i + 1)) an.fill(true, i, i + w.length);
  const aus: { text: string; treffer: boolean }[] = [];
  for (let i = 0; i < text.length; ) {
    let j = i;
    while (j < text.length && an[j] === an[i]) j++;
    aus.push({ text: text.slice(i, j), treffer: an[i] });
    i = j;
  }
  return aus;
}

/** Zuletzt benutzte Kunden nach ihrem zuletzt angesehenen Tab; ohne den aktiven, ohne ruhende. */
export function zuletztBenutzt(kunden: KundeAnsicht[], tabs: Tab[], aktiverKundeId: Id | null, anzahl: number): KundeAnsicht[] {
  return kunden
    .filter((k) => !k.ruhend && k.id !== aktiverKundeId)
    .map((k) => ({ k, zeit: Math.max(0, ...tabs.filter((t) => k.anwender.some((a) => a.id === t.anwenderId)).map((t) => t.zuletztAngesehen)) }))
    .filter((x) => x.zeit > 0)
    .sort((a, b) => b.zeit - a.zeit)
    .slice(0, anzahl)
    .map((x) => x.k);
}
