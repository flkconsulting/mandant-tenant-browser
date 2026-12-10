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

test('Rahmen ohne eigene Adresse: Host aus der Herkunft, sonst nichts (D-16)', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1, [{ host: 'localhost', passwort: SEITE }]);
    const laden = async (tab: string, teil = 'about:srcdoc'): Promise<void> => {
      await expect.poll(() => hook<boolean>(l.app, 'rahmenAuswerten', tab, teil, '!!document.getElementById("pw")').catch(() => false)).toBe(true);
    };

    // srcdoc mit der Herkunft der Seite: deren Seiten-Passwort.
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `http://localhost:${l.port}/srcdoc`);
    await laden(tab);
    await fokus(l, tab, 'about:srcdoc', 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort eingesetzt (Seiten-Passwort für localhost).');
    expect(await wert(l, tab, 'about:srcdoc', 'pw')).toBe(SEITE);

    // data: bleibt im Prozess der Seite, hat aber eine undurchsichtige Herkunft: kein Passwort, auch nicht das Standard-Passwort.
    const tab2 = await hook<string>(l.app, 'oeffneTab', K1_A1, `http://localhost:${l.port}/srcdoc?art=data`);
    await laden(tab2, 'data:');
    await fokus(l, tab2, 'data:', 'pw');
    expect(await einsetzen(l, K1_A1, 'passwort')).toBe('Passwort hier nicht möglich: Herkunft des Bereichs nicht erkennbar.');
    const zeile = await l.fenster.evaluate((id) => (window as unknown as { kb: { anmeldungZiel(i: string): Promise<string> } }).kb.anmeldungZiel(id), K1_A1);
    expect(zeile).toBe('Ziel: Passwortfeld · Herkunft unbekannt, kein Passwort');
    expect(await wert(l, tab2, 'data:', 'pw')).toBe('');

    // Sandbox ohne allow-same-origin: ebenfalls nichts. Electron 45 legt solche Rahmen in einen eigenen Prozess, dann greift zuerst F-7.
    const tab3 = await hook<string>(l.app, 'oeffneTab', K1_A1, `http://localhost:${l.port}/srcdoc?art=sandbox`);
    await laden(tab3, 'about:srcdoc');
    await fokus(l, tab3, 'about:srcdoc', 'pw');
    expect(['Passwort hier nicht möglich: Herkunft des Bereichs nicht erkennbar.', 'In diesem eingebetteten Bereich nicht möglich.']).toContain(
      await einsetzen(l, K1_A1, 'passwort'),
    );
    expect(await wert(l, tab3, 'about:srcdoc', 'pw')).toBe('');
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

      // Pop-up gehört zu einem Tab eines anderen Anwenders: Rückfall auf den aktiven Tab (Spec 7.4.1), der A1 gehört -> Hinweis, nichts im Pop-up.
      await leeren(l, 'popup:0', '');
      expect(await einsetzen(l, K1_A2, 'passwort')).toMatch(/^Der aktive Tab gehört zu .+\.$/);
      expect(await wert(l, 'popup:0', '', 'pw')).toBe('');
      expect(await wert(l, tab, '', 'pw')).toBe('');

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

// ---------- Dialog ----------

const liste = (fenster: Page) => fenster.locator('.crow.on + .ulist');
const lesen = (fenster: Page, id: string) =>
  fenster.evaluate((i) => (window as unknown as { kb: { anmeldedatenLesen(x: string): Promise<{ anmeldename: string; passwort: string; seiten: { host: string; passwort: string }[] } | null> } }).kb.anmeldedatenLesen(i), id);
const oeffnen = async (fenster: Page, name = 'Anwender 1') => {
  await liste(fenster).getByRole('button', { name: `${name} ändern` }).click();
  return fenster.locator('#dlg-anwender');
};

test('Dialog: Reiter, Augen, Host-Normalisierung, ungültiger Host', async () => {
  await mitApp(async (l) => {
    const dlg = await oeffnen(l.fenster);
    await expect(dlg.getByRole('tab')).toHaveCount(2);
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    const pw = dlg.locator('input[name=passwort]');
    await expect(pw).toHaveAttribute('type', 'password');
    await dlg.locator('input[name=anmeldename]').fill(NAME);
    await pw.fill(STANDARD);
    await dlg.getByRole('button', { name: 'Standard-Passwort anzeigen' }).click();
    await expect(pw).toHaveAttribute('type', 'text');
    await dlg.getByRole('button', { name: 'Standard-Passwort verbergen' }).click();
    await expect(pw).toHaveAttribute('type', 'password');

    await dlg.getByRole('button', { name: 'Hinzufügen' }).click();
    await dlg.locator('input[name=host]').fill('a b');
    await dlg.locator('input[name=seitenpasswort]').fill(SEITE);
    await dlg.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('input[name=host]')).toHaveAttribute('aria-invalid', 'true');
    expect((await lesen(l.fenster, K1_A1))?.anmeldename).toBe('');

    await dlg.locator('input[name=host]').fill('HTTPS://Portal.Example.test:8443/x');
    await dlg.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(dlg).toBeHidden();
    await expect
      .poll(() => lesen(l.fenster, K1_A1))
      .toEqual({ anmeldename: NAME, passwort: STANDARD, seiten: [{ host: 'portal.example.test', passwort: SEITE }] });

    const dlg2 = await oeffnen(l.fenster);
    await expect(dlg2.getByRole('tab', { name: 'Anmeldedaten (2)' })).toBeVisible();
    await dlg2.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await expect(dlg2.locator('input[name=host]')).toHaveValue('portal.example.test');
    await expect(dlg2.locator('input[name=seitenpasswort]')).toHaveAttribute('type', 'password');
    await dlg2.getByRole('button', { name: 'Passwort für Seite 1 anzeigen' }).click();
    await expect(dlg2.locator('input[name=seitenpasswort]')).toHaveAttribute('type', 'text');
    // Doppelter Host ist ungültig; Entfernen löscht die Zeile.
    await dlg2.getByRole('button', { name: 'Hinzufügen' }).click();
    await dlg2.locator('input[name=host]').nth(1).fill('Portal.example.test');
    await dlg2.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(dlg2).toBeVisible();
    await dlg2.getByRole('button', { name: 'Seite 2 entfernen' }).click();
    await expect(dlg2.locator('input[name=host]')).toHaveCount(1);
    await dlg2.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  });
});

