import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

// Prüft nodeIntegrationInSubFrames (src/main/tabs.ts): der Tab-Preload läuft auch in eingebetteten Rahmen
// (WebAuthn-Regeln greifen dort), gibt aber weder der Seite noch dem Rahmen Node, IPC oder eine Brücke frei.
const K1_A1 = '00000000-0000-4000-8000-000000000011';

type Hook = {
  oeffneTab(anwenderId: string, url: string): Promise<string>;
  auswerten(tabId: string, code: string): Promise<unknown>;
};

const hook = (app: ElectronApplication) => ({
  oeffneTab: (a: string, u: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  auswerten: (t: string, c: string) =>
    app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
});

const NAMEN = ['require', 'process', 'module', 'Buffer', 'electron', 'ipcRenderer', 'kb', 'kbBlase', 'kbTest', '__kbTest'];

test('Unterrahmen: Tab-Preload setzt WebAuthn-Regeln, gibt aber nichts frei', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const h = hook(app);
    const t = await h.oeffneTab(K1_A1, `${server.basis}/feld`);
    const rahmen = "document.getElementById('f').contentWindow";
    await expect
      .poll(() => h.auswerten(t, `${rahmen}.document.readyState === 'complete' && !!${rahmen}.document.getElementById('c')`), { timeout: 5000 })
      .toBe(true);

    // Weder Hauptrahmen noch Unterrahmen sehen Node, IPC oder eine Brücke.
    const frei = (fenster: string) => `${JSON.stringify(NAMEN)}.filter(n => typeof ${fenster}[n] !== 'undefined')`;
    expect(await h.auswerten(t, frei('window'))).toEqual([]);
    expect(await h.auswerten(t, frei(rahmen))).toEqual([]);

    // WebAuthn-Regeln greifen auch im Unterrahmen (sonst könnte eine Seite sie über einen Rahmen umgehen).
    expect(await h.auswerten(t, `${rahmen}.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()`)).toBe(false);
    if (process.platform !== 'win32') {
      const webauthn = `Promise.race([${rahmen}.navigator.credentials.get({publicKey:{challenge:new Uint8Array(32)}}).catch(e=>e.name), new Promise(r=>setTimeout(()=>r('Zeit'),1000))])`;
      expect(await h.auswerten(t, webauthn)).toBe('NotAllowedError');
    }
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
