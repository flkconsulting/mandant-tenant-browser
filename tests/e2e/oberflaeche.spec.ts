import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';
const umgebung = { KB_TESTSEED: '1' };

type Hook = { oeffneTab(anwenderId: string, url: string): Promise<string> };
const oeffneTab = (app: ElectronApplication, a: string, u: string) =>
  app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u });

async function mitApp(
  vorbereiten: ((dir: string) => void) | null,
  lauf: (c: { app: ElectronApplication; fenster: Page; dir: string; basis: string }) => Promise<void>,
): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  vorbereiten?.(dir);
  const { app, fenster } = await starteApp(dir, umgebung);
  try {
    await fenster.waitForSelector('.A');
    await lauf({ app, fenster, dir, basis: server.basis });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Einklappen, Kacheln, Kundenwechsel, Kürzel und Neustart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  let { app, fenster } = await starteApp(dir, umgebung);
  try {
    await fenster.waitForSelector('.A');
    await expect(fenster.locator('.A')).not.toHaveClass(/folded/);
    await fenster.locator('.fold').click();
    await expect(fenster.locator('.A')).toHaveClass(/folded/);
    expect((await fenster.locator('.side').boundingBox())?.width).toBe(56);
    const kacheln = fenster.locator('.ctile');
    await expect(kacheln).toHaveCount(2);
    await expect(kacheln.nth(0)).toHaveText('K1');
    await expect(kacheln.nth(1)).toHaveText('K2');
    await kacheln.nth(1).click();
    await expect(fenster.locator('.chip.k')).toHaveText('Testkunde Zwei');

    await app.close();
    ({ app, fenster } = await starteApp(dir, umgebung));
    await fenster.waitForSelector('.A');
    await expect(fenster.locator('.A')).toHaveClass(/folded/);
    // Tastenkürzel klappt wieder aus.
    // Echte Eingabe über Electron (CDP-Tasten umgehen before-input-event).
    await app.evaluate(({ BrowserWindow }) => {
      const wc = BrowserWindow.getAllWindows()[0].webContents;
      const modifiers = [process.platform === 'darwin' ? 'meta' : 'control', 'shift'] as const;
      wc.sendInputEvent({ type: 'keyDown', keyCode: 'S', modifiers: [...modifiers] });
      wc.sendInputEvent({ type: 'keyUp', keyCode: 'S', modifiers: [...modifiers] });
    });
    await expect(fenster.locator('.A')).not.toHaveClass(/folded/);
  } finally {
    await app.close().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Ruhende Kunden stehen eingeklappt hinter dem Trenner', async () => {
  await mitApp(null, async ({ fenster }) => {
    await fenster.getByRole('button', { name: 'Ruhen' }).nth(1).click();
    await fenster.locator('.fold').click();
    await expect(fenster.locator('.ctile.rest')).toHaveCount(1);
    await expect(fenster.locator('.mdiv + .ctile.rest')).toHaveCount(1);
  });
});

test('Seitentitel erscheint als Text, nicht als HTML', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await oeffneTab(app, K1_A1, `${basis}/xss`);
    await expect(fenster.locator('.tab.on .tt')).toHaveText('<img src=x onerror=window.__xss=1>');
    expect(await fenster.evaluate(() => (window as unknown as { __xss?: unknown }).__xss)).toBeUndefined();
    expect(await fenster.locator('.tab img').count()).toBe(0);
  });
});

test('Adressleiste zeigt Kunde und Anwender des aktiven Tabs; Keine Adresse als Hinweis', async () => {
  await mitApp(null, async ({ app, fenster, basis }) => {
    await oeffneTab(app, K1_A1, `${basis}/zeige`);
    await expect(fenster.locator('.chip.k')).toHaveText('Testkunde Eins');
    await expect(fenster.locator('.chip.u')).toContainText('Anwender 1');
    await fenster.locator('input.url').fill('abc');
    await fenster.locator('input.url').press('Enter');
    await expect(fenster.locator('.hinweis')).toContainText('Keine Adresse');
  });
});

test('Hinweis aus dem Laden ist sichtbar', async () => {
  await mitApp(
    (dir) => fs.writeFileSync(path.join(dir, 'zustand.bin'), Buffer.from('kein gueltiger Zustand')),
    async ({ fenster }) => {
      await expect(fenster.locator('.hinweis')).toContainText('konnte nicht gelesen werden');
    },
  );
});

