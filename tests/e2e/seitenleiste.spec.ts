import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Befehl } from '../../src/shared/api';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K2 = '00000000-0000-4000-8000-000000000002';
const K2_A1 = '00000000-0000-4000-8000-000000000021';
const K2_A2 = '00000000-0000-4000-8000-000000000022';

type Lauf = { app: ElectronApplication; fenster: Page; basis: string };

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;
const senden = (fenster: Page, b: Befehl) => fenster.evaluate((x) => window.kb.senden(x), b);
const suchfeld = (fenster: Page) => fenster.getByRole('combobox', { name: 'Kunden und Anwender suchen' });
const treffer = (fenster: Page) => fenster.locator('.drop .tr');

async function mitApp(lauf: (l: Lauf) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(dir, { KB_TESTSEED: '1' });
  try {
    await fenster.waitForSelector('.A');
    await lauf({ app, fenster, basis: server.basis });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Suche: Enter auf einem Anwender wechselt zum offenen Tab, ohne Tab öffnet sie einen neuen', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const t2 = await call<string>(app, 'oeffneTab', K2_A1, `${basis}/zeige`);
    await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await suchfeld(fenster).fill('zwei anwender 1');
    await expect(treffer(fenster)).toHaveCount(1);
    await suchfeld(fenster).press('Enter');
    await expect(fenster.locator('.chip.k')).toHaveText('Testkunde Zwei');
    expect(await call(app, 'aktiverTabId')).toBe(t2);
    expect(await call<unknown[]>(app, 'tabs')).toHaveLength(2);
    await expect(suchfeld(fenster)).toHaveValue('');

    await suchfeld(fenster).fill('zwei anwender 2');
    await treffer(fenster).first().click();
    await expect.poll(async () => (await call<{ anwenderId: string }[]>(app, 'tabs')).map((t) => t.anwenderId)).toContain(K2_A2);
  });
});

test('Suche: Pfeiltasten, kein Treffer, Esc und Klick außerhalb; die Seite weicht nur bei offenem Ausklapper', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    const breite = async () => (await call<{ bounds?: { width: number }; width?: number } | null>(app, 'ansichtLage', t1));
    const offen = JSON.stringify(await breite());
    await suchfeld(fenster).fill('testkunde');
    await expect(treffer(fenster)).toHaveCount(2);
    await expect.poll(async () => JSON.stringify(await breite())).not.toBe(offen);
    await suchfeld(fenster).press('ArrowDown');
    await expect(fenster.locator('.drop .tr.cur')).toContainText('Testkunde Zwei');
    await expect(suchfeld(fenster)).toHaveAttribute('aria-activedescendant', 'treffer-1');
    await suchfeld(fenster).press('ArrowDown');
    await expect(fenster.locator('.drop .tr.cur')).toContainText('Testkunde Eins');
    await suchfeld(fenster).fill('gibtesnicht');
    await expect(fenster.locator('.drop')).toContainText('Kein Kunde oder Anwender passt.');
    await suchfeld(fenster).press('Escape');
    await expect(fenster.locator('.drop')).toHaveCount(0);
    await expect.poll(async () => JSON.stringify(await breite())).toBe(offen);

    await suchfeld(fenster).fill('test');
    await fenster.locator('.fuss .ver').click();
    await expect(fenster.locator('.drop')).toHaveCount(0);
    await expect(suchfeld(fenster)).toHaveValue('');
  });
});

test('Suche: Eingabe, Fokus und Ausklapper überleben eine Stand-Aktualisierung', async () => {
  await mitApp(async ({ fenster }) => {
    await suchfeld(fenster).fill('testkunde');
    await suchfeld(fenster).press('ArrowDown');
    await senden(fenster, { art: 'favoritenleisteUmschalten' });
    await expect(suchfeld(fenster)).toHaveValue('testkunde');
    await expect(suchfeld(fenster)).toBeFocused();
    await expect(fenster.locator('.drop .tr.cur')).toContainText('Testkunde Zwei');
  });
});

