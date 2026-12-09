import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';

type Hook = {
  oeffneTab(anwenderId: string, url: string): Promise<string>;
  oeffneWegwerfTab(kundeId: string, url: string): Promise<string>;
  auswerten(tabId: string, code: string): Promise<unknown>;
  exportNach(pfad: string): Promise<string | null>;
  importVon(pfad: string): Promise<string | null>;
  kundenNamen(): string[];
  hinweis(): string | null;
};
const hook = (app: ElectronApplication) => ({
  oeffneTab: (a: string, u: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneTab(p.a, p.u), { a, u }),
  oeffneWegwerfTab: (k: string, u: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.oeffneWegwerfTab(p.k, p.u), { k, u }),
  auswerten: (t: string, c: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.auswerten(p.t, p.c), { t, c }),
  exportNach: (pfad: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.exportNach(p), pfad),
  importVon: (pfad: string) => app.evaluate((_e, p) => (globalThis as unknown as { __kbTest: Hook }).__kbTest.importVon(p), pfad),
  kundenNamen: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.kundenNamen()),
  hinweis: () => app.evaluate(() => (globalThis as unknown as { __kbTest: Hook }).__kbTest.hinweis()),
});

test('Downloads landen im Ordner des Kunden (Anwender- und Wegwerf-Tab)', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-dl-'));
  const server = await starteTestserver();
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1', KB_TEST_DOWNLOADS: downloads });
  try {
    const h = hook(app);
    const ordner = path.join(downloads, 'Mandant-Tenant-Browser', 'Testkunde Eins');
    const t1 = await h.oeffneTab(K1_A1, `${server.basis}/zeige`);
    await h.auswerten(t1, "void (location.href='/datei.txt')");
    await expect.poll(() => fs.existsSync(path.join(ordner, 'datei.txt')), { timeout: 10_000 }).toBe(true);
    expect(fs.readFileSync(path.join(ordner, 'datei.txt'), 'utf8')).toBe('synthetischer Inhalt');

    const w = await h.oeffneWegwerfTab(K1, `${server.basis}/zeige`);
    await h.auswerten(w, "void (location.href='/datei.txt')");
    await expect.poll(() => fs.existsSync(path.join(ordner, 'datei (2).txt')), { timeout: 10_000 }).toBe(true);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    fs.rmSync(downloads, { recursive: true, force: true });
  }
});

test('Export und Import der Kundenliste (ohne native Dialoge)', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-dl-'));
  const datei = path.join(downloads, 'liste.json');
  const { app } = await starteApp(userDataDir, { KB_TESTSEED: '1', KB_TEST_DOWNLOADS: downloads });
  try {
    const h = hook(app);
    expect(await h.exportNach(datei)).toBeNull();
    const inhalt = fs.readFileSync(datei, 'utf8');
    expect(inhalt).toContain('Testkunde Eins');
    expect(inhalt).not.toMatch(/"(id|tabs|url|cookies)"/);

    // Gleiche Namen vorhanden: alles übersprungen.
    expect(await h.importVon(datei)).toContain('0 neu');
    expect(await h.kundenNamen()).toHaveLength(2);

    // Neuer Kunde aus Datei.
    const neu = JSON.stringify({ format: 'mandant-tenant-browser-liste', version: 1, kunden: [{ name: 'Importkunde', kuerzel: 'IK', farbe: '#112233', anwender: [{ name: 'Ina', kuerzel: 'IN', startAdressen: ['https://example.test/'] }] }] });
    fs.writeFileSync(datei, neu);
    expect(await h.importVon(datei)).toContain('1 neu');
    expect(await h.kundenNamen()).toContain('Importkunde');

    // Falsches Format: Meldung in der Oberfläche.
    fs.writeFileSync(datei, '{}');
    expect(await h.importVon(datei)).toBe('Keine Kundenliste des Mandant-Tenant-Browsers');
    expect(await h.hinweis()).toBe('Keine Kundenliste des Mandant-Tenant-Browsers');
  } finally {
    await app.close().catch(() => undefined);
    fs.rmSync(userDataDir, { recursive: true, force: true });
    fs.rmSync(downloads, { recursive: true, force: true });
  }
});
