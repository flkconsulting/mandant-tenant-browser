export interface TabSpeicher {
  kunde: string;
  /** Kürzel des Anwenders, „W“ beim Wegwerf-Tab. */
  kuerzel: string;
  titel: string;
  pid: number;
}

const MAX_TITEL_LAENGE = 45;
const mb = (kb: number): string => `${Math.round(kb / 1024)} MB`;
const kurz = (s: string): string => (Array.from(s).length > MAX_TITEL_LAENGE ? `${Array.from(s).slice(0, MAX_TITEL_LAENGE - 1).join('')}…` : s);

/**
 * Speicherverbrauch der geladenen Tabs als Text, größte Kunden und Tabs zuerst. Tabs derselben Website und Anmeldung können
 * sich einen Prozess teilen: Er zählt je Kunde einmal, die Tabs sind mit „gemeinsam“ gekennzeichnet.
 */
export function speicherText(tabs: TabSpeicher[], kbJePid: ReadonlyMap<number, number>): string {
  const kb = (t: TabSpeicher): number => kbJePid.get(t.pid) ?? 0;
  const bekannt = tabs.filter((t) => kb(t) > 0);
  if (bekannt.length === 0) return 'Kein Tab ist geladen.';
  const kunden = [...new Set(bekannt.map((t) => t.kunde))].map((name) => {
    const eigene = bekannt.filter((t) => t.kunde === name).sort((a, b) => kb(b) - kb(a));
    const summe = [...new Set(eigene.map((t) => t.pid))].reduce((n, pid) => n + (kbJePid.get(pid) ?? 0), 0);
    return { name, eigene, summe };
  });
  return kunden
    .sort((a, b) => b.summe - a.summe)
    .map(({ name, eigene, summe }) =>
      [
        `${name}: ${mb(summe)}`,
        ...eigene.map((t) => {
          const geteilt = eigene.filter((x) => x.pid === t.pid).length > 1;
          return `    ${t.kuerzel} · ${kurz(t.titel)}: ${mb(kb(t))}${geteilt ? ' (gemeinsam)' : ''}`;
        }),
      ].join('\n'),
    )
    .join('\n\n');
}
