/** Initialen der ersten zwei Wörter, bei einem Wort die ersten zwei Buchstaben; Großbuchstaben. */
export function kuerzelVorschlag(name: string): string {
  const woerter = name.trim().split(/\s+/).filter(Boolean);
  if (woerter.length === 0) return '';
  const zeichen = (w: string) => Array.from(w);
  if (woerter.length === 1) return zeichen(woerter[0]).slice(0, 2).join('').toUpperCase();
  return woerter
    .slice(0, 2)
    .map((w) => zeichen(w)[0])
    .join('')
    .toUpperCase();
}
