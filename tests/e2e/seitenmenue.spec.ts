import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';
import { starteTestserver } from './testserver';

const K1_A1 = '00000000-0000-4000-8000-000000000011';

const call = <T>(app: ElectronApplication, name: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(
    (_e, p) => ((globalThis as unknown as { __kbTest: Record<string, (...a: unknown[]) => unknown> }).__kbTest[p.name](...p.args)) as T,
    { name, args },
  ) as Promise<T>;

test('Rechtsklick in der Seite: Link öffnet in derselben Partition, Feld bietet Bearbeiten, Fläche Navigation', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const server = await starteTestserver();
  const { app } = await starteApp(ordner, { KB_TESTSEED: '1' });
  const punkte = () => expect.poll(() => call<string[]>(app, 'menuePunkte'));
  try {
    await call(app, 'oeffneTab', K1_A1, `${server.basis}/setze?w=meins`);
    const t = await call<string>(app, 'oeffneTab', K1_A1, `${server.basis}/link`);
    await call(app, 'rechtsklick', t, 60, 70);
    await punkte().toEqual(['Ausschneiden', 'Kopieren', 'Einfügen', 'Alles auswählen']);
    await call(app, 'rechtsklick', t, 300, 300);
    await punkte().toEqual(['Zurück', 'Vor', 'Neu laden', 'Als PDF sichern']);
    await call(app, 'rechtsklick', t, 10, 10);
    // Am Mac markiert der Rechtsklick das Wort mit; dann folgt noch „Kopieren“.
    await expect.poll(async () => (await call<string[]>(app, 'menuePunkte')).slice(0, 2)).toEqual(['Link in neuem Tab öffnen', 'Link-Adresse kopieren']);
    await call(app, 'menuePunktWaehlen', 'Link in neuem Tab öffnen');
    const neu = (await call<string | null>(app, 'aktiverTabId')) as string;
    expect(neu).not.toBe(t);
    await expect.poll(() => call<string>(app, 'auswerten', neu, 'document.body.textContent').catch(() => '')).toContain('t=meins');
  } finally {
    await app.close().catch(() => undefined);
    await server.stop();
    fs.rmSync(ordner, { recursive: true, force: true });
  }
});
