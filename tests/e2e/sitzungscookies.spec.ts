import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';

type Hook = { oeffneTab(a: string, u: string): Promise<string>; auswerten(t: string, c: string): Promise<unknown> };
const haken = (app: import('@playwright/test').ElectronApplication) => ({
  oeffneTab: (a: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  auswerten: (t: string, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
});

// Rundlauf-Test: Chromium behält Sitzungs-Cookies lokal teils selbst; der Test belegt, dass Sicherung und
// Wiederherstellung nichts kaputt machen und die Trennung der Anwender bleibt (Wirkung: Unit-Tests und F-1).
test('Sitzungs-Cookie überlebt den Neustart, nur beim gleichen Anwender', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    let h = haken(app);
    await h.oeffneTab(K1_A1, `${server.basis}/sitzung?w=sitz1`);
    await app.close();
    expect(fs.existsSync(path.join(userDataDir, 'sitzungscookies.bin'))).toBe(true);
    expect(fs.readFileSync(path.join(userDataDir, 'sitzungscookies.bin')).toString('latin1')).not.toContain('sitz1');

    ({ app } = await starteApp(userDataDir, umgebung));
    h = haken(app);
    const t = await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    expect(await h.auswerten(t, 'document.body.innerText')).toContain('s=sitz1');
    const t2 = await h.oeffneTab(K1_A2, `${server.basis}/zeige`);
    expect(await h.auswerten(t2, 'document.body.innerText')).not.toContain('sitz1');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