test('Dialog: Abbrechen ändert nichts; geleerte Felder; kein Passwort im Text', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1, [{ host: '127.0.0.1', passwort: SEITE }]);
    const dlg = await oeffnen(l.fenster);
    await dlg.getByLabel('Name', { exact: true }).fill('Soll nicht bleiben');
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await dlg.locator('input[name=anmeldename]').fill('anders');
    await dlg.locator('input[name=passwort]').fill('Testwert-9');
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    expect(await lesen(l.fenster, K1_A1)).toEqual({ anmeldename: NAME, passwort: STANDARD, seiten: [{ host: '127.0.0.1', passwort: SEITE }] });
    await expect(liste(l.fenster).locator('.urow').first().locator('.un')).toHaveText('Anwender 1');
    // Nach dem Schließen steht in den Feldern des Dialogs kein Wert mehr.
    const felder = () =>
      l.fenster.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLInputElement>('#dlg-anwender input[name=anmeldename], #dlg-anwender input[name=passwort], #dlg-anwender input[name=host], #dlg-anwender input[name=seitenpasswort]')).map((i) => ({ n: i.name, v: i.value, t: i.type })),
      );
    await expect(l.fenster.locator('#dlg-anwender')).toBeHidden();
    await expect.poll(felder).toEqual([
      { n: 'anmeldename', v: '', t: 'text' },
      { n: 'passwort', v: '', t: 'password' },
    ]);
    expect(await l.fenster.evaluate(() => document.body.innerText)).not.toContain('Testwert');

    // Anderer Anwender zeigt nichts vom vorherigen.
    const dlg2 = await oeffnen(l.fenster, 'Anwender 2');
    await dlg2.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await expect(dlg2.locator('input[name=anmeldename]')).toHaveValue('');
    await expect(dlg2.locator('input[name=passwort]')).toHaveValue('');
    await expect(dlg2.locator('input[name=host]')).toHaveCount(0);
    await dlg2.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    expect((await felder()).map((x) => x.v).join('')).toBe('');
  });
});

