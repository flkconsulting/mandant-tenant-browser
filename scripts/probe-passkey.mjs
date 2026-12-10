import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Passkey-Probe (D-19): baut dist/ ohne WebAuthn-Ablehnung und startet den MTB aus dem Quellcode
// mit eigenem Datenordner, damit die Probe die Daten des installierten MTB nicht berührt.
// Läuft auf Mac und Windows; ein Paket entsteht nie (paket.mjs verweigert mit KB_PASSKEY_PROBE).
const env = { ...process.env, KB_PASSKEY_PROBE: '1' };
const lauf = (befehl, args) => {
  const r = spawnSync(befehl, args, { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

const datenBasis =
  process.platform === 'win32'
    ? (process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'))
    : join(homedir(), 'Library', 'Application Support');
const datenOrdner = join(datenBasis, 'MTB-Passkey-Probe');

lauf(process.execPath, ['scripts/build.mjs']);
console.log(`Passkey-Probe startet, Datenordner: ${datenOrdner}`);
const electron = createRequire(import.meta.url)('electron');
lauf(electron, ['.', `--user-data-dir=${datenOrdner}`]);
