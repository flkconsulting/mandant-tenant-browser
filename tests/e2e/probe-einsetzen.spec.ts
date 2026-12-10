import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

// Probe (Konzept 7.4.5): erreicht `insertText` das Feld nach einem Klick in die Seitenleiste?
// Läuft nur mit KB_PROBE=1, mit sichtbarem Fenster. Wird in Aufgabe 6 ersetzt.
test.skip(process.env.KB_PROBE !== '1', 'nur mit KB_PROBE=1');

const K1_A1 = '00000000-0000-4000-8000-000000000011';

const aufrufen = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate((_e, a) => ((globalThis as unknown as { __kbTest: Record<string, (...x: unknown[]) => unknown> }).__kbTest[a.name](...a.args)) as never, { name, args }) as Promise<T>;

type Lauf = { app: ElectronApplication; fenster: Page; tab: string; basis: string };
async function mitApp(lauf: (c: Lauf) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-probe-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(dir, { KB_TESTSEED: '1', KB_E2E_UNSICHTBAR: '0' });
  try {
    await fenster.waitForSelector('.A');
    const tab = await aufrufen<string>(app, 'oeffneTab', K1_A1, `${server.basis}/feld`);
    await lauf({ app, fenster, tab, basis: server.basis });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

type Ergebnis = { vorher: string | null; nachher: string | null };
const wert = (app: ElectronApplication, tab: string, id: string, rahmen = false): Promise<unknown> =>
  aufrufen(app, 'auswerten', tab, rahmen
    ? `document.getElementById('f').contentDocument.getElementById('${id}').value`
    : `document.getElementById('${id}').value`);

test('Durchlauf 1: Klick auf einen mini-Knopf der Seitenleiste', async () => {
  await mitApp(async ({ app, fenster, tab, basis }) => {
    await aufrufen(app, 'auswerten', tab, `document.getElementById('a').focus()`);
    await fenster.locator('.mini').first().click();
    const r = await aufrufen<Ergebnis>(app, 'probeEinsetzen', tab, 'Testwert-1');
    const w = await wert(app, tab, 'a');
    console.log('PROBE 1', JSON.stringify({ ...r, wert: w }));
    expect(w).toBe('Testwert-1');
    expect(r.nachher).toBe(`${basis}/feld`);
  });
});

test('Durchlauf 2: Klick in die Adresszeile der Seitenleiste', async () => {
  await mitApp(async ({ app, fenster, tab, basis }) => {
    await aufrufen(app, 'auswerten', tab, `document.getElementById('a').focus()`);
    await fenster.locator('input.url').click();
    const r = await aufrufen<Ergebnis>(app, 'probeEinsetzen', tab, 'Testwert-1');
    const w = await wert(app, tab, 'a');
    console.log('PROBE 2', JSON.stringify({ ...r, wert: w }));
    expect(w).toBe('Testwert-1');
    expect(r.nachher).toBe(`${basis}/feld`);
  });
});

test('Durchlauf 3: Fokus in #c im iframe', async () => {
  await mitApp(async ({ app, fenster, tab }) => {
    await aufrufen(app, 'auswerten', tab, `document.getElementById('f').contentDocument.getElementById('c').focus()`);
    await fenster.locator('.mini').first().click();
    const r = await aufrufen<Ergebnis>(app, 'probeEinsetzen', tab, 'Testwert-1');
    const w = await wert(app, tab, 'c', true);
    console.log('PROBE 3', JSON.stringify({ ...r, wert: w }));
    expect(r.nachher ?? '').toMatch(/\?innen=1$/);
    expect(w).toBe('Testwert-1');
  });
});
