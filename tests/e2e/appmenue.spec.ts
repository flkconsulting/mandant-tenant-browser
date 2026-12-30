import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

test('Menü: Tabs wechseln, öffnen und schließen; bei offenem Dialog passiert nichts', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(ordner, { KB_TESTSEED: '1' });
  const aktiv = () => call<string | null>(app, 'aktiverTabId');
  const tabs = () => call<{ id: string; anwenderId: string }[]>(app, 'tabs');
  try {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    const t2 = await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/zeige`);
    const w = await call<string>(app, 'oeffneWegwerfTab', K1, `${server.basis}/zeige`);
    await call(app, 'appMenueKlick', 'tabWeiter');
    expect(await aktiv()).toBe(t1);
    expect(await call(app, 'wegwerfAktiv')).toBeNull();
    await call(app, 'appMenueKlick', 'tabZurueck');
    expect(await call(app, 'wegwerfAktiv')).toBe(w);
    await call(app, 'appMenueKlick', 'tabZurueck');
    expect(await aktiv()).toBe(t2);

    await call(app, 'appMenueKlick', 'neuerTab');
    expect((await tabs()).map((t) => t.anwenderId)).toEqual([K1_A1, K1_A2, K1_A2]);
    const neu = await aktiv();
    expect(neu).not.toBe(t2);

    await fenster.getByRole('button', { name: 'Kunde anlegen' }).click();
    await expect(fenster.locator('#dlg-kunde')).toBeVisible();
    await expect
      .poll(async () => {
        await call(app, 'appMenueKlick', 'tabWeiter');
        const a = await aktiv();
        await new Promise((r) => setTimeout(r, 50));
        await call(app, 'appMenueKlick', 'tabWeiter');
        return a === (await aktiv());
      })
      .toBe(true);
    const vorher = (await tabs()).length;
    await call(app, 'appMenueKlick', 'tabSchliessen');
    expect(await tabs()).toHaveLength(vorher);
    await fenster.keyboard.press('Escape');
    await expect(fenster.locator('#dlg-kunde')).toBeHidden();
    await expect
      .poll(async () => {
        await call(app, 'appMenueKlick', 'zoomGroesser');
        return call<number>(app, 'zoom', (await aktiv()) ?? '');
      })
      .toBeGreaterThan(1);
    await call(app, 'appMenueKlick', 'tabSchliessen');
    expect(await tabs()).toHaveLength(vorher - 1);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
  }
});
