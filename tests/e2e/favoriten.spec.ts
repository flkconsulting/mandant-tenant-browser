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

const stern = (f: Page) => f.locator('button.star:not(.lsym)');
const senden = (f: Page, b: object): Promise<void> => f.evaluate((x) => (window as unknown as { kb: { senden(b: object): Promise<void> } }).kb.senden(x), b);
const dialog = (f: Page) => f.locator('#dlg-favorit');
/** Stern drücken und das Fenster mit den Vorgaben speichern. */
async function sternSpeichern(f: Page): Promise<void> {
  await stern(f).click();
  await expect(dialog(f)).toBeVisible();
  await dialog(f).getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog(f)).toBeHidden();
}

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
    await sternSpeichern(fenster);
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
    await dialog(fenster).getByRole('button', { name: 'Entfernen' }).click();
    await expect(fenster.locator('.favleiste')).toHaveCount(0);
    await expect(stern(fenster)).toHaveText('☆');
  });
});

test('Klick auf Favorit navigiert den aktiven Tab; Entfernen-Knopf entfernt genau einen', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Eins`);
    await sternSpeichern(fenster);
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Eins']);
    const zwei = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Zwei`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zwei');
    await sternSpeichern(fenster);
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Eins', 'Zwei']);
    const anzahl = (await aufrufen<unknown[]>(app, 'tabs')).length;
    await fenster.locator('.favleiste .fav', { hasText: 'Eins' }).click();
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Eins');
    expect((await aufrufen<unknown[]>(app, 'tabs')).length).toBe(anzahl);
    void zwei;
    await senden(fenster, { art: 'favoritEntfernen', anwenderId: K1_A1, url: `${basis}/titel?t=Eins` });
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Zwei']);
    expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(1);
  });
});

test('Favoriten gehören dem Anwender', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    const t1 = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await sternSpeichern(fenster);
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
      await sternSpeichern(fenster);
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
    await sternSpeichern(fenster);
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
    await sternSpeichern(fenster);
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
    await sternSpeichern(fenster);
    await expect(fenster.locator('.hinweis')).toContainText('Höchstens 50 Favoriten');
    expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(50);
  });
});

test('Ordner: anlegen über den Stern, nach dem Neustart noch da', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  try {
    await mitApp(dir, async ({ app, fenster, basis }) => {
      await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
      await stern(fenster).click();
      await expect(dialog(fenster)).toBeVisible();
      await expect(dialog(fenster).locator('[name=name]')).toHaveValue('Zeigeseite');
      await expect(dialog(fenster).locator('[name=ordner]')).toHaveValue('');
      await expect(dialog(fenster).getByRole('button', { name: 'Entfernen' })).toBeHidden();
      await dialog(fenster).locator('[name=name]').fill('Meine Seite');
      await dialog(fenster).locator('[name=ordner]').selectOption('*neu');
      // Leerer neuer Ordner wird nicht gesendet: das Fenster bleibt offen.
      await dialog(fenster).getByRole('button', { name: 'Speichern' }).click();
      await expect(dialog(fenster)).toBeVisible();
      await dialog(fenster).locator('[name=neu]').fill('Test');
      await dialog(fenster).getByRole('button', { name: 'Speichern' }).click();
      await expect(dialog(fenster)).toBeHidden();
      await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Test ▾']);
      await expect(fenster.locator('.favleiste .fav')).toHaveCount(0);
    });
    await mitApp(dir, async ({ app, fenster }) => {
      expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(1);
      await fenster.locator('.urow').first().click();
      await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Test ▾']);
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Stern auf derselben Seite zeigt Name und Ordner; Entfernen lässt den leeren Ordner stehen', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await senden(fenster, { art: 'ordnerAnlegen', anwenderId: K1_A1, name: 'Test' });
    await expect(fenster.locator('.favleiste button.ordner')).toHaveCount(1);
    await stern(fenster).click();
    await dialog(fenster).locator('[name=name]').fill('Meine Seite');
    await dialog(fenster).locator('[name=ordner]').selectOption('Test');
    await dialog(fenster).getByRole('button', { name: 'Speichern' }).click();
    await expect(dialog(fenster)).toBeHidden();
    await expect(stern(fenster)).toHaveText('★');
    await stern(fenster).click();
    await expect(dialog(fenster).locator('[name=name]')).toHaveValue('Meine Seite');
    await expect(dialog(fenster).locator('[name=ordner]')).toHaveValue('Test');
    await dialog(fenster).getByRole('button', { name: 'Entfernen' }).click();
    await expect(dialog(fenster)).toBeHidden();
    await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Test ▾']);
    await expect.poll(() => aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(0);
  });
});

test('Unverändert speichern lässt einen Favoriten in Ordner und Reihenfolge stehen', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await senden(fenster, { art: 'ordnerAnlegen', anwenderId: K1_A1, name: 'Test' });
    const eins = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Eins`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Eins');
    await expect(fenster.locator('.favleiste button.ordner')).toHaveCount(1);
    for (const t of ['Eins', 'Zwei']) {
      if (t === 'Zwei') {
        await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Zwei`);
        await expect(fenster.locator('.tab.on .tt')).toHaveText('Zwei');
      }
      await stern(fenster).click();
      await dialog(fenster).locator('[name=ordner]').selectOption('Test');
      await dialog(fenster).getByRole('button', { name: 'Speichern' }).click();
      await expect(dialog(fenster)).toBeHidden();
      await expect.poll(() => aufrufen<string[]>(app, 'favoritenTitel', K1_A1)).toHaveLength(t === 'Eins' ? 1 : 2);
    }
    const vorher = await aufrufen<string[]>(app, 'favoritenTitel', K1_A1);
    expect(vorher).toEqual(['Test/Eins', 'Test/Zwei']);
    await aufrufen(app, 'tabWaehlen', eins);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Eins');
    await stern(fenster).click();
    await expect(dialog(fenster).locator('[name=ordner]')).toHaveValue('Test');
    await dialog(fenster).getByRole('button', { name: 'Speichern' }).click();
    await expect(dialog(fenster)).toBeHidden();
    // Gespeicherter Stand ist ohne Rückmeldung nicht sichtbar: kurz warten, dann vergleichen.
    await fenster.waitForTimeout(500);
    expect(await aufrufen<string[]>(app, 'favoritenTitel', K1_A1)).toEqual(vorher);
    await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Test ▾']);
  });
});

