import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

async function mitOrdner(lauf: (ordner: string, basis: string) => Promise<void>): Promise<void> {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  try {
    await lauf(ordner, server.basis);
  } finally {
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
  }
}

async function mitApp(ordner: string, lauf: (app: ElectronApplication, fenster: Page) => Promise<void>): Promise<void> {
  const { app, fenster } = await starteApp(ordner, { KB_TESTSEED: '1' });
  try {
    await lauf(app, fenster);
  } finally {
    await app.close().catch(() => undefined);
  }
}

const zoom = (app: ElectronApplication, id: string) => expect.poll(() => call<number>(app, 'zoom', id));

test('Tasten zoomen nur den aktiven Tab, auch aus der Oberfläche; Anzeige setzt zurück', async () => {
  await mitOrdner((ordner, basis) =>
    mitApp(ordner, async (app, fenster) => {
      const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      const t2 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await call(app, 'zoomTasteDruecken', t2, '+');
      await zoom(app, t2).toBe(1.1);
      await call(app, 'zoomTasteDruecken', 'ui', '+');
      await zoom(app, t2).toBe(1.25);
      // Gleiche Website, gleicher Anwender: der andere Tab und die Oberfläche bleiben bei 100 %.
      expect(await call<number>(app, 'zoom', t1)).toBe(1);
      expect(await call<number>(app, 'uiZoom')).toBe(1);
      const anzeige = fenster.getByRole('button', { name: 'Zoom auf 100 % zurücksetzen' });
      await expect(anzeige).toHaveText('125 %');
      await anzeige.click();
      await zoom(app, t2).toBe(1);
      await expect(anzeige).toHaveCount(0);
      await call(app, 'zoomTasteDruecken', t2, '-');
      await zoom(app, t2).toBe(0.9);
      await call(app, 'zoomTasteDruecken', t2, '0');
      await zoom(app, t2).toBe(1);
    }),
  );
});

test('Strg+Mausrad ändert genau eine Stufe', async () => {
  await mitOrdner((ordner, basis) =>
    mitApp(ordner, async (app) => {
      const t = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await call(app, 'zoomRad', t);
      await zoom(app, t).toBe(1.1);
      await new Promise((r) => setTimeout(r, 500));
      expect(await call<number>(app, 'zoom', t)).toBe(1.1);
    }),
  );
});

test('Zoom überlebt Seitenwechsel, Entladen, Duplizieren und Neustart', async () => {
  await mitOrdner(async (ordner, basis) => {
    let t = '';
    await mitApp(ordner, async (app) => {
      t = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await call(app, 'zoomTasteDruecken', t, '+');
      await zoom(app, t).toBe(1.1);
      await call(app, 'auswerten', t, `void (location.href = '${basis.replace('127.0.0.1', 'localhost')}/titel?t=neu')`);
      await expect.poll(() => call<string>(app, 'auswerten', t, 'document.title').catch(() => '')).toBe('neu');
      expect(await call<number>(app, 'zoom', t)).toBe(1.1);
      await call(app, 'ruhenUmschalten', K1);
      await call(app, 'ruhenUmschalten', K1);
      await expect.poll(() => call<string>(app, 'auswerten', t, 'document.title').catch(() => '')).toBe('neu');
      await zoom(app, t).toBe(1.1);
    });
    await mitApp(ordner, async (app, fenster) => {
      await expect.poll(() => call<boolean>(app, 'istGeladen', t)).toBe(true);
      await expect.poll(() => call<string>(app, 'auswerten', t, 'document.title').catch(() => '')).toBe('neu');
      await zoom(app, t).toBe(1.1);
      await fenster.locator(`.tab[data-tab-id="${t}"]`).click({ button: 'right' });
      await expect.poll(() => call<string[]>(app, 'menuePunkte')).toContain('Tab duplizieren');
      await call(app, 'menuePunktWaehlen', 'Tab duplizieren');
      const neu = (await call<string | null>(app, 'aktiverTabId')) as string;
      expect(neu).not.toBe(t);
      await zoom(app, neu).toBe(1.1);
    });
  });
});

test('Pop-up und Wegwerf-Tab zoomen für sich', async () => {
  await mitOrdner((ordner, basis) =>
    mitApp(ordner, async (app) => {
      const t = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
      await call(app, 'zoomTasteDruecken', t, '+');
      await zoom(app, t).toBe(1.1);
      await call(app, 'auswerten', t, `void window.open('${basis}/zeige', 'p', 'width=300,height=300')`);
      await expect.poll(() => call<number>(app, 'popupAnzahl')).toBe(1);
      await expect.poll(() => call<string>(app, 'popupAuswerten', 0, 'document.title').catch(() => '')).toBe('Zeigeseite');
      expect(await call<number>(app, 'popupZoom', 0)).toBe(1);
      await call(app, 'zoomTasteDruecken', 'popup:0', '-');
      await expect.poll(() => call<number>(app, 'popupZoom', 0)).toBe(0.9);
      expect(await call<number>(app, 'zoom', t)).toBe(1.1);
      const w = await call<string>(app, 'oeffneWegwerfTab', K1, `${basis}/zeige`);
      expect(await call<number>(app, 'zoom', w)).toBe(1);
      await call(app, 'zoomTasteDruecken', w, '+');
      await zoom(app, w).toBe(1.1);
    }),
  );
});
