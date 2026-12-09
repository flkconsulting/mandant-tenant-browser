import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Lokaler Schritt: erst `npm run paket:mac -- --dir`, dann KB_PAKET_TEST=1 npx vitest run fuses.
const ausgabe = path.resolve(__dirname, '../../out');

function appPfad(): string {
  const ordner = readdirSync(ausgabe).filter((d) => d.startsWith('mac'));
  for (const o of ordner) {
    const app = path.join(ausgabe, o, 'Mandant-Tenant-Browser.app');
    if (existsSync(app)) return app;
  }
  throw new Error('Kein Mac-Paket in out/ gefunden: zuerst `npm run paket:mac -- --dir`');
}

describe.skipIf(!process.env.KB_PAKET_TEST)('Fuses im Paket', () => {
  const text = () =>
    execFileSync('npx', ['@electron/fuses', 'read', '--app', appPfad()], { encoding: 'utf8' });

  it('Cookie-Verschlüsselung ist an, RunAsNode aus', () => {
    const t = text();
    expect(t).toMatch(/EnableCookieEncryption is Enabled/);
    expect(t).toMatch(/RunAsNode is Disabled/);
  });

  it('übrige Fuses wie vorgesehen', () => {
    const t = text();
    expect(t).toMatch(/EnableNodeOptionsEnvironmentVariable is Disabled/);
    expect(t).toMatch(/EnableNodeCliInspectArguments is Disabled/);
    expect(t).toMatch(/OnlyLoadAppFromAsar is Enabled/);
    expect(t).toMatch(/EnableEmbeddedAsarIntegrityValidation is Enabled/);
  });
});
