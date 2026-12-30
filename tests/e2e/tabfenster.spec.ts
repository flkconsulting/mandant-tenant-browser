import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';
const K1_A2 = '00000000-0000-4000-8000-000000000012';
const K2 = '00000000-0000-4000-8000-000000000002';
const K2_A1 = '00000000-0000-4000-8000-000000000021';

const rufen = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args), { name, args }) as Promise<T>;

async function mitApp(lauf: (c: { app: ElectronApplication; fenster: Page; basis: string }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const c = await starteApp(dir, { KB_TESTSEED: '1' });
  try {
    await c.fenster.waitForSelector('.A');
    await lauf({ ...c, basis: server.basis });
  } finally {
    await c.app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const befehl = (f: Page, b: unknown): Promise<void> =>
  f.evaluate((x) => (window as unknown as { kb: { senden(y: unknown): Promise<void> } }).kb.senden(x), b);
const titel = (f: Page) => f.locator('.tab .tt');
const leisten = (app: ElectronApplication): Page[] => app.windows().filter((p) => p.url().endsWith('/renderer/tabfenster.html'));

/** Über das Rechtsklickmenü des Tabs; liefert die Leiste des neuen Fensters. */
async function herausloesen(app: ElectronApplication, fenster: Page, tabId: string): Promise<Page> {
  const vorher = leisten(app);
  await befehl(fenster, { art: 'tabMenue', tabId, x: 1, y: 1 });
  await rufen(app, 'menuePunktWaehlen', 'In eigenem Fenster öffnen');
  await expect.poll(() => leisten(app).length).toBe(vorher.length + 1);
  const leiste = leisten(app).find((p) => !vorher.includes(p))!;
  await expect(leiste.locator('#kunde')).not.toBeEmpty();
  return leiste;
}

test('Tab zieht ohne Neuladen in ein eigenes Fenster um und wieder zurück', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    const b = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Bb`);
    await rufen(app, 'auswerten', b, 'window.merker = 42');

    const leiste = await herausloesen(app, fenster, b);
    // Hauptfenster zeigt den anderen Tab; beide Seiten sind zugleich sichtbar.
    await expect(titel(fenster)).toHaveText(['Aa']);
    expect(await rufen(app, 'aktiverTabId')).toBe(a);
    expect(await rufen(app, 'auswerten', b, 'window.merker')).toBe(42);
    expect(await rufen(app, 'auswerten', b, 'document.visibilityState')).toBe('visible');
    await expect(leiste.locator('#kunde')).toHaveText('Testkunde Eins');
    await expect(leiste.locator('#anwender')).toHaveText('Anwender 1');
    await expect(leiste.locator('#url')).toHaveValue(`${basis}/titel?t=Bb`);
    expect(await rufen(app, 'eigenesFensterTitel', b)).toBe('Testkunde Eins · A1 · Bb');

    // Die Seite folgt der Fenstergröße.
    await rufen(app, 'eigenesFensterGroesse', b, 700, 500);
    await expect.poll(() => rufen(app, 'ansichtLage', b)).toEqual({ x: 0, y: 46, width: 700, height: 454 });

    await leiste.locator('#heim').click();
    await expect(titel(fenster)).toHaveText(['Aa', 'Bb']);
    expect(await rufen(app, 'aktiverTabId')).toBe(b);
    expect(await rufen(app, 'auswerten', b, 'window.merker')).toBe(42);
    expect(await rufen(app, 'eigeneFenster')).toEqual([]);
    await expect.poll(() => leisten(app).length).toBe(0);
  });
});

test('Leiste: Adresse, Zurück, Vor, Fehleingabe und Zoom wirken nur auf ihren Tab', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    const b = await rufen<string>(app, 'oeffneTab', K1_A2, `${basis}/titel?t=Bb`);
    const leiste = await herausloesen(app, fenster, b);
    const url = leiste.locator('#url');
    await url.fill(`${basis}/titel?t=Neu`);
    await url.press('Enter');
    await expect.poll(() => rufen(app, 'eigenesFensterTitel', b)).toBe('Testkunde Eins · A2 · Neu');
    await leiste.locator('#zurueck').click();
    await expect(url).toHaveValue(`${basis}/titel?t=Bb`);
    await leiste.locator('#vor').click();
    await expect(url).toHaveValue(`${basis}/titel?t=Neu`);

    await url.fill('ohne punkt');
    await url.press('Enter');
    await expect(leiste.locator('#hinweis')).toHaveText('Keine Adresse');
    await expect(fenster.locator('.hinweis')).toHaveCount(0);
    await expect(url).toHaveValue(`${basis}/titel?t=Neu`);

    await rufen(app, 'menueFokus', b);
    await rufen(app, 'appMenueKlick', 'zoomGroesser');
    await expect(leiste.locator('#zoom')).toHaveText('110 %');
    expect(await rufen(app, 'zoom', a)).toBe(1);
    await leiste.locator('#zoom').click();
    await expect(leiste.locator('#zoom')).toBeHidden();
    await expect(titel(fenster)).toHaveText(['Aa']);
  });
});

test('zwei Kunden nebeneinander: Fenster bleibt beim Kundenwechsel, Cookies bleiben getrennt', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/setze?w=eins`);
    const c = await rufen<string>(app, 'oeffneTab', K2_A1, `${basis}/setze?w=zwei`);
    const leiste = await herausloesen(app, fenster, a);
    await expect(leiste.locator('#kunde')).toHaveText('Testkunde Eins');
    expect(await rufen(app, 'aktiverKundeId')).toBe(K2);
    await leiste.locator('#url').fill(`${basis}/zeige`);
    await leiste.locator('#url').press('Enter');
    await expect.poll(() => rufen(app, 'auswerten', a, 'document.body.textContent')).toBe('cookie:t=eins');
    expect(await rufen(app, 'auswerten', c, 'document.cookie')).toBe('t=zwei');

    // Der Kunde des Fensters hat im Hauptfenster keinen weiteren Tab.
    await befehl(fenster, { art: 'kundeWaehlen', kundeId: K1 });
    await expect(titel(fenster)).toHaveCount(0);
    expect(await rufen(app, 'eigeneFenster')).toEqual([a]);
    // Schließen bringt den Tab zurück und zeigt ihn, weil sonst nichts zu sehen wäre.
    await rufen(app, 'eigenesFensterSchliessen', a);
    await expect(titel(fenster)).toHaveText(['Zeigeseite']);
    expect(await rufen(app, 'aktiverTabId')).toBe(a);
  });
});

