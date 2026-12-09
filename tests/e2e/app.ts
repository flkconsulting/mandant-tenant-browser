import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import path from 'node:path';

const projektWurzel = path.resolve(__dirname, '..', '..');

export async function starteApp(userDataDir: string): Promise<{ app: ElectronApplication; fenster: Page }> {
  const app = await electron.launch({
    args: [projektWurzel, `--user-data-dir=${userDataDir}`],
  });
  const fenster = await app.firstWindow();
  return { app, fenster };
}
