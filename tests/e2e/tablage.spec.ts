import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

test('Ladeanzeige mit Abbrechen; Ladefehler, Absturz und Hänger mit „Neu laden“', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(ordner, { KB_TESTSEED: '1' });
  const meldung = fenster.locator('.hinweis.lage');
  const neuLaden = meldung.getByRole('button');
  const titel = (t: string) => expect.poll(() => call<string>(app, 'auswerten', t, 'document.title').catch(() => ''), { timeout: 8000 });
  try {
    const t = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    await expect(fenster.locator('.tab.laedt')).toHaveCount(0);
    await expect(meldung).toHaveCount(0);

    const adresse = fenster.getByRole('textbox', { name: 'Adresse' });
    await adresse.fill(`${server.basis}/wartet`);
    await adresse.press('Enter');
    await expect(fenster.locator('.tab.laedt')).toHaveCount(1);
    await fenster.getByRole('button', { name: 'Laden abbrechen' }).click();
    await expect(fenster.locator('.tab.laedt')).toHaveCount(0);
    await expect(meldung).toHaveCount(0);

    // Port 1: dort lauscht nichts (Chromium sperrt ihn sogar selbst).
    await adresse.fill('http://127.0.0.1:1/');
    await adresse.press('Enter');
    await expect(meldung).toBeVisible();
    await adresse.fill(`${server.basis}/zeige`);
    await adresse.press('Enter');
    await expect(meldung).toHaveCount(0);
    await titel(t).toBe('Zeigeseite');

    await call(app, 'absturz', t);
    await expect(meldung).toContainText('abgestürzt');
    await neuLaden.click();
    await expect(meldung).toHaveCount(0);
    await titel(t).toBe('Zeigeseite');

    await call(app, 'haengen', t);
    await expect(meldung).toContainText('reagiert nicht');
    await neuLaden.click();
    await expect(meldung).toHaveCount(0);
    await titel(t).toBe('Zeigeseite');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
  }
});
