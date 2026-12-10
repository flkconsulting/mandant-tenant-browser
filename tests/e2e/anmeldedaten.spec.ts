import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';
const K2_A1 = '00000000-0000-4000-8000-000000000021';

// Erfundene Werte.
const NAME = 'frank.beispiel';
const STANDARD = 'Testwert-1';
const SEITE = 'Testwert-2';

type Hook = Record<string, (...a: never[]) => unknown>;
const hook = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate((_e, a) => ((globalThis as unknown as { __kbTest: Record<string, (...x: unknown[]) => unknown> }).__kbTest[a.name](...a.args)) as never, {
    name,
    args,
  }) as Promise<T>;
void ({} as Hook);

type Lauf = { app: ElectronApplication; fenster: Page; basis: string; port: string };

async function senden(fenster: Page, befehl: unknown): Promise<void> {
  await fenster.evaluate((b) => (window as unknown as { kb: { senden(x: unknown): Promise<void> } }).kb.senden(b), befehl);
}
const datenSetzen = (fenster: Page, anwenderId: string, seiten: { host: string; passwort: string }[] = []) =>
  senden(fenster, { art: 'anmeldedatenSetzen', anwenderId, anmeldedaten: { anmeldename: NAME, passwort: STANDARD, seiten } });

/** Löst den Befehl aus und wartet auf die Meldung. */
async function einsetzen(l: Lauf, anwenderId: string, aktion: 'name' | 'passwort'): Promise<string> {
  await hook(l.app, 'hinweisLoeschen');
  await senden(l.fenster, { art: 'anmeldungEinsetzen', anwenderId, aktion });
  await expect.poll(() => hook<string | null>(l.app, 'hinweis'), { timeout: 5000 }).not.toBeNull();
  const h = await hook<string | null>(l.app, 'hinweis');
  expect(h).not.toContain(NAME);
  expect(h).not.toContain('Testwert');
  return h as string;
}

const wert = (l: Lauf, ziel: string, teil: string, id: string): Promise<string> =>
  hook<string>(l.app, 'rahmenAuswerten', ziel, teil, `document.getElementById('${id}').value`);
const fokus = (l: Lauf, ziel: string, teil: string, id: string): Promise<unknown> =>
  hook(l.app, 'rahmenAuswerten', ziel, teil, `document.getElementById('${id}').focus()`);
const leeren = (l: Lauf, ziel: string, teil: string): Promise<unknown> =>
  hook(l.app, 'rahmenAuswerten', ziel, teil, `document.querySelectorAll('input,textarea').forEach((e) => { e.value = ''; })`);
const aktivBlur = (l: Lauf, tab: string): Promise<unknown> => hook(l.app, 'rahmenAuswerten', tab, '', 'document.activeElement && document.activeElement.blur()');

async function mitApp(
  lauf: (l: Lauf) => Promise<void>,
  opts: { sichtbar?: boolean; dir?: string } = {},
): Promise<void> {
  const dir = opts.dir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app, fenster } = await starteApp(dir, { KB_TESTSEED: '1', ...(opts.sichtbar ? { KB_E2E_UNSICHTBAR: '0' } : {}) });
  try {
    await fenster.waitForSelector('.A');
    await lauf({ app, fenster, basis: server.basis, port: new URL(server.basis).port });
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const ID_PW = 'pw';

test('Passwort: nur ins Passwortfeld, Standard und Seiten-Passwort', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);

    await fokus(l, tab, '', ID_PW);
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Standard-Passwort).');
    expect(await wert(l, tab, '', 'pw')).toBe(STANDARD);

    // Seiten-Passwort für 127.0.0.1.
    await leeren(l, tab, '');
    await datenSetzen(l.fenster, K1_A1, [{ host: '127.0.0.1', passwort: SEITE }]);
    await fokus(l, tab, '', ID_PW);
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Seiten-Passwort für 127.0.0.1).');
    expect(await wert(l, tab, '', 'pw')).toBe(SEITE);

    // Nicht in Textfeld, sichtbar geschaltetes Passwortfeld, Textbereich oder ohne Fokus.
    await leeren(l, tab, '');
    const verbergen = 'Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.';
    for (const id of ['name', 'pwoffen', 'bereich']) {
      await fokus(l, tab, '', id);
      expect(await einsetzen(l, K1_A1, 'passwort')).toBe(verbergen);
      expect(await wert(l, tab, '', id)).toBe('');
    }
    await aktivBlur(l, tab);
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Kein Feld ausgewählt.');
    expect(await wert(l, tab, '', 'pw')).toBe('');
  });
});