test('Dialog: nur Anwender-Reiter geändert sendet keine Anmeldedaten; Abfrage fehlgeschlagen sperrt den Reiter', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1);
    const dlg = await oeffnen(l.fenster);
    // Während der Dialog offen ist, ändern sich die Daten; ein Senden des Dialogs würde sie überschreiben.
    await senden(l.fenster, { art: 'anmeldedatenSetzen', anwenderId: K1_A1, anmeldedaten: { anmeldename: 'neu.beispiel', passwort: 'Testwert-3', seiten: [] } });
    await dlg.getByLabel('Name', { exact: true }).fill('Nur Name');
    await dlg.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(liste(l.fenster).locator('.urow').first().locator('.un')).toHaveText('Nur Name');
    await expect.poll(async () => (await lesen(l.fenster, K1_A1))?.anmeldename).toBe('neu.beispiel');

    // Abfrage liefert null: Reiter gesperrt.
    await l.app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('kb:anmeldedaten');
      ipcMain.handle('kb:anmeldedaten', () => null);
    });
    await l.fenster.evaluate(() => {
      const w = window as unknown as { __s: { kunden: { anwender: { id: string; anmeldung: unknown }[] }[] } | null; kb: { beiStand(f: (s: never) => void): void } };
      w.__s = null;
      w.kb.beiStand(((s: never) => (w.__s = s)) as never);
    });
    const dlg2 = await oeffnen(l.fenster, 'Nur Name');
    await dlg2.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await expect(dlg2.getByText('Anmeldedaten konnten nicht geladen werden.')).toBeVisible();
    await expect(dlg2.locator('input[name=anmeldename]')).toBeDisabled();
    await dlg2.getByRole('tab', { name: 'Anwender', exact: true }).click();
    await dlg2.getByLabel('Name', { exact: true }).fill('Wieder');
    await dlg2.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(liste(l.fenster).locator('.urow').first().locator('.un')).toHaveText('Wieder');
    await expect.poll(() => l.fenster.evaluate(() => JSON.stringify((window as unknown as { __s: { kunden: { anwender: { id: string; anmeldung: unknown }[] }[] } | null }).__s?.kunden[0].anwender[0].anmeldung))).toBe(
      JSON.stringify({ name: true, passwort: true, seiten: 0 }),
    );
  });
});

test('Dialog: Anwender anlegen mit Anmeldedaten', async () => {
  await mitApp(async (l) => {
    await l.fenster.locator('.urow.add').click();
    const dlg = l.fenster.locator('#dlg-anwender');
    await dlg.getByLabel('Name', { exact: true }).fill('Neu Mit Daten');
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await dlg.locator('input[name=anmeldename]').fill(NAME);
    await dlg.locator('input[name=passwort]').fill(STANDARD);
    await dlg.getByRole('button', { name: 'Anwender anlegen', exact: true }).click();
    await expect(liste(l.fenster).locator('.urow', { hasText: 'Neu Mit Daten' })).toBeVisible();
    await liste(l.fenster).locator('.urow', { hasText: 'Neu Mit Daten' }).getByRole('button', { name: /ändern$/ }).click();
    await expect(dlg.getByRole('tab', { name: 'Anmeldedaten (1)' })).toBeVisible();
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await expect(dlg.locator('input[name=anmeldename]')).toHaveValue(NAME);
    await expect(dlg.locator('input[name=passwort]')).toHaveValue(STANDARD);
  });
});

test('Dialog: Beschriftungen eindeutig; ungültiger Name wechselt zurück; Host-Länge', async () => {
  await mitApp(async (l) => {
    const dlg = await oeffnen(l.fenster);
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await dlg.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(dlg.locator('input[name=host]')).toHaveAttribute('maxlength', '2048');
    // Eindeutige Beschriftungen.
    await expect(dlg.getByLabel('Anmeldename', { exact: true })).toHaveCount(1);
    await expect(dlg.getByLabel('Standard-Passwort', { exact: true })).toHaveCount(1);
    await expect(dlg.getByLabel('Name', { exact: true })).toHaveCount(1);
    // Name leeren, im Reiter Anmeldedaten speichern: Dialog bleibt offen, Reiter Anwender sichtbar.
    await dlg.getByRole('tab', { name: 'Anwender', exact: true }).click();
    await dlg.getByLabel('Name', { exact: true }).fill('');
    await dlg.getByRole('tab', { name: /^Anmeldedaten/ }).click();
    await dlg.locator('input[name=host]').fill('portal.example.test');
    await dlg.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(dlg).toBeVisible();
    await expect(dlg.getByLabel('Name', { exact: true })).toBeVisible();
    await expect(dlg.getByRole('tab', { name: 'Anwender', exact: true })).toHaveAttribute('aria-selected', 'true');
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  });
});

// ---------- Schlüssel-Knopf und Aufklapper ----------

const schluessel = (fenster: Page, name = 'Anwender 1') => liste(fenster).getByRole('button', { name: `Anmeldedaten von ${name}`, exact: true });

