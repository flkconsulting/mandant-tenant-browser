import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';

type Hook = { oeffneTab(a: string, u: string): Promise<string>; auswerten(t: string, c: string): Promise<unknown> };
const haken = (app: import('@playwright/test').ElectronApplication) => ({
  oeffneTab: (a: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  auswerten: (t: string, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
});

test('Sitzungs-Cookie überlebt den Neustart, nur beim gleichen Anwender', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    let h = haken(app);
    const t0 = await h.oeffneTab(K1_A1, `${server.basis}/sitzung?w=sitz1`);
    // Tab schließen: sonst lädt der Neustart die Sitzungs-URL erneut und setzt das Cookie selbst.
    await app.evaluate((_e, id) => (globalThis as unknown as { __kbTest: { schliessen(t: string): void } }).__kbTest.schliessen(id), t0);
    // Sicherung schreiben, Cookie aus der Sitzung entfernen, App hart beenden: nur die Wiederherstellung kann es zurückbringen.
    await app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: { cookiesSichernUndLeeren(k: string, a: string): Promise<void> } }).__kbTest.cookiesSichernUndLeeren(p.k, p.a), { k: K1, a: K1_A1 });
    expect(await app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: { cookieAnzahl(k: string, a: string): Promise<number> } }).__kbTest.cookieAnzahl(p.k, p.a), { k: K1, a: K1_A1 })).toBe(0);
    const proc = app.process();
    const beendet = new Promise<void>((r) => proc.once('exit', () => r()));
    proc.kill('SIGKILL');
    await beendet;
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

test('Nicht lesbarer Zustand: die Cookie-Sicherung bleibt beim Beenden unverändert', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    const h = haken(app);
    const t0 = await h.oeffneTab(K1_A1, `${server.basis}/sitzung?w=sitz2`);
    await app.evaluate((_e, id) => (globalThis as unknown as { __kbTest: { schliessen(t: string): void } }).__kbTest.schliessen(id), t0);
    await app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: { cookiesSichernUndLeeren(k: string, a: string): Promise<void> } }).__kbTest.cookiesSichernUndLeeren(p.k, p.a), { k: K1, a: K1_A1 });
    const proc = app.process();
    const beendet = new Promise<void>((r) => proc.once('exit', () => r()));
    proc.kill('SIGKILL');
    await beendet;

    const sicherung = path.join(userDataDir, 'sitzungscookies.bin');
    const vorher = fs.readFileSync(sicherung);
    // Zustandsdatei zerstören: die App startet mit leerem Zustand und kennt keine Partitionen.
    fs.writeFileSync(path.join(userDataDir, 'zustand.bin'), Buffer.from('kein gueltiger Zustand'));

    ({ app } = await starteApp(userDataDir, umgebung));
    expect(await app.evaluate(() => (globalThis as unknown as { __kbTest: { cookieSchonung(): { alles: boolean } } }).__kbTest.cookieSchonung().alles)).toBe(true);
    await app.close();
    expect(fs.readFileSync(sicherung).equals(vorher)).toBe(true);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
