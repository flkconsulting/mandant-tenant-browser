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

test('Suche auf der Seite: Trefferzahl, weiter und zurück, Esc; endet bei Tab- und Seitenwechsel', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(ordner, { KB_TESTSEED: '1' });
  try {
    const andere = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    const t = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/titel?t=Haus%20haus%20Maus`);
    const feld = fenster.getByRole('textbox', { name: 'Auf der Seite suchen' });
    const zahl = fenster.locator('.findeleiste .anzahl');
    await expect(feld).toHaveCount(0);
    await call(app, 'appMenueKlick', 'seitensuche');
    await expect(feld).toBeFocused();
    await feld.pressSequentially('haus');
    await expect(zahl).toHaveText('1 von 2');
    await expect(feld).toHaveValue('haus');
    await feld.press('Enter');
    await expect(zahl).toHaveText('2 von 2');
    await feld.press('Shift+Enter');
    await expect(zahl).toHaveText('1 von 2');
    await call(app, 'appMenueKlick', 'weitersuchen');
    await expect(zahl).toHaveText('2 von 2');
    await feld.fill('gibtesnicht');
    await expect(zahl).toHaveText('Keine Treffer');
    await feld.fill('');
    await expect(zahl).toHaveText('');
    await feld.press('Escape');
    await expect(feld).toHaveCount(0);

    await call(app, 'appMenueKlick', 'seitensuche');
    await expect(feld).toHaveCount(1);
    await call(app, 'tabWaehlen', andere);
    await expect(feld).toHaveCount(0);
    await call(app, 'tabWaehlen', t);
    await expect(feld).toHaveCount(0);

    await call(app, 'appMenueKlick', 'seitensuche');
    await expect(feld).toHaveCount(1);
    await call(app, 'auswerten', t, "void (location.href = '/zeige')");
    await expect(feld).toHaveCount(0);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
  }
});
