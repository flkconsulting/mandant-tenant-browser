import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K2 = '00000000-0000-4000-8000-000000000002';
const K2_A1 = '00000000-0000-4000-8000-000000000021';

type Hook = {
  oeffneTab(a: string, u: string): Promise<string>;
  auswerten(t: string, c: string): Promise<unknown>;
  aktiverKundeId(): string | null;
  aktiverTabId(): string | null;
  tabs(): { id: string }[];
  popupAnzahl(): number;
  schliessen(t: string): void;
};
const h = (app: ElectronApplication) => ({
  oeffneTab: (a: string, u: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  auswerten: (t: string, c: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
  kunde: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.aktiverKundeId()),
  aktiv: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.aktiverTabId()),
  tabAnzahl: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.tabs().length),
  schliessen: (t: string) => app.evaluate((_e, id) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.schliessen(id), t),
  popupAnzahl: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.popupAnzahl()),
});

test('Ein Tab im Hintergrund schaltet per window.open nicht den sichtbaren Kunden um', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const x = h(app);
    const hinten = await x.oeffneTab(K1_A1, `${server.basis}/zeige`);
    const vorne = await x.oeffneTab(K2_A1, `${server.basis}/zeige`);
    expect(await x.kunde()).toBe(K2);
    expect(await x.aktiv()).toBe(vorne);
    expect(await x.tabAnzahl()).toBe(2);

    // Der Tab im Hintergrund (Kunde 1) öffnet ein Fenster: neuer Tab entsteht, die Ansicht bleibt.
    await x.auswerten(hinten, "void window.open('/zeige','_blank')");
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(3);
    expect(await x.kunde()).toBe(K2);
    expect(await x.aktiv()).toBe(vorne);

    // Der Tab in Sicht darf dagegen umschalten.
    await x.auswerten(vorne, "void window.open('/zeige','_blank')");
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(4);
    expect(await x.aktiv()).not.toBe(vorne);
    expect(await x.kunde()).toBe(K2);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('window.open mit noopener/noreferrer öffnet einen Tab, kein eigenes Fenster', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const x = h(app);
    const tab = await x.oeffneTab(K1_A1, `${server.basis}/zeige`);
    await x.auswerten(tab, "void window.open('/zeige','_blank','noopener,noreferrer')");
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(2);
    expect(await x.popupAnzahl()).toBe(0);
    expect(await x.aktiv()).not.toBe(tab);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Erst leeres Fenster, dann Adresse (Office-Dokument in SharePoint): genau ein neuer Tab', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const x = h(app);
    for (const leer of ["''", "'about:blank'"]) {
      const tab = await x.oeffneTab(K1_A1, `${server.basis}/setze?w=eins`);
      const vorher = await x.tabAnzahl();
      // Bekommt die Seite kein Fenster zurück, öffnet sie die Adresse in einem zweiten Anlauf.
      const bekommen = await x.auswerten(
        tab,
        `(() => { const f = window.open(${leer}, '_blank'); if (f) f.location.href = '/zeige'; else window.open('/zeige', '_blank'); return f !== null; })()`,
      );
      expect(bekommen).toBe(true);
      const neu = await x.aktiv();
      expect(neu).not.toBe(tab);
      await expect.poll(() => x.auswerten(neu as string, 'document.body.innerText').catch(() => ''), { timeout: 5000 }).toContain('cookie:t=eins');
      expect(await x.tabAnzahl()).toBe(vorher + 1);
      expect(await x.popupAnzahl()).toBe(0);
      // Der Tab-Preload läuft auch hier (WebAuthn-Regeln), gibt der Seite aber nichts frei.
      expect(await x.auswerten(neu as string, 'PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()')).toBe(false);
      expect(await x.auswerten(neu as string, 'typeof require + typeof process')).toBe('undefinedundefined');
      // Der Tab überlebt das Schließen des öffnenden Tabs.
      await x.schliessen(tab);
      expect(await x.auswerten(neu as string, 'document.body.innerText')).toContain('cookie:t=eins');
    }
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Schließt die Seite ihr leeres Fenster wieder, verschwindet der Tab', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    const x = h(app);
    const tab = await x.oeffneTab(K1_A1, `${server.basis}/zeige`);
    await x.auswerten(tab, "void (window.f = window.open('', '_blank'))");
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(2);
    await x.auswerten(tab, 'window.f.close()');
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(1);
    expect(await x.aktiv()).toBe(tab);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Ein übernommener Tab bleibt nach einem Neustart erhalten', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  let { app } = await starteApp(userDataDir, { KB_TESTSEED: '1' });
  try {
    let x = h(app);
    const tab = await x.oeffneTab(K1_A1, `${server.basis}/zeige`);
    await x.auswerten(tab, "void (window.open('', '_blank').location.href = '/titel?t=Dokument')");
    await expect.poll(() => x.tabAnzahl(), { timeout: 5000 }).toBe(2);
    const neu = (await x.aktiv()) as string;
    await expect.poll(() => x.auswerten(neu, 'document.title').catch(() => ''), { timeout: 5000 }).toBe('Dokument');
    await app.close();
    ({ app } = await starteApp(userDataDir, { KB_TESTSEED: '1' }));
    x = h(app);
    expect(await x.tabAnzahl()).toBe(2);
    await expect.poll(() => x.auswerten(neu, 'document.title').catch(() => ''), { timeout: 5000 }).toBe('Dokument');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
