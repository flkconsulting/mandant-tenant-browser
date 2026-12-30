import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1 = '00000000-0000-4000-8000-000000000001';
const K1_A1 = '00000000-0000-4000-8000-000000000011';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

test('PDF landet im Ordner des Kunden, überschreibt nichts; Speicherbericht nennt nur geladene Tabs', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-dl-'));
  const server = await starteTestserver();
  const { app } = await starteApp(ordner, { KB_TESTSEED: '1', KB_TEST_DOWNLOADS: downloads });
  const ziel = path.join(downloads, 'Mandant-Tenant-Browser', 'Testkunde Eins');
  const dateien = () => (fs.existsSync(ziel) ? fs.readdirSync(ziel).sort() : []);
  try {
    // Der Schrägstrich im Titel darf keinen Unterordner ergeben.
    await call(app, 'oeffneTab', K1_A1, `${server.basis}/titel?t=Vertrag%2F2026`);
    await call(app, 'appMenueKlick', 'alsPdf');
    await expect.poll(dateien).toEqual(['Vertrag-2026.pdf']);
    await expect.poll(() => call<{ status: string }[]>(app, 'downloads').then((d) => d.map((x) => x.status))).toEqual(['fertig']);
    expect(fs.readFileSync(path.join(ziel, 'Vertrag-2026.pdf')).subarray(0, 5).toString()).toBe('%PDF-');
    await call(app, 'appMenueKlick', 'alsPdf');
    await expect.poll(dateien).toEqual(['Vertrag-2026 (2).pdf', 'Vertrag-2026.pdf']);

    const bericht = await call<string>(app, 'speicherBericht');
    expect(bericht).toMatch(/^Testkunde Eins: \d+ MB\n {4}A1 · Vertrag\/2026: \d+ MB$/);
    await call(app, 'ruhenUmschalten', K1);
    expect(await call<string>(app, 'speicherBericht')).toBe('Kein Tab ist geladen.');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
    fs.rmSync(downloads, { recursive: true, force: true });
  }
});
