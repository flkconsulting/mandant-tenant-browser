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
});

await build({
  ...gemeinsam,
  entryPoints: ['src/preload/blase-preload.ts'],
  outfile: 'dist/blase-preload.js',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
});

await build({
  ...gemeinsam,
  entryPoints: ['src/preload/tabfenster-preload.ts'],
  outfile: 'dist/tabfenster-preload.js',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
});

await build({
  ...gemeinsam,
  entryPoints: ['src/renderer/tabfenster.ts'],
  outfile: 'dist/renderer/tabfenster.js',
  platform: 'browser',
  format: 'iife',
  target: chromeZiel,
});

await build({
  ...gemeinsam,
  entryPoints: ['src/renderer/blase.ts'],
  outfile: 'dist/renderer/blase.js',
  platform: 'browser',
  format: 'iife',
  target: chromeZiel,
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
await cp('src/renderer/tabfenster.html', 'dist/renderer/tabfenster.html');
await cp('src/renderer/tabfenster.css', 'dist/renderer/tabfenster.css');
await cp('src/renderer/blase.html', 'dist/renderer/blase.html');
await cp('src/renderer/blase.css', 'dist/renderer/blase.css');