test('kein Tab-Schlaf im eigenen Fenster; Ruhen und Löschen schließen es', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    const b = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Bb`);
    await rufen(app, 'tabWaehlen', a);
    // Ein schlafender Tab wird beim Herauslösen geladen.
    await rufen(app, 'schlafPruefen', 30, b, 60);
    expect(await rufen(app, 'istGeladen', b)).toBe(false);
    await herausloesen(app, fenster, b);
    expect(await rufen(app, 'istGeladen', b)).toBe(true);
    await rufen(app, 'schlafPruefen', 30, b, 60);
    expect(await rufen(app, 'istGeladen', b)).toBe(true);

    await befehl(fenster, { art: 'ruhenUmschalten', kundeId: K1 });
    await expect.poll(() => leisten(app).length).toBe(0);
    expect(await rufen(app, 'istGeladen', b)).toBe(false);
    await befehl(fenster, { art: 'ruhenUmschalten', kundeId: K1 });
    await expect(titel(fenster)).toHaveText(['Aa', 'Bb']);

    await herausloesen(app, fenster, b);
    await rufen(app, 'loeschen', 'kunde', K1);
    await expect.poll(() => leisten(app).length).toBe(0);
    expect(await rufen(app, 'eigeneFenster')).toEqual([]);
    expect(await rufen<unknown[]>(app, 'tabs')).toEqual([]);
  });
});

test('Link in neuem Tab landet im Hauptfenster; Cmd+W schließt nur das Fenster; Wegwerf-Tab geht auch', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Aa`);
    const b = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/titel?t=Bb`);
    const leiste = await herausloesen(app, fenster, b);
    await rufen(app, 'auswerten', b, `void window.open('${basis}/titel?t=Cc', '_blank')`);
    await expect(titel(fenster)).toHaveText(['Aa', 'Cc']);
    expect(await rufen(app, 'aktiverTabId')).toBe(a);
    await expect(leiste.locator('#hinweis')).toContainText('im Hauptfenster');

    await rufen(app, 'menueFokus', b);
    await rufen(app, 'appMenueKlick', 'tabSchliessen');
    await expect(titel(fenster)).toHaveText(['Aa', 'Bb', 'Cc']);
    expect(await rufen(app, 'aktiverTabId')).toBe(a);
    await rufen(app, 'menueFokus', null);

    const w = await rufen<string>(app, 'oeffneWegwerfTab', K1, `${basis}/titel?t=Ww`);
    const wl = await herausloesen(app, fenster, w);
    await expect(wl.locator('#kuerzel')).toHaveText('W');
    expect(await rufen(app, 'wegwerfAktiv')).toBeNull();
    await wl.locator('#heim').click();
    await expect.poll(() => rufen(app, 'wegwerfAktiv')).toBe(w);
  });
});

test('Einsetzen gilt für das zuletzt benutzte eigene Fenster, nur beim eigenen Anwender', async () => {
  await mitApp(async ({ app, fenster, basis }) => {
    const a = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/anmeldung`);
    const b = await rufen<string>(app, 'oeffneTab', K1_A1, `${basis}/anmeldung`);
    await befehl(fenster, { art: 'anmeldedatenSetzen', anwenderId: K1_A1, anmeldedaten: { anmeldename: 'erfunden', passwort: 'Testwert-1', seiten: [] } });
    await herausloesen(app, fenster, b);
    const wert = (id: string) => rufen(app, 'auswerten', id, "document.getElementById('name').value");
    for (const id of [a, b]) await rufen(app, 'auswerten', id, "document.getElementById('name').focus()");
    await rufen(app, 'tabFokus', b);
    await befehl(fenster, { art: 'anmeldungEinsetzen', anwenderId: K1_A1, aktion: 'name' });
    await expect.poll(() => wert(b)).toBe('erfunden');
    expect(await wert(a)).toBe('');
  });
});
