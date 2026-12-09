import { test, expect, type ElectronApplication } from '@playwright/test';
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

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

const partitionsOrdner = (userData: string) => path.join(userData, 'Partitions');
const ordnerVon = (userData: string, kundeId: string, anwenderId: string) =>
  path.join(partitionsOrdner(userData), `k-${kundeId}-a-${anwenderId}`);

/** Schließt die App (schreibt Zustand und Sitzungen) und startet sie mit demselben Datenordner neu. */
async function neustart(app: ElectronApplication, userData: string, umgebung: Record<string, string>) {
  await app.close();
  return (await starteApp(userData, umgebung)).app;
}

test('Anwender löschen: Cookie sofort weg, Ordner nach Neustart weg, Liste leer', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    const t1 = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/setze?w=geheim`);
    await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/setze?w=bleibt`);
    expect(await call<number>(app, 'cookieAnzahl', K1, K1_A1)).toBeGreaterThan(0);
    void t1;

    await call(app, 'loeschen', 'anwender', K1_A1);
    // Sofort: die Cookies der Partition sind weg, ohne Neustart.
    expect(await call<number>(app, 'cookieAnzahl', K1, K1_A1)).toBe(0);
    // Ein anderer Anwender ist unberührt.
    expect(await call<number>(app, 'cookieAnzahl', K1, K1_A2)).toBeGreaterThan(0);
    expect(await call<string[]>(app, 'ausstehend')).toHaveLength(1);

    app = await neustart(app, userDataDir, umgebung);
    expect(fs.existsSync(ordnerVon(userDataDir, K1, K1_A1))).toBe(false);
    expect(fs.existsSync(ordnerVon(userDataDir, K1, K1_A2))).toBe(true);
    expect(await call<string[]>(app, 'ausstehend')).toEqual([]);
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Kunde löschen: Ordner aller Anwender weg, Download-Ordner bleibt', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-dl-'));
  fs.writeFileSync(path.join(downloads, 'bleibt.txt'), 'x');
  const server = await starteTestserver();
  const umgebung = { KB_TESTSEED: '1' };
  let { app } = await starteApp(userDataDir, umgebung);
  try {
    await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/setze?w=a`);
    await call<string>(app, 'oeffneTab', K1_A2, `${server.basis}/setze?w=b`);
    await call<string>(app, 'oeffneTab', K2_A1, `${server.basis}/setze?w=c`);
    await call(app, 'downloadOrdnerSetzen', K1, downloads);

    await call(app, 'loeschen', 'kunde', K1);
    expect(await call<number>(app, 'cookieAnzahl', K1, K1_A1)).toBe(0);
    expect(await call<number>(app, 'cookieAnzahl', K1, K1_A2)).toBe(0);

    app = await neustart(app, userDataDir, umgebung);
    expect(fs.existsSync(ordnerVon(userDataDir, K1, K1_A1))).toBe(false);
    expect(fs.existsSync(ordnerVon(userDataDir, K1, K1_A2))).toBe(false);
    expect(fs.existsSync(ordnerVon(userDataDir, K2, K2_A1))).toBe(true);
    expect(await call<string[]>(app, 'ausstehend')).toEqual([]);
    expect(fs.readFileSync(path.join(downloads, 'bleibt.txt'), 'utf8')).toBe('x');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    fs.rmSync(downloads, { recursive: true, force: true });
  }
});
