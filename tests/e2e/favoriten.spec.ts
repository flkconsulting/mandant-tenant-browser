import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';
const umgebung = { KB_TESTSEED: '1' };


const aufrufen = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate((_e, a) => ((globalThis as unknown as { __kbTest: Record<string, (...x: unknown[]) => unknown> }).__kbTest[a.name](...a.args)) as never, { name, args }) as Promise<T>;

async function mitApp(
  dirVorgabe: string | null,
  lauf: (c: { app: ElectronApplication; fenster: Page; dir: string; basis: string }) => Promise<void>,
): Promise<void> {
  const dir = dirVorgabe ?? fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(dir, umgebung);
  try {
    await fenster.waitForSelector('.A');
    await lauf({ app, fenster, dir, basis: server.basis });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    if (!dirVorgabe) fs.rmSync(dir, { recursive: true, force: true });
  }
}

const stern = (f: Page) => f.locator('button.star');

test('Stern setzt und entfernt einen Favoriten, Leiste verschiebt die Seitenansicht', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await expect(fenster.locator('.favleiste')).toHaveCount(0);
    const tab = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(stern(fenster)).toHaveAttribute('aria-label', 'Favorit setzen');
    await expect(stern(fenster)).toHaveText('☆');
    const vorher = (await fenster.locator('.page').boundingBox())!;
    await expect.poll(async () => (await aufrufen<{ y: number } | null>(app, 'ansichtLage', tab))?.y).toBe(Math.round(vorher.y));
    // Titel muss angekommen sein, bevor der Stern gedrückt wird.
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveCount(1);
    await expect(fenster.locator('.favleiste .fav')).toHaveText('Zeigeseite');
    await expect(stern(fenster)).toHaveText('★');
    await expect(stern(fenster)).toHaveAttribute('aria-label', 'Favorit entfernen');
    const leiste = (await fenster.locator('.favleiste').boundingBox())!;
    await expect.poll(async () => (await fenster.locator('.page').boundingBox())!.height).toBeLessThan(vorher.height);
    expect(Math.abs(vorher.height - (await fenster.locator('.page').boundingBox())!.height - leiste.height)).toBeLessThanOrEqual(1);
    await expect
      .poll(async () => (await aufrufen<{ y: number } | null>(app, 'ansichtLage', tab))!.y)
      .toBeGreaterThanOrEqual(Math.floor(leiste.y + leiste.height));
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste')).toHaveCount(0);
    await expect(stern(fenster)).toHaveText('☆');
  });
});

test('Klick auf Favorit navigiert den aktiven Tab; Entfernen-Knopf entfernt genau einen', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Eins`);
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Eins']);
    const zwei = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Zwei`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zwei');
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Eins', 'Zwei']);
    const anzahl = (await aufrufen<unknown[]>(app, 'tabs')).length;
    await fenster.locator('.favleiste .fav', { hasText: 'Eins' }).click();
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Eins');
    expect((await aufrufen<unknown[]>(app, 'tabs')).length).toBe(anzahl);
    void zwei;
    await fenster.getByRole('button', { name: 'Eins entfernen' }).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Zwei']);
    expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(1);
  });
});

test('Favoriten gehören dem Anwender', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    const t1 = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveCount(1);
    await aufrufen(app, 'oeffneTab', K1_A2, `${basis}/zeige`);
    await expect(fenster.locator('.favleiste')).toHaveCount(0);
    await expect(stern(fenster)).toHaveText('☆');
    await aufrufen(app, 'tabWaehlen', t1);
    await expect(fenster.locator('.favleiste .fav')).toHaveCount(1);
  });
});

test('Nach dem Neustart ist der Favorit wieder da', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  try {
    await mitApp(dir, async ({ app, fenster, basis }) => {
      await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
      await stern(fenster).click();
      await expect(fenster.locator('.favleiste .fav')).toHaveCount(1);
    });
    await mitApp(dir, async ({ app, fenster }) => {
      expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(1);
      await fenster.locator('.urow').first().click();
      await expect(fenster.locator('.favleiste .fav')).toHaveText(['Zeigeseite']);
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wegwerf-Tab: kein Stern, keine Leiste', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste')).toHaveCount(1);
    await aufrufen(app, 'oeffneWegwerfTab', K1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on.w')).toHaveCount(1);
    await expect(stern(fenster)).toHaveCount(0);
    await expect(fenster.locator('.favleiste')).toHaveCount(0);
  });
});

test('Seitentitel mit HTML wird als Text gezeigt', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/xss`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('<img src=x onerror=window.__xss=1>');
    await stern(fenster).click();
    await expect(fenster.locator('.favleiste .fav')).toHaveText('<img src=x onerror=window.__xss=1>');
    await expect(fenster.locator('.favleiste img')).toHaveCount(0);
    expect(await fenster.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});

test('Höchstens 50 Favoriten: der 51. wird mit Hinweis abgelehnt', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'favoritenFuellen', K1_A1, 50);
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await stern(fenster).click();
    await expect(fenster.locator('.hinweis')).toContainText('Höchstens 50 Favoriten');
    expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(50);
  });
});