test('Suche: Treffer bei ruhendem Kunden weckt ihn auf und lädt nur den gewählten Tab', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const t1 = await call<string>(app, 'oeffneTab', K2_A1, `${basis}/zeige`);
    const t2 = await call<string>(app, 'oeffneTab', K2_A2, `${basis}/zeige`);
    await senden(fenster, { art: 'kundeWaehlen', kundeId: K1 });
    await senden(fenster, { art: 'ruhenUmschalten', kundeId: K2 });
    await expect(fenster.getByRole('button', { name: 'Ruhende Kunden (1)' })).toHaveAttribute('aria-expanded', 'false');
    await suchfeld(fenster).fill('zwei anwender 1');
    await expect(treffer(fenster)).toContainText('ruht');
    await suchfeld(fenster).press('Enter');
    await expect.poll(() => call<boolean>(app, 'istGeladen', t1)).toBe(true);
    expect(await call(app, 'aktiverTabId')).toBe(t1);
    expect(await call<boolean>(app, 'istGeladen', t2)).toBe(false);
    await expect(fenster.locator('.klapp')).toHaveCount(0);
  });
});

test('Cmd/Strg+K: aus der Seite, aus der Oberfläche und bei eingeklappter Leiste; nicht bei offenem Dialog', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await call(app, 'tabFokus', t1);
    await call(app, 'kuerzelAusloesen', t1, 'K');
    await expect(suchfeld(fenster)).toBeFocused();

    await fenster.locator('.fold').click();
    await expect(fenster.locator('.A')).toHaveClass(/folded/);
    await call(app, 'kuerzelAusloesen', 'ui', 'K');
    await expect(fenster.locator('.A')).not.toHaveClass(/folded/);
    await expect(suchfeld(fenster)).toBeFocused();

    await fenster.getByRole('button', { name: 'Kunde anlegen' }).click();
    const dlg = fenster.locator('#dlg-kunde');
    await expect(dlg).toBeVisible();
    await call(app, 'kuerzelAusloesen', 'ui', 'K');
    await expect(suchfeld(fenster)).not.toBeFocused();
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  });
});

test('Übersicht: nur der gewählte Kunde ist offen, Domain in zweiter Zeile, Ruhend eingeklappt', async () => {
  await mitApp(async ({ fenster }) => {
    await expect(fenster.locator('.ulist')).toHaveCount(1);
    await senden(fenster, { art: 'anwenderAnlegen', kundeId: K1, name: 'max.muster@firma.example', kuerzel: 'MM' });
    const zeile = fenster.locator('.urow', { hasText: 'max.muster' });
    await expect(zeile.locator('.un')).toHaveText('max.muster');
    await expect(zeile.locator('.sub')).toHaveText('firma.example');
    await fenster.locator('.crow .cn', { hasText: 'Testkunde Zwei' }).click();
    await expect(fenster.locator('.crow.on .cn')).toHaveText('Testkunde Zwei');
    await expect(fenster.locator('.ulist')).toHaveCount(1);

    await senden(fenster, { art: 'ruhenUmschalten', kundeId: K1 });
    const klapp = fenster.getByRole('button', { name: 'Ruhende Kunden (1)' });
    await expect(klapp).toHaveAttribute('aria-expanded', 'false');
    await expect(fenster.locator('.crow.rest')).toHaveCount(0);
    await klapp.click();
    await expect(fenster.locator('.crow.rest')).toHaveCount(1);
    await expect(fenster.locator('.restnote')).toHaveText('1 Tabs entladen');
  });
});

test('Zuletzt benutzt: erst ab sieben Kunden; Klick wechselt; Liste behält die Rollposition', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    await call(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await call(app, 'oeffneTab', K2_A1, `${basis}/zeige`);
    await expect(fenster.getByText('Zuletzt benutzt')).toHaveCount(0);
    for (let i = 0; i < 30; i++) await senden(fenster, { art: 'kundeAnlegen', name: `Probe ${i}`, farbe: '#17855a' });
    await expect(fenster.getByText('Zuletzt benutzt')).toBeVisible();
    await expect(fenster.locator('.crow.zuletzt .cn')).toHaveText(['Testkunde Zwei', 'Testkunde Eins']);
    await fenster.locator('.crow.zuletzt').first().click();
    await expect(fenster.locator('.chip.k')).toHaveText('Testkunde Zwei');
    await expect(fenster.locator('.crow.zuletzt .cn')).toHaveText(['Testkunde Eins']);

    const liste = fenster.locator('.scroll');
    await liste.evaluate((e) => (e.scrollTop = 200));
    await senden(fenster, { art: 'favoritenleisteUmschalten' });
    await expect.poll(() => liste.evaluate((e) => e.scrollTop)).toBe(200);
    // Fuß und Suchfeld bleiben im Fenster sichtbar.
    await expect(fenster.locator('.fuss .ver')).toBeInViewport();
    await expect(suchfeld(fenster)).toBeInViewport();
  });
});
