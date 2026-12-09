import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { starteApp } from './app';

test('App startet und das Fenster heißt Mandant-Tenant-Browser', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-e2e-'));
  const { app, fenster } = await starteApp(userDataDir);
  try {
    await fenster.waitForLoadState('load');
    expect(await fenster.title()).toBe('Mandant-Tenant-Browser');
  } finally {
    await app.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
