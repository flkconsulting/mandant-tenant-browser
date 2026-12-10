import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

// Feste IDs des Testsaatguts (src/main/main.ts, nur mit KB_TESTSEED=1 und ungepackt).
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';
const K2_A1 = '00000000-0000-4000-8000-000000000021';

type Hook = {
  oeffneTab(anwenderId: string, url: string): Promise<string>;
  auswerten(tabId: string, code: string): Promise<unknown>;
  popupAnzahl(): number;
  popupTitel(index: number): string | null;
  popupAuswerten(index: number, code: string): Promise<unknown>;
};

const hook = (app: ElectronApplication) => ({
  oeffneTab: (a: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  auswerten: (t: string, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
  popupAnzahl: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.popupAnzahl()),
  popupTitel: (i: number) => app.evaluate((_e, n) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.popupTitel(n), i),
  popupAuswerten: (i: number, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.popupAuswerten(p.i, p.c), { i, c }),
});

const text = 'document.body.innerText';

test('Trennung der Anwender, Pop-up, Neustart, User-Agent, WebAuthn', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    let h = hook(app);
    const t1 = await h.oeffneTab(K1_A1, `${server.basis}/setze?w=eins`);
    expect(await h.auswerten(t1, text)).toContain('gesetzt');

    // Anderer Anwender desselben Kunden: kein Cookie.
    const t2 = await h.oeffneTab(K1_A2, `${server.basis}/zeige`);
    expect(await h.auswerten(t2, text)).not.toContain('eins');
    // Anderer Kunde: kein Cookie.
    const t3 = await h.oeffneTab(K2_A1, `${server.basis}/zeige`);
    expect(await h.auswerten(t3, text)).not.toContain('eins');
    // Zweiter Tab desselben Anwenders: geteilte Anmeldung.
    const t4 = await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    expect(await h.auswerten(t4, text)).toContain('eins');

    // User-Agent.
    const ua = (await h.auswerten(t4, 'navigator.userAgent')) as string;
    expect(ua).not.toContain('Electron');
    expect(ua).not.toContain('Mandant-Tenant-Browser');
    expect(ua.toLowerCase()).not.toContain('mandant-tenant-browser');
    expect(ua).toContain('Chrome/');

    // WebAuthn wird außer unter Windows sofort abgelehnt (D-1). Unter Windows öffnet die Anfrage den
    // Windows-Dialog (D-20); das prüft Frank lokal, die Umschreibung der Anfrage der Unit-Test webauthn.
    const webauthn =
      "Promise.race([navigator.credentials.get({publicKey:{challenge:new Uint8Array(32)}}).catch(e=>e.name), new Promise(r=>setTimeout(()=>r('Zeit'),1000))])";
    const mitWebauthn = process.platform !== 'win32';
    if (mitWebauthn) expect(await h.auswerten(t4, webauthn)).toBe('NotAllowedError');
    expect(await h.auswerten(t4, 'PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()')).toBe(false);

    // Berechtigungen: Benachrichtigungen und Standort werden abgelehnt.
    expect(await h.auswerten(t4, 'Notification.requestPermission()')).toBe('denied');
    expect(
      await h.auswerten(t4, "new Promise(r => navigator.geolocation.getCurrentPosition(() => r('erlaubt'), e => r('abgelehnt:' + e.code)))"),
    ).toBe('abgelehnt:1');

    // Pop-up: gleiche Partition, Opener vorhanden.
    await h.auswerten(t1, "void window.open('/zeige','p','width=400,height=500')");
    await expect.poll(() => h.popupAnzahl(), { timeout: 5000 }).toBe(1);
    await expect
      .poll(() => h.popupAuswerten(0, text).catch(() => ''), { timeout: 5000 })
      .toContain('eins');
    expect(await h.popupAuswerten(0, 'window.opener !== null')).toBe(true);
    // Titel trägt Kunde und Anwender-Kürzel (Testsaat: Kunde „Testkunde Eins“, Anwender „A1“).
    expect(await h.popupTitel(0)).toMatch(/^Testkunde Eins · A1/);
    if (mitWebauthn) expect(await h.popupAuswerten(0, webauthn)).toBe('NotAllowedError');

    // Neustart mit demselben Datenordner: Cookie bleibt.
    await app.close();
    ({ app } = await starteApp(userDataDir, umgebung));
    h = hook(app);
    const t5 = await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    expect(await h.auswerten(t5, text)).toContain('eins');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Ohne KB_TESTSEED gibt es keinen Testhaken', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const { app } = await starteApp(userDataDir);
  try {
    expect(await app.evaluate(() => typeof (globalThis as unknown as { __kbTest?: unknown }).__kbTest)).toBe('undefined');
  } finally {
    await app.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Fenster schließen zerstört alle Tab-Ansichten; activate legt das Saatgut nicht doppelt an', async () => {
  test.skip(process.platform !== 'darwin', 'App bleibt nur auf macOS nach dem Schließen am Leben');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const h = hook(app);
    await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    await h.oeffneTab(K1_A2, `${server.basis}/zeige`);
    const lebende = () =>
      app.evaluate(({ webContents }) => webContents.getAllWebContents().filter((w) => !w.isDestroyed()).length);
    expect(await lebende()).toBeGreaterThanOrEqual(3);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await expect.poll(lebende, { timeout: 5000 }).toBe(0);
    await app.evaluate(({ app: a }) => void a.emit('activate'));
    await expect
      .poll(() => app.evaluate(() => (globalThis as unknown as { __kbTest: { anwenderIds(): string[] } }).__kbTest.anwenderIds().length))
      .toBe(4);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
