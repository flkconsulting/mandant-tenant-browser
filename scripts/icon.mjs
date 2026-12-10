import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

// Aufruf: npm run icon (nur auf dem Mac, wegen iconutil). Erzeugt aus build/icon.svg und
// build/icon-klein.svg (D-17) die Paket-Icons build/icon.icns, build/icon.ico und build/icon.png.
// Bis 32 px gilt die Kleinfassung (breiter Rand, nur „M“), ab 64 px die große Fassung.
const KLEIN_BIS = 32;
const quelle = (px) => fs.readFileSync(px <= KLEIN_BIS ? 'build/icon-klein.svg' : 'build/icon.svg', 'utf8');

const browser = await chromium.launch();
const seite = await browser.newPage({ deviceScaleFactor: 1 });
const cache = new Map();
async function png(px) {
  if (!cache.has(px)) {
    const svg = quelle(px).replace(/width="1024" height="1024"/, `width="${px}" height="${px}"`);
    await seite.setViewportSize({ width: px, height: px });
    await seite.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    cache.set(px, await seite.locator('svg').screenshot({ omitBackground: true }));
  }
  return cache.get(px);
}

// macOS: iconset mit Punktgrößen und @2x, dann iconutil.
const iconset = fs.mkdtempSync(path.join(os.tmpdir(), 'mtb-icon-')) + '/icon.iconset';
fs.mkdirSync(iconset);
for (const p of [16, 32, 128, 256, 512]) {
  fs.writeFileSync(`${iconset}/icon_${p}x${p}.png`, await png(p));
  fs.writeFileSync(`${iconset}/icon_${p}x${p}@2x.png`, await png(p * 2));
}
const r = spawnSync('iconutil', ['-c', 'icns', '-o', 'build/icon.icns', iconset], { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);
fs.rmSync(path.dirname(iconset), { recursive: true, force: true });

// Windows: ICO mit PNG-Einträgen (ab Windows Vista unterstützt); 256 px ist Pflicht.
const groessen = [16, 24, 32, 48, 64, 128, 256];
const bilder = [];
for (const p of groessen) bilder.push(await png(p));
const kopf = Buffer.alloc(6 + 16 * groessen.length);
kopf.writeUInt16LE(0, 0);
kopf.writeUInt16LE(1, 2);
kopf.writeUInt16LE(groessen.length, 4);
let versatz = kopf.length;
groessen.forEach((p, i) => {
  const e = 6 + 16 * i;
  kopf.writeUInt8(p === 256 ? 0 : p, e);
  kopf.writeUInt8(p === 256 ? 0 : p, e + 1);
  kopf.writeUInt16LE(1, e + 4);
  kopf.writeUInt16LE(32, e + 6);
  kopf.writeUInt32LE(bilder[i].length, e + 8);
  kopf.writeUInt32LE(versatz, e + 12);
  versatz += bilder[i].length;
});
fs.writeFileSync('build/icon.ico', Buffer.concat([kopf, ...bilder]));

fs.writeFileSync('build/icon.png', await png(1024));
await browser.close();
console.log('build/icon.icns, build/icon.ico, build/icon.png erzeugt');
