import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Aufruf: node scripts/paket.mjs mac|win [electron-builder-Argumente]
// Baut zuerst dist/ und ruft dann electron-builder. Das Signatur-Zertifikat kommt
// nur aus KB_MAC_IDENTITY; ohne die Variable wird unsigniert gebaut.
const [plattform, ...rest] = process.argv.slice(2);
if (plattform !== 'mac' && plattform !== 'win') {
  console.error('Aufruf: node scripts/paket.mjs mac|win [Optionen]');
  process.exit(2);
}

const lauf = (befehl, args, env = process.env) => {
  const r = spawnSync(befehl, args, { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

lauf(process.execPath, ['scripts/build.mjs']);

const args = [`--${plattform}`, '-c', 'electron-builder.yml'];
const env = { ...process.env };
if (plattform === 'mac') {
  const identitaet = process.env.KB_MAC_IDENTITY?.trim();
  if (identitaet) {
    args.push(`-c.mac.identity=${identitaet}`);
  } else {
    console.warn('KB_MAC_IDENTITY nicht gesetzt: Mac-Paket wird unsigniert gebaut.');
    args.push('-c.mac.identity=null');
    env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';
  }
}
const bin = createRequire(import.meta.url).resolve('electron-builder/cli.js');
lauf(process.execPath, [bin, ...args, ...rest], env);
