import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

async function mitApp(lauf: (app: ElectronApplication, basis: string) => Promise<void>): Promise<void> {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    await lauf(app, server.basis);
  } finally {
    await call(app, 'devtoolsSchliessen').catch(() => undefined);
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

test('F12 in der Oberfläche schaltet die DevTools des aktiven Tabs um, nie die der Oberfläche', async () => {
  await mitApp(async (app, basis) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await call(app, 'tabWaehlen', t1);
    await call(app, 'kuerzelAusloesen', 'ui', 'F12');
    await expect.poll(() => call<boolean>(app, 'devtoolsOffen', t1)).toBe(true);
    expect(await call<boolean>(app, 'uiDevtoolsOffen')).toBe(false);
    await call(app, 'kuerzelAusloesen', 'ui', 'F12');
    await expect.poll(() => call<boolean>(app, 'devtoolsOffen', t1)).toBe(false);
  });
});

test('Plattformkürzel (Cmd+Opt+I bzw. Ctrl+Shift+I) und Taste aus der Tab-Ansicht selbst', async () => {
  await mitApp(async (app, basis) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    await call(app, 'tabWaehlen', t1);
    await call(app, 'kuerzelAusloesen', 'ui', 'I');
    await expect.poll(() => call<boolean>(app, 'devtoolsOffen', t1)).toBe(true);
    await call(app, 'kuerzelAusloesen', t1, 'I');
    await expect.poll(() => call<boolean>(app, 'devtoolsOffen', t1)).toBe(false);
  });
});

test('ohne aktiven Tab passiert nichts', async () => {
  await mitApp(async (app) => {
    await call(app, 'kuerzelAusloesen', 'ui', 'F12');
    await new Promise((r) => setTimeout(r, 500));
    expect(await call<boolean>(app, 'uiDevtoolsOffen')).toBe(false);
  });
});

test('bei zwei Tabs öffnen die DevTools des aktiven', async () => {
  await mitApp(async (app, basis) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    const t2 = await call<string>(app, 'oeffneTab', K1_A2, `${basis}/zeige`);
    await call(app, 'tabWaehlen', t2);
    await call(app, 'kuerzelAusloesen', 'ui', 'F12');
    await expect.poll(() => call<boolean>(app, 'devtoolsOffen', t2)).toBe(true);
    expect(await call<boolean>(app, 'devtoolsOffen', t1)).toBe(false);
  });
});

test('DevTools der Oberfläche lassen sich auch per openDevTools (Menüweg) nicht öffnen', async () => {
  await mitApp(async (app) => {
    await call(app, 'uiDevtoolsVersuch');
    await new Promise((r) => setTimeout(r, 500));
    expect(await call<boolean>(app, 'uiDevtoolsOffen')).toBe(false);
  });
});

test('ein nicht sichtbarer Tab ist keine gültige Quelle der DevTools-Taste', async () => {
  await mitApp(async (app, basis) => {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${basis}/zeige`);
    const t2 = await call<string>(app, 'oeffneTab', K1_A2, `${basis}/zeige`);
    await call(app, 'tabWaehlen', t2);
    expect(await call<boolean>(app, 'devtoolsQuelleGueltig', t2)).toBe(true);
    expect(await call<boolean>(app, 'devtoolsQuelleGueltig', t1)).toBe(false);
  });
});
