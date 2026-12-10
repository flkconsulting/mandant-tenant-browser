import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Zielversion aus dem installierten Electron ableiten (nicht fest verdrahten).
const electronPfad = createRequire(import.meta.url)('electron');
const chromeVersion = execFileSync(electronPfad, ['-e', 'console.log(process.versions.chrome)'], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
})
  .toString()
  .trim();
const chromeZiel = `chrome${chromeVersion.split('.')[0]}`;

await rm('dist', { recursive: true, force: true });
await mkdir('dist/renderer', { recursive: true });

const gemeinsam = { bundle: true, sourcemap: true, logLevel: 'info' };

await build({
  ...gemeinsam,
  entryPoints: ['src/main/main.ts'],
  outfile: 'dist/main.js',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
});

await build({
  ...gemeinsam,
  entryPoints: ['src/preload/preload.ts'],
  outfile: 'dist/preload.js',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
});

await build({
  ...gemeinsam,
  entryPoints: ['src/preload/tab-preload.ts'],
  outfile: 'dist/tab-preload.js',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
  // Passkey-Probe (D-19): nur beim Bauen mit KB_PASSKEY_PROBE=1 entfällt die WebAuthn-Ablehnung.
  define: { 'process.env.KB_PASSKEY_PROBE': JSON.stringify(process.env.KB_PASSKEY_PROBE ?? '') },
});

await build({
  ...gemeinsam,
  entryPoints: ['src/renderer/renderer.ts'],
  outfile: 'dist/renderer/renderer.js',
  platform: 'browser',
  format: 'iife',
  target: chromeZiel,
});

await cp('src/renderer/index.html', 'dist/renderer/index.html');
await cp('src/renderer/styles.css', 'dist/renderer/styles.css');
