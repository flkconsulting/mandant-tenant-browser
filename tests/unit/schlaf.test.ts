import { describe, expect, it } from 'vitest';
import type { Tab } from '../../src/shared/model';
import { zuSchlafen } from '../../src/main/schlaf';

const MIN = 60_000;
const JETZT = 1_000_000_000;
function tab(id: string, anwenderId: string, minutenAlt: number, geschlafen = false): Tab {
  return { id, anwenderId, url: 'http://127.0.0.1/', titel: id, zuletztAngesehen: JETZT - minutenAlt * MIN, geschlafen };
}

describe('zuSchlafen', () => {
  const schwelle = 30 * MIN;
  it('nimmt Tabs, die länger als die Schwelle nicht angesehen wurden', () => {
    const tabs = [tab('alt', 'a1', 31), tab('neu', 'a1', 5)];
    expect(zuSchlafen(tabs, null, JETZT, schwelle, new Set())).toEqual(['alt']);
  });
  it('nie den aktiven Tab', () => {
    const tabs = [tab('alt', 'a1', 90), tab('alt2', 'a1', 90)];
    expect(zuSchlafen(tabs, 'alt', JETZT, schwelle, new Set())).toEqual(['alt2']);
  });
  it('überspringt Tabs ruhender Kunden', () => {
    const tabs = [tab('r', 'a-ruhend', 90), tab('n', 'a2', 90)];
    expect(zuSchlafen(tabs, null, JETZT, schwelle, new Set(['a-ruhend']))).toEqual(['n']);
  });
  it('überspringt schon schlafende Tabs', () => {
    const tabs = [tab('s', 'a1', 90, true), tab('w', 'a1', 90)];
    expect(zuSchlafen(tabs, null, JETZT, schwelle, new Set())).toEqual(['w']);
  });
  it('genau an der Schwelle noch nicht', () => {
    expect(zuSchlafen([tab('x', 'a1', 30)], null, JETZT, schwelle, new Set())).toEqual([]);
  });
});