test('Enter im Favoritenfenster speichert, statt den Favoriten zu entfernen', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
    await sternSpeichern(fenster);
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Zeigeseite']);
    await stern(fenster).click();
    await expect(dialog(fenster).getByRole('button', { name: 'Entfernen' })).toBeVisible();
    await dialog(fenster).locator('[name=name]').fill('Umbenannt');
    await dialog(fenster).locator('[name=name]').press('Enter');
    await expect(dialog(fenster)).toBeHidden();
    await expect(fenster.locator('.favleiste .fav')).toHaveText(['Umbenannt']);
    expect(await aufrufen<number>(app, 'favoritenAnzahl', K1_A1)).toBe(1);
  });
});

test('Ordnername wird als Text gezeigt', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await senden(fenster, { art: 'ordnerAnlegen', anwenderId: K1_A1, name: 'Test' });
    await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Test ▾']);
    await senden(fenster, { art: 'ordnerUmbenennen', anwenderId: K1_A1, alt: 'Test', neu: '<b>Prod</b>' });
    await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['<b>Prod</b> ▾']);
    await expect(fenster.locator('.favleiste b')).toHaveCount(0);
  });
});

test('Klick auf Ordner-Chip öffnet das Ordnermenü', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await senden(fenster, { art: 'ordnerAnlegen', anwenderId: K1_A1, name: 'Test' });
    await fenster.locator('.favleiste button.ordner').click();
    await expect
      .poll(() => aufrufen<{ art: string; ziel: { art: string; name: string } } | null>(app, 'letztesMenue'))
      .toMatchObject({ art: 'favoritenMenue', ziel: { art: 'ordnerOeffnen', name: 'Test' } });
  });
});

test('Aufforderung ordnerAnlegen öffnet das Namensfenster', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await aufrufen(app, 'auffordern', { art: 'ordnerAnlegen', anwenderId: K1_A1 });
    const d = fenster.locator('#dlg-name');
    await expect(d).toBeVisible();
    await d.locator('[name=name]').fill('Neu');
    await d.getByRole('button', { name: 'Speichern' }).click();
    await expect(d).toBeHidden();
    await expect(fenster.locator('.favleiste button.ordner')).toHaveText(['Neu ▾']);
  });
});

test('Favoritenleiste lässt sich aus- und einblenden und bleibt nach dem Neustart ausgeblendet', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const symbol = (f: Page) => f.locator('button.lsym');
  try {
    await mitApp(dir, async ({ app, fenster, basis }) => {
      await expect(symbol(fenster)).toHaveCount(0);
      await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await expect(fenster.locator('.tab.on .tt')).toHaveText('Zeigeseite');
      await expect(symbol(fenster)).toHaveCount(0);
      await sternSpeichern(fenster);
      await expect(fenster.locator('.favleiste')).toHaveCount(1);
      await expect(symbol(fenster)).toHaveAttribute('aria-label', 'Favoritenleiste ausblenden');
      await expect(symbol(fenster)).toHaveAttribute('aria-pressed', 'true');
      await symbol(fenster).click();
      await expect(fenster.locator('.favleiste')).toHaveCount(0);
      await expect(symbol(fenster)).toHaveAttribute('aria-label', 'Favoritenleiste einblenden');
      await expect(symbol(fenster)).toHaveAttribute('aria-pressed', 'false');
      await expect(stern(fenster)).toHaveText('★');
      await symbol(fenster).click();
      await expect(fenster.locator('.favleiste')).toHaveCount(1);
      await symbol(fenster).click();
      await expect(fenster.locator('.favleiste')).toHaveCount(0);
    });
    await mitApp(dir, async ({ app, fenster, basis }) => {
      await fenster.locator('.urow').first().click();
      await aufrufen(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await expect(symbol(fenster)).toHaveAttribute('aria-pressed', 'false');
      await expect(fenster.locator('.favleiste')).toHaveCount(0);
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
