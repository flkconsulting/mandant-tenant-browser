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
  return { app, fenster: await oberflaeche(app) };
}

/**
 * Seite der Oberfläche. `firstWindow()` genügt nicht: Nach einem Neustart lädt der aktive Tab gleichzeitig
 * und kommt manchmal zuerst; der Test wartete dann in der Kundenseite.
 */
async function oberflaeche(app: ElectronApplication): Promise<Page> {
  const ende = Date.now() + 15_000;
  while (Date.now() < ende) {
    const seite = app.windows().find((p) => p.url().endsWith('/renderer/index.html'));
    if (seite) return seite;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('Oberfläche nicht gefunden');
}
