import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';

/** Testhaken der App mit Namen und Argumenten aufrufen. */
const rufen = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args), { name, args }) as Promise<T>;

async function mitApp(lauf: (c: { app: ElectronApplication; fenster: Page; dir: string; basis: string; neustart(): Promise<{ app: ElectronApplication; fenster: Page }> }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  let c = await starteApp(dir, { KB_TESTSEED: '1' });
  const neustart = async () => {
    await c.app.close();
    c = await starteApp(dir, { KB_TESTSEED: '1' });
    await c.fenster.waitForSelector('.A');
    return c;
  };
  try {
    await c.fenster.waitForSelector('.A');
    await lauf({ ...c, dir, basis: server.basis, neustart });
  } finally {
    await c.app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const titel = (f: Page) => f.locator('.tab .tt');
const tab = (f: Page, t: string) => f.locator('.tab', { has: f.getByText(t, { exact: true }) });

/** Tab greifen und bis kurz vor oder hinter die Mitte eines anderen Tabs ziehen, ohne loszulassen. */
async function ziehen(f: Page, von: string, nach: string, seite: 'links' | 'rechts'): Promise<void> {
  const a = (await tab(f, von).boundingBox())!;
  const b = (await tab(f, nach).boundingBox())!;
  await f.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await f.mouse.down();
  await f.mouse.move(b.x + b.width * (seite === 'links' ? 0.2 : 0.8), b.y + b.height / 2, { steps: 6 });
}

test('Tabs per Ziehen umordnen, auch über Anwender hinweg; Reihenfolge überlebt den Neustart', async () => {
  await mitApp(async ({ app, fenster, basis, neustart }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    await rufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Bb`);
    const c = await rufen<string>(app, 'oeffneTab', K1_A2, `${basis}/titel?t=Cc`);
    await expect(titel(fenster)).toHaveText(['Aa', 'Bb', 'Cc']);

    await ziehen(fenster, 'Cc', 'Aa', 'links');
    await expect(fenster.locator('.tab.zieht')).toHaveCount(1);
    // Ein neuer Seitentitel während des Ziehens bricht es nicht ab.
    await rufen(app, 'auswerten', a, "document.title = 'Neu'");
    await fenster.waitForTimeout(200);
    await fenster.mouse.up();
    await expect(titel(fenster)).toHaveText(['Cc', 'Neu', 'Bb']);
    await expect(fenster.locator('.tab.zieht, .tab.einvor, .tab.einnach')).toHaveCount(0);
    expect(await rufen(app, 'aktiverTabId')).toBe(c);

    // Ans Ende ziehen.
    await ziehen(fenster, 'Cc', 'Bb', 'rechts');
    await fenster.mouse.up();
    await expect(titel(fenster)).toHaveText(['Neu', 'Bb', 'Cc']);

    // Escape bricht ab; ein einfacher Klick wählt weiterhin.
    await ziehen(fenster, 'Cc', 'Neu', 'links');
    await fenster.keyboard.press('Escape');
    await fenster.mouse.up();
    await expect(titel(fenster)).toHaveText(['Neu', 'Bb', 'Cc']);
    await tab(fenster, 'Neu').click();
    await expect.poll(() => rufen(app, 'aktiverTabId')).toBe(a);

    await ziehen(fenster, 'Bb', 'Neu', 'links');
    await fenster.mouse.up();
    await expect(titel(fenster)).toHaveText(['Bb', 'Neu', 'Cc']);
    const neu = await neustart();
    await expect(titel(neu.fenster)).toHaveText(['Bb', /^(Neu|Aa)$/, 'Cc']);
  });
});

test('Rechtsklick auf einen Tab: duplizieren und neuer Tab für dessen Anwender', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    await rufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Bb`);
    const c = await rufen<string>(app, 'oeffneTab', K1_A2, `${basis}/titel?t=Cc`);
    await expect(titel(fenster)).toHaveText(['Aa', 'Bb', 'Cc']);

    await tab(fenster, 'Aa').click({ button: 'right' });
    await expect.poll(() => rufen(app, 'letztesMenue')).toMatchObject({ art: 'tabMenue', tabId: a });
    // Der Rechtsklick selbst wechselt den Tab nicht.
    expect(await rufen(app, 'aktiverTabId')).toBe(c);

    await rufen(app, 'menuePunktWaehlen', 'Tab duplizieren');
    await expect(titel(fenster)).toHaveText(['Aa', 'Aa', 'Bb', 'Cc']);
    const tabs = await rufen<{ id: string; anwenderId: string }[]>(app, 'tabs');
    expect(tabs[1].anwenderId).toBe(K1_A1);
    expect(await rufen(app, 'aktiverTabId')).toBe(tabs[1].id);

    await tab(fenster, 'Cc').click({ button: 'right' });
    await expect.poll(() => rufen(app, 'letztesMenue')).toMatchObject({ art: 'tabMenue', tabId: c });
    expect(await rufen<string[]>(app, 'menuePunkte')).toHaveLength(4);
    const punkt = (await rufen<string[]>(app, 'menuePunkte'))[1];
    expect(punkt).toMatch(/^Neuer Tab für /);
    await rufen(app, 'menuePunktWaehlen', punkt);
    await expect(titel(fenster)).toHaveCount(5);
    expect((await rufen<{ anwenderId: string }[]>(app, 'tabs')).filter((t) => t.anwenderId === K1_A2)).toHaveLength(2);
  });
});

test('Wegwerf-Tab: Duplikat teilt die Anmeldung, ein neuer Wegwerf-Tab nicht; Umordnen nur untereinander', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    await rufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    const w = await rufen<string>(app, 'oeffneWegwerfTab', K1, `${basis}/titel?t=Ww`);
    await rufen(app, 'auswerten', w, "document.cookie = 't=weg; path=/'");
    await tab(fenster, 'Ww').click({ button: 'right' });
    await expect.poll(() => rufen(app, 'letztesMenue')).toMatchObject({ art: 'tabMenue', tabId: w });
    expect(await rufen<string[]>(app, 'menuePunkte')).toEqual(['Tab duplizieren', 'Neuer Wegwerf-Tab', '', 'In eigenem Fenster öffnen']);
    await rufen(app, 'menuePunktWaehlen', 'Tab duplizieren');
    await expect(titel(fenster)).toHaveText(['Aa', 'Ww', 'Ww']);
    const doppel = (await rufen<string[]>(app, 'wegwerfTabIds'))[1];
    expect(await rufen(app, 'auswerten', doppel, 'document.cookie')).toBe('t=weg');

    const fremd = await rufen<string>(app, 'oeffneWegwerfTab', K1, `${basis}/titel?t=Vv`);
    expect(await rufen(app, 'auswerten', fremd, 'document.cookie')).toBe('');
    await expect(titel(fenster)).toHaveText(['Aa', 'Ww', 'Ww', 'Vv']);
    // Ganz nach links gezogen: bleibt hinter den Tabs der Anwender.
    await ziehen(fenster, 'Vv', 'Aa', 'links');
    await fenster.mouse.up();
    await expect(titel(fenster)).toHaveText(['Aa', 'Vv', 'Ww', 'Ww']);
  });
});