test('Schlüssel: ohne Daten nur „Anmeldedaten hinterlegen …“, öffnet den Dialog mit Fokus im Anmeldenamen', async () => {
  await mitApp(async (l) => {
    await expect(schluessel(l.fenster)).toHaveCount(1);
    await expect(liste(l.fenster).locator('.urow.w .key')).toHaveCount(0);
    await expect(schluessel(l.fenster)).not.toHaveClass(/hat/);
    await schluessel(l.fenster).click();
    const auf = l.fenster.locator('.aufkl');
    await expect(auf).toHaveCount(1);
    await expect(auf.getByRole('button')).toHaveText(['Anmeldedaten hinterlegen …']);
    await auf.getByRole('button', { name: 'Anmeldedaten hinterlegen …' }).click();
    const dlg = l.fenster.locator('#dlg-anwender');
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('tab', { name: /^Anmeldedaten/ })).toHaveAttribute('aria-selected', 'true');
    await expect(dlg.locator('input[name=anmeldename]')).toBeFocused();
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  });
});

test('Schlüssel: mit Daten Einträge, Zielzeile, Einsetzen mit Meldung; bleibt über Stand-Updates offen', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1, [{ host: '127.0.0.1', passwort: SEITE }]);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
    await fokus(l, tab, '', ID_PW);
    await expect(schluessel(l.fenster)).toHaveClass(/hat/);
    await schluessel(l.fenster).click();
    const auf = l.fenster.locator('.aufkl');
    await expect(auf.getByRole('button')).toHaveText(['Anmeldename einsetzen', 'Passwort einsetzen']);
    await expect(auf.locator('.ziel')).toHaveText('Ziel: Passwortfeld auf 127.0.0.1 · Seiten-Passwort');
    // Ein Stand-Update schließt den Aufklapper nicht.
    await senden(l.fenster, { art: 'seitenleisteUmschalten' });
    await senden(l.fenster, { art: 'seitenleisteUmschalten' });
    await expect(auf).toHaveCount(1);
    await hook(l.app, 'hinweisLoeschen');
    await auf.getByRole('button', { name: 'Passwort einsetzen' }).click();
    await expect(l.fenster.locator('.hinweis')).toHaveText(/Passwort eingesetzt \(Seiten-Passwort für 127\.0\.0\.1\)\./);
    expect(await wert(l, tab, '', 'pw')).toBe(SEITE);
    expect(await l.fenster.evaluate(() => document.body.innerText)).not.toContain('Testwert');
    // Klick außerhalb schließt.
    await l.fenster.locator('input.url').click();
    await expect(l.fenster.locator('.aufkl')).toHaveCount(0);
  });
});

test('Schlüssel: Anwender ohne aktiven Tab bekommt die Meldung „Der aktive Tab gehört zu …“', async () => {
  await mitApp(async (l) => {
    await datenSetzen(l.fenster, K1_A1);
    await datenSetzen(l.fenster, K1_A2);
    const tab = await hook<string>(l.app, 'oeffneTab', K1_A1, `${l.basis}/anmeldung`);
    await fokus(l, tab, '', ID_PW);
    await schluessel(l.fenster, 'Anwender 2').click();
    await l.fenster.locator('.aufkl').getByRole('button', { name: 'Passwort einsetzen' }).click();
    await expect(l.fenster.locator('.hinweis span')).toHaveText(/^Der aktive Tab gehört zu .+\.$/);
    expect(await wert(l, tab, '', 'pw')).toBe('');
  });
});

test('Schlüssel: Reiter gesperrt (Abfrage fehlgeschlagen) – Fokus bleibt im Dialog', async () => {
  await mitApp(async (l) => {
    await l.app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('kb:anmeldedaten');
      ipcMain.handle('kb:anmeldedaten', () => null);
    });
    await schluessel(l.fenster).click();
    await l.fenster.locator('.aufkl').getByRole('button', { name: 'Anmeldedaten hinterlegen …' }).click();
    const dlg = l.fenster.locator('#dlg-anwender');
    await expect(dlg.locator('input[name=anmeldename]')).toBeDisabled();
    await expect.poll(() => l.fenster.evaluate(() => !!document.activeElement?.closest('#dlg-anwender') && document.activeElement !== document.querySelector('#dlg-anwender'))).toBe(true);
    await expect.poll(() => l.fenster.evaluate(() => (document.activeElement as HTMLInputElement | null)?.disabled ?? true)).toBe(false);
    await dlg.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  });
});
