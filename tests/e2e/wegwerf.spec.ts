import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';

type Hook = {
  oeffneTab(anwenderId: string, url: string): Promise<string>;
  oeffneWegwerfTab(kundeId: string, url: string): Promise<string>;
  wegwerfTabIds(): string[];
  istGeladen(tabId: string): boolean;
  kundeRuhen(kundeId: string): void;
  auswerten(tabId: string, code: string): Promise<unknown>;
};
const H = (app: ElectronApplication) => ({
  oeffneTab: (a: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  oeffneWegwerfTab: (k: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneWegwerfTab(p.k, p.u), { k, u }),
  wegwerfTabIds: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.wegwerfTabIds()),
  istGeladen: (t: string) =>
    app.evaluate((_e, t2) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.istGeladen(t2), t),
  kundeRuhen: (k: string) =>
    app.evaluate((_e, k2) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.kundeRuhen(k2), k),
  popupAnzahl: () => app.evaluate(() => (globalThis as unknown as { __kbTest: { popupAnzahl(): number } }).__kbTest.popupAnzahl()),
  auswerten: (t: string, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
});
const text = 'document.body.innerText';

function wegwerfSpuren(dir: string): string[] {
  const treffer: string[] = [];
  const gehe = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.includes('wegwerf-')) treffer.push(path.join(d, e.name));
      if (e.isDirectory()) gehe(path.join(d, e.name));
    }
  };
  gehe(dir);
  return treffer;
}

test('Wegwerf-Tab: getrennt, nur im RAM, Ruhen schließt ihn', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    let h = H(app);
    const w1 = await h.oeffneWegwerfTab(K1, `${server.basis}/setze?w=weg`);
    expect(await h.auswerten(w1, text)).toContain('gesetzt');
    const a1 = await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    expect(await h.auswerten(a1, text)).not.toContain('weg');
    const w2 = await h.oeffneWegwerfTab(K1, `${server.basis}/zeige`);
    expect(await h.auswerten(w2, text)).not.toContain('weg');
    expect(await h.wegwerfTabIds()).toHaveLength(2);

    // Ruhen schließt die Wegwerf-Tabs und entlädt die Anwender-Tabs.
    await h.kundeRuhen(K1);
    expect(await h.wegwerfTabIds()).toHaveLength(0);
    expect(await h.istGeladen(w1)).toBe(false);
    expect(await h.istGeladen(w2)).toBe(false);
    expect(await h.istGeladen(a1)).toBe(false);

    // Harter Abbruch mit offenem Wegwerf-Tab: keine Spuren auf der Platte.
    await h.oeffneWegwerfTab(K1, `${server.basis}/setze?w=weg2`);
    app.process().kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 500));
    expect(wegwerfSpuren(userDataDir)).toEqual([]);

    ({ app } = await starteApp(userDataDir, umgebung));
    h = H(app);
    expect(await h.wegwerfTabIds()).toHaveLength(0);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Ruhen schließt auch Pop-ups eines Wegwerf-Tabs', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const h = H(app);
    const w = await h.oeffneWegwerfTab(K1, `${server.basis}/zeige`);
    await h.auswerten(w, "void window.open('/zeige','p','width=400,height=500')");
    await expect.poll(() => h.popupAnzahl(), { timeout: 5000 }).toBe(1);
    await h.kundeRuhen(K1);
    await expect.poll(() => h.popupAnzahl(), { timeout: 5000 }).toBe(0);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
