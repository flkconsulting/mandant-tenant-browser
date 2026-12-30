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

type TabInfo = { id: string; anwenderId: string; geschlafen: boolean };

async function geladen(app: ElectronApplication): Promise<Record<string, boolean>> {
  const tabs = await call<TabInfo[]>(app, 'tabs');
  const r: Record<string, boolean> = {};
  for (const t of tabs) r[t.id] = await call<boolean>(app, 'istGeladen', t.id);
  return r;
}

test('Ruhen entlädt alle Tabs, Liste und Cookies bleiben; Fortsetzen lädt nur den aktiven', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/setze?w=bleibt`);
    const t2 = await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/zeige`);
    const vorher = (await call<TabInfo[]>(app, 'tabs')).map((t) => t.id);

    await call(app, 'ruhenUmschalten', K1);
    expect(await call<boolean>(app, 'istGeladen', t1)).toBe(false);
    expect(await call<boolean>(app, 'istGeladen', t2)).toBe(false);
    expect((await call<TabInfo[]>(app, 'tabs')).map((t) => t.id)).toEqual(vorher);

    // Fortsetzen: nur der aktive Tab (t2) lädt sofort.
    await call(app, 'ruhenUmschalten', K1);
    await expect.poll(() => call<boolean>(app, 'istGeladen', t2)).toBe(true);
    expect(await call<boolean>(app, 'istGeladen', t1)).toBe(false);

    // Anwählen lädt den anderen Tab; das Cookie ist erhalten geblieben.
    await call(app, 'tabWaehlen', t1);
    await expect.poll(() => call<boolean>(app, 'istGeladen', t1)).toBe(true);
    await expect
      .poll(async () => String(await call(app, 'auswerten', t1, "fetch('/zeige').then((r) => r.text())").catch(() => '')), {
        timeout: 8000,
      })
      .toContain('bleibt');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Neustart mit ruhendem Kunden: dessen Tabs sind nicht geladen', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    await call(app, 'ruhenUmschalten', K1);
    await app.close();
    ({ app } = await starteApp(userDataDir, umgebung));
    const tabs = await call<TabInfo[]>(app, 'tabs');
    expect(tabs).toHaveLength(1);
    expect(await geladen(app)).toEqual({ [tabs[0].id]: false });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Tab-Schlaf: alter Tab schläft, aktiver nie, Anwählen lädt wieder', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    const t2 = await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/zeige`);
    // Beide uralt; t2 ist aktiv und darf nicht schlafen.
    await call(app, 'schlafPruefen', 0.01, t1, 60);
    expect(await call<boolean>(app, 'istGeladen', t1)).toBe(false);
    expect(await call<boolean>(app, 'istGeladen', t2)).toBe(true);
    expect((await call<TabInfo[]>(app, 'tabs')).find((t) => t.id === t1)?.geschlafen).toBe(true);
    await call(app, 'tabWaehlen', t1);
    await expect.poll(() => call<boolean>(app, 'istGeladen', t1)).toBe(true);
    expect((await call<TabInfo[]>(app, 'tabs')).find((t) => t.id === t1)?.geschlafen).toBe(false);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Aufwecken stellt Verlauf, Scrollposition und Text wieder her, nie Passwortfelder', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/zeige`);
    await call(app, 'auswerten', t1, "void (location.href = '/lang')");
    await expect.poll(() => call<string>(app, 'auswerten', t1, 'document.title').catch(() => '')).toBe('Lang');
    await call(app, 'auswerten', t1, "scrollTo(0, 1200); document.getElementById('text').value = 'Entwurf'; document.getElementById('pw').value = 'synthetisch'; void 0");
    // Chromium übernimmt den Seitenzustand verzögert in den Verlauf.
    await new Promise((r) => setTimeout(r, 1500));
    await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/zeige`);
    await call(app, 'schlafPruefen', 0.01, t1, 60);
    expect(await call<boolean>(app, 'istGeladen', t1)).toBe(false);
    await call(app, 'tabWaehlen', t1);
    const lage = "JSON.stringify([Math.round(scrollY), document.getElementById('text').value, document.getElementById('pw').value])";
    await expect.poll(() => call<string>(app, 'auswerten', t1, lage).catch(() => '')).toBe('[1200,"Entwurf",""]');
    await call(app, 'zurueck', t1);
    await expect.poll(() => call<string>(app, 'auswerten', t1, 'document.title').catch(() => '')).toBe('Zeigeseite');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
