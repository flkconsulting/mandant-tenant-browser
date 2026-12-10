import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Aufruf: node scripts/paket.mjs mac|win [electron-builder-Argumente]
// Baut zuerst dist/ und ruft dann electron-builder. Das Mac-Signatur-Zertifikat kommt
// nur aus KB_MAC_IDENTITY; ohne die Variable bricht der Mac-Build ab. Unsigniert wird nur
// mit --dir oder KB_UNSIGNIERT=1 gebaut (nur zum Testen). Danach prüft das Skript die Signatur.
const [plattform, ...rest] = process.argv.slice(2);
if (plattform !== 'mac' && plattform !== 'win') {
  console.error('Aufruf: node scripts/paket.mjs mac|win [Optionen]');
  process.exit(2);
}

const lauf = (befehl, args, env = process.env) => {
  const r = spawnSync(befehl, args, { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.KB_PASSKEY_PROBE) {
  console.error('KB_PASSKEY_PROBE ist gesetzt: Pakete nie ohne WebAuthn-Ablehnung bauen (D-19).');
  process.exit(2);
}

lauf(process.execPath, ['scripts/build.mjs']);

const args = [`--${plattform}`, '-c', 'electron-builder.yml'];
const env = { ...process.env };
let pruefeIdentitaet = null;
if (plattform === 'mac') {
  const identitaet = process.env.KB_MAC_IDENTITY?.trim();
  const nurVerzeichnis = rest.includes('--dir');
  if (identitaet) {
    // Fehlt die Identität im Schlüsselbund, soll der Build scheitern statt ad-hoc zu signieren.
    args.push(`-c.mac.identity=${identitaet}`, '-c.forceCodeSigning=true');
    pruefeIdentitaet = identitaet;
  } else if (nurVerzeichnis || process.env.KB_UNSIGNIERT === '1') {
    console.warn('KB_MAC_IDENTITY nicht gesetzt: Mac-Paket wird unsigniert gebaut (nur zum Testen).');
    args.push('-c.mac.identity=null');
    env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';
  } else {
    console.error(
      'KB_MAC_IDENTITY ist nicht gesetzt. Ohne Zertifikat wird kein Mac-Paket gebaut, ' +
        'weil gespeicherte Anmeldungen an die Signatur gebunden sind (docs/installation.md). ' +
        'Nur zum Testen: --dir oder KB_UNSIGNIERT=1.',
    );
    process.exit(2);
  }
}
const bin = createRequire(import.meta.url).resolve('electron-builder/cli.js');
lauf(process.execPath, [bin, ...args, ...rest], env);

if (pruefeIdentitaet && !rest.includes('--dir')) {
  const { readdirSync, existsSync } = await import('node:fs');
  const { join } = await import('node:path');
  const basis = 'out';
  const ordner = readdirSync(basis).filter((d) => d.startsWith('mac'));
  const app = ordner.map((o) => join(basis, o, 'Mandant-Tenant-Browser.app')).find((a) => existsSync(a));
  const r = spawnSync('codesign', ['-dv', '--verbose=2', app ?? ''], { encoding: 'utf8' });
  if (!app || !`${r.stderr}${r.stdout}`.includes(`Authority=${pruefeIdentitaet}`)) {
    console.error('Signatur-Prüfung fehlgeschlagen: Authority entspricht nicht KB_MAC_IDENTITY.');
    process.exit(1);
  }
}
