import type { Tab } from '../shared/model';

/** IDs der Tabs, die schlafen gehen sollen: länger als die Schwelle nicht angesehen. */
export function zuSchlafen(
  tabs: Tab[],
  aktiverTabId: string | null,
  jetzt: number,
  schwelleMs: number,
  ruhendeAnwenderIds: ReadonlySet<string>,
): string[] {
  return tabs
    .filter(
      (t) =>
        t.id !== aktiverTabId &&
        !t.geschlafen &&
        !ruhendeAnwenderIds.has(t.anwenderId) &&
        jetzt - t.zuletztAngesehen > schwelleMs,
    )
    .map((t) => t.id);
}
