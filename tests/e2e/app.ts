import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import path from 'node:path';

const projektWurzel = path.resolve(__dirname, '..', '..');

export async function starteApp(
  userDataDir: string,
  umgebung: Record<string, string> = {},
): Promise<{ app: ElectronApplication; fenster: Page }> {
  const app = await electron.launch({
    args: [projektWurzel, `--user-data-dir=${userDataDir}`],
    env: { ...(process.env as Record<string, string>), KB_E2E_UNSICHTBAR: '1', ...umgebung },
  });
  const fenster = await app.firstWindow();
  return { app, fenster };
}