test('Löschen-Dialog: Abbrechen behält, Löschen entfernt den Anwender', async () => {
  await mitApp(null, async ({ fenster }) => {
    const zeilen = fenster.locator('.crow.on + .ulist .urow:not(.w):not(.add)');
    await expect(zeilen).toHaveCount(2);
    await fenster.locator('.crow.on + .ulist').getByRole('button', { name: 'Anwender 2 löschen' }).click();
    const dlg = fenster.locator('#dlg-loeschen');
    await expect(dlg).toContainText(
      'Anwender 2 löschen? Anmeldung, Cookies und 0 Tabs gehen verloren. Das lässt sich nicht rückgängig machen. Der Download-Ordner bleibt erhalten.',
    );
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    await expect(zeilen).toHaveCount(2);
    await fenster.locator('.crow.on + .ulist').getByRole('button', { name: 'Anwender 2 löschen' }).click();
    await dlg.getByRole('button', { name: 'Löschen', exact: true }).click();
    await expect(zeilen).toHaveCount(1);
  });
});

test('Anwender anlegen mit Start-Adresse öffnet einen aktiven Tab', async () => {
  await mitApp(null, async ({ fenster, basis }) => {
    await fenster.locator('.urow.add').click();
    const dlg = fenster.locator('#dlg-anwender');
    await dlg.getByLabel('Name').fill('Testbenutzer Weber');
    await expect(dlg.getByLabel('Kürzel')).toHaveValue('TW');
    await dlg.getByLabel('Start-Adresse (optional)').fill(`${basis}/zeige`);
    await dlg.getByRole('button', { name: 'Anwender anlegen', exact: true }).click();
    await expect(fenster.locator('.tab.on')).toHaveCount(1);
    await expect(fenster.locator('.chip.u')).toContainText('Testbenutzer Weber');
    await expect(fenster.locator('input.url')).toHaveValue(`${basis}/zeige`);
  });
});

test('Anwender ohne Start-Adresse öffnet eine leere Seite mit leerer Adresszeile', async () => {
  await mitApp(null, async ({ app, fenster }) => {
    await fenster.locator('.urow.add').click();
    const dlg = fenster.locator('#dlg-anwender');
    await dlg.getByLabel('Name').fill('Testbenutzer Leer');
    await dlg.getByRole('button', { name: 'Anwender anlegen', exact: true }).click();
    await expect(fenster.locator('.tab.on')).toHaveCount(1);
    await expect(fenster.locator('input.url')).toHaveValue('');
    const urls = await app.evaluate(({ webContents }) =>
      webContents.getAllWebContents().map((w) => w.getURL()).filter((u) => !u.startsWith('file:')),
    );
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.every((u) => u === '' || u === 'about:blank')).toBe(true);
  });
});

test('Kunde anlegen mit Kürzel-Vorschlag', async () => {
  await mitApp(null, async ({ fenster }) => {
    await fenster.getByRole('button', { name: 'Kunde anlegen' }).click();
    const dlg = fenster.locator('#dlg-kunde');
    await dlg.getByLabel('Name').fill('Fabrikam Werke');
    await expect(dlg.getByLabel('Kürzel')).toHaveValue('FW');
    await dlg.getByRole('button', { name: 'Kunde anlegen', exact: true }).click();
    await expect(fenster.locator('.chip.k')).toHaveText('Fabrikam Werke');
  });
});

test('target=_blank aus einem Wegwerf-Tab öffnet einen Wegwerf-Tab derselben Partition', async () => {
  await mitApp(null, async ({ app, basis }) => {
    type WHook = {
      oeffneWegwerfTab(k: string, u: string): Promise<string>;
      wegwerfTabIds(): string[];
      auswerten(t: string, c: string): Promise<unknown>;
      kundeRuhen(k: string): void;
    };
    const w1 = await app.evaluate(
      (_e, u) => (globalThis as unknown as { __kbTest: WHook }).__kbTest.oeffneWegwerfTab('00000000-0000-4000-8000-000000000001', u),
      `${basis}/setze?w=weg`,
    );
    await app.evaluate(
      (_e, t) => (globalThis as unknown as { __kbTest: WHook }).__kbTest.auswerten(t, "void window.open('/zeige')"),
      w1,
    );
    await expect
      .poll(() => app.evaluate(() => (globalThis as unknown as { __kbTest: WHook }).__kbTest.wegwerfTabIds().length))
      .toBe(2);
    const ids = await app.evaluate(() => (globalThis as unknown as { __kbTest: WHook }).__kbTest.wegwerfTabIds());
    const w2 = ids.find((i) => i !== w1) as string;
    await expect
      .poll(() =>
        app.evaluate((_e, t) => (globalThis as unknown as { __kbTest: WHook }).__kbTest.auswerten(t, 'document.body.innerText').catch(() => ''), w2),
      )
      .toContain('cookie:t=weg');
    await app.evaluate(() => (globalThis as unknown as { __kbTest: WHook }).__kbTest.kundeRuhen('00000000-0000-4000-8000-000000000001'));
    expect(await app.evaluate(() => (globalThis as unknown as { __kbTest: WHook }).__kbTest.wegwerfTabIds().length)).toBe(0);
  });
});