test('Anmeldename: ins Textfeld, nicht ins Passwortfeld', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
    await fokus(l, tab, '', 'name');
    expect(await einsetzen(l, K1_A1, 'name')).toBe('Anmeldename eingesetzt.');
    expect(await wert(l, tab, '', 'name')).toBe(NAME);
    await fokus(l, tab, '', 'pw');
    expect(await einsetzen(l, K1_A1, 'name')).toBe('Anmeldename nicht in ein Passwortfeld.');
    expect(await wert(l, tab, '', 'pw')).toBe('');
    await fokus(l, tab, '', 'bereich');
    expect(await einsetzen(l, K1_A1, 'name')).toBe('Hier lässt sich kein Anmeldename einsetzen.');
    expect(await wert(l, tab, '', 'bereich')).toBe('');
  });
});

test('Nichts hinterlegt: leere Werte werden gemeldet, nichts eingesetzt', async () => {
  await mitApp(async (l) => {
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
    await fokus(l, tab, '', 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Nichts hinterlegt.');
    expect(await wert(l, tab, '', 'pw')).toBe('');
  });
});

test('Rahmen: Host des fokussierten Rahmens zählt, kein www (D-14)', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1, [
      { host: '127.0.0.1', passwort: 'Testwert-Haupt' },
      { host: 'localhost', passwort: SEITE },
    ]);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `http://localhost:${l.port}/rahmen`);
    // Beide Rahmen müssen geladen sein.
    await expect
      .poll(() => hook<boolean>(l.app, 'rahmenAuswerten', tab, `localhost:${l.port}/anmeldung`, 'document.readyState === "complete"').catch(() => false))
      .toBe(true);
    await expect
      .poll(() => hook<boolean>(l.app, 'rahmenAuswerten', tab, `www.localhost:${l.port}/anmeldung`, 'document.readyState === "complete"').catch(() => false))
      .toBe(true);

    await fokus(l, tab, `//localhost:${l.port}/anmeldung`, 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Seiten-Passwort für localhost).');
    expect(await wert(l, tab, `//localhost:${l.port}/anmeldung`, 'pw')).toBe(SEITE);

    // Rahmen mit eigenem Prozess (www.localhost): nichts eingesetzt, eigene Meldung, der Tab bleibt benutzbar.
    await fokus(l, tab, `//www.localhost:${l.port}/anmeldung`, 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('In diesem eingebetteten Bereich nicht möglich.');
    const zeile = await l.fenster.evaluate((id) => (window as unknown as { kb: { anmeldungZiel(i: string): Promise<string> } }).kb.anmeldungZiel(id), K1_A1);
    expect(zeile).toBe('In diesem eingebetteten Bereich nicht möglich.');
    expect(await wert(l, tab, `//www.localhost:${l.port}/anmeldung`, 'pw')).toBe('');
    // Danach funktioniert der Tab weiter: ins Feld des localhost-Rahmens (gleicher Prozess) einsetzen.
    await leeren(l, tab, `//localhost:${l.port}/anmeldung`);
    await fokus(l, tab, `//localhost:${l.port}/anmeldung`, 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Seiten-Passwort für localhost).');
    expect(await wert(l, tab, `//localhost:${l.port}/anmeldung`, 'pw')).toBe(SEITE);
  });
});

test('Rahmen: das Passwort der Hauptseite landet nie in einem Rahmen mit anderem Host', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1, [
      { host: 'www.localhost', passwort: 'Testwert-Haupt' },
      { host: 'localhost', passwort: SEITE },
    ]);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `http://www.localhost:${l.port}/rahmen`);
    for (const teil of [`//localhost:${l.port}/anmeldung`, `//www.localhost:${l.port}/anmeldung`]) {
      await expect.poll(() => hook<boolean>(l.app, 'rahmenAuswerten', tab, teil, 'document.readyState === "complete"').catch(() => false)).toBe(true);
    }
    // Rahmen mit anderem Host (localhost): entweder dessen eigenes Passwort oder Abbruch, nie das der Hauptseite.
    await fokus(l, tab, `//localhost:${l.port}/anmeldung`, 'pw');
    const meldung = await einsetzen(l, K1_A1, 'passwort');
    expect([ 'Passwort eingesetzt (Seiten-Passwort für localhost).', 'In diesem eingebetteten Bereich nicht möglich.' ]).toContain(meldung);
    const ausserhalb = await wert(l, tab, `//localhost:${l.port}/anmeldung`, 'pw').catch(() => '');
    expect(ausserhalb).not.toBe('Testwert-Haupt');
  });
});

