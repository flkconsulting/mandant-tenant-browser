import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';

const projektWurzel = path.resolve(__dirname, '..', '..');

test('Zweite Instanz mit demselben Datenordner beendet sich, die erste läuft weiter', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const { app, fenster } = await starteApp(userDataDir);
  try {
    const electronPfad = (await import('electron')).default as unknown as string;
    const zweite = spawn(electronPfad, [projektWurzel, `--user-data-dir=${userDataDir}`], {
      env: { ...process.env, KB_E2E_UNSICHTBAR: '1' },
      stdio: 'ignore',
    });
    const ergebnis = await new Promise<string>((ok) => {
      const timer = setTimeout(() => {
        zweite.kill('SIGKILL');
        ok('laeuft-noch');
      }, 15_000);
      zweite.once('exit', () => {
        clearTimeout(timer);
        ok('beendet');
      });
    });
    expect(ergebnis).toBe('beendet');
    // Die erste Instanz ist unberührt.
    expect(fenster.isClosed()).toBe(false);
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  } finally {
    await app.close().catch(() => undefined);
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