test('Fremder Anwender und Wegwerf-Tab: nichts wird eingesetzt', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1);
    await datenSetzen(l.fenster, K2_A1);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
    await fokus(l, tab, '', 'pw');
    expect(await einsetzen(l, K2_A1, 'passwort')).toMatch(/^Der aktive Tab gehört zu .+\.$/);
    expect(await wert(l, tab, '', 'pw')).toBe('');

    const weg = await hook<string>(l.app, 'oeffneWegwerfTab', K1, `${l.basis}/anmeldung`);
    await fokus(l, weg, '', 'pw');
    await hook(l.app, 'hinweisLoeschen');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Im Wegwerf-Tab nicht möglich.');
    expect(await wert(l, weg, '', 'pw')).toBe('');
  });
});

test('Pop-up (D-13): Ziel ist das zuletzt benutzte Pop-up des eigenen Anwenders', async () => {
  await mitApp(
    async (l) => {
      await datenSetzen(l.fenster, K1_A1);
      await datenSetzen(l.fenster, K1_A2);
      const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
      await hook(l.app, 'rahmenAuswerten', tab, '', `void window.open('/anmeldung','p','width=400,height=300')`);
      await expect.poll(() => hook<number>(l.app, 'popupAnzahl'), { timeout: 5000 }).toBe(1);
      await expect
        .poll(() => hook<string>(l.app, 'rahmenAuswerten', 'popup:0', '', 'document.readyState').catch(() => ''), { timeout: 5000 })
        .toBe('complete');
      await hook(l.app, 'fensterFokus', 0);
      await fokus(l, 'popup:0', '', 'pw');
      await fokus(l, tab, '', 'pw');

      // Pop-up eines Tabs dieses Anwenders: Text landet im Pop-up, nicht im Tab.
      expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Standard-Passwort).');
      expect(await wert(l, 'popup:0', '', 'pw')).toBe(STANDARD);
      expect(await wert(l, tab, '', 'pw')).toBe('');

      // Pop-up gehört zu einem Tab eines anderen Anwenders: nichts eingesetzt.
      await leeren(l, 'popup:0', '');
      expect(await einsetzen(l, K1_A2, 'passwort')).toMatch(/^Der aktive Tab gehört zu .+\.$/);
      expect(await wert(l, 'popup:0', '', 'pw')).toBe('');

      // Klick in die Seitenleiste (Hauptfenster ohne Fokus in einem Tab): das Pop-up bleibt das Ziel (D-13).
      await l.fenster.locator('input.url').click(); // echter Klick in die Seitenleiste
      expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Standard-Passwort).');
      expect(await wert(l, 'popup:0', '', 'pw')).toBe(STANDARD);
      expect(await wert(l, tab, '', 'pw')).toBe('');

      // Fokus in den Inhalt eines Tabs: wieder gilt der aktive Tab.
      await leeren(l, 'popup:0', '');
      await hook(l.app, 'tabFokus', tab);
      await fokus(l, tab, '', 'pw');
      expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Standard-Passwort).');
      expect(await wert(l, tab, '', 'pw')).toBe(STANDARD);
      expect(await wert(l, 'popup:0', '', 'pw')).toBe('');
    },
    { sichtbar: true },
  );
});

test('Daten und Einsetzen überstehen einen Neustart; Zielzeile ohne Werte', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  try {
    let { app, fenster } = await starteApp(dir, { KB_TESTSEED: '1' });
    await fenster.waitForSelector('.A');
    await datenSetzen(fenster, K1_A1, [{ host: '127.0.0.1', passwort: SEITE }]);
    // Speichern abwarten, dann sauber beenden.
    await new Promise((r) => setTimeout(r, 1500));
    await app.close();

    ({ app, fenster } = await starteApp(dir, { KB_TESTSEED: '1' }));
    await fenster.waitForSelector('.A');
    const l: Lauf = { app, fenster, basis: server.basis, port: new URL(server.basis).port };
    const tab = await hook<string>(app, 'oeffneTab', K1_A1, `${server.basis}/anmeldung`);
    await fokus(l, tab, '', 'pw');
    const zeile = await fenster.evaluate((id) => (window as unknown as { kb: { anmeldungZiel(i: string): Promise<string> } }).kb.anmeldungZiel(id), K1_A1);
    expect(zeile).toBe('Ziel: Passwortfeld auf 127.0.0.1 · Seiten-Passwort');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Seiten-Passwort für 127.0.0.1).');
    expect(await wert(l, tab, '', 'pw')).toBe(SEITE);
    await app.close().catch(() => undefined);
  } finally {
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
