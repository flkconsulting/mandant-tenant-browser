// Liest ein Chromium-NetLog (--log-net-log=<datei>) und listet die angefragten Hosts,
// getrennt nach Google-Domains und Rest. Ausgegeben werden nur Hostnamen (nie Pfad oder Query).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GOOGLE_LABEL = ['google', 'gstatic', 'googleapis', 'gvt1', 'doubleclick', 'googleusercontent'];

/** Hostname aus einer URL oder einem "host:port"-Wert; null, wenn nichts Brauchbares darin steht. */
export function hostVon(wert) {
  if (typeof wert !== 'string' || wert === '') return null;
  let host;
  if (wert.includes('://')) {
    try {
      host = new URL(wert).hostname;
    } catch {
      return null;
    }
  } else {
    host = wert.replace(/:\d+$/, '');
  }
  host = host.toLowerCase();
  return /^[a-z0-9.\-]+$|^\[[0-9a-f:.]+\]$/.test(host) ? host : null;
}

export function istGoogle(host) {
  return host.split('.').some((label) => GOOGLE_LABEL.includes(label));
}

/** Wertet ein NetLog-Objekt aus: sortierte, eindeutige Hosts in { google, rest }. */
export function auswerten(netlog) {
  const hosts = new Set();
  const events = Array.isArray(netlog?.events) ? netlog.events : [];
  for (const e of events) {
    const p = e?.params;
    if (!p) continue;
    for (const feld of [p.url, p.host, p.hostname]) {
      const h = hostVon(feld);
      if (h) hosts.add(h);
    }
  }
  const alle = [...hosts].sort();
  return { google: alle.filter(istGoogle), rest: alle.filter((h) => !istGoogle(h)) };
}

/**
 * Liest den Text eines NetLogs. Ein abgebrochener Mitschnitt endet ohne schließende Klammern (oft mitten in einem
 * Ereignis); dann wird bis zum letzten vollständigen Ereignis zurückgeschnitten. Wirft nur eine feste Meldung,
 * nie Text aus dem Log (er kann Cookies oder Tokens enthalten).
 */
export function lesenText(text) {
  try {
    return JSON.parse(text);
  } catch {
    // weiter mit der Wiederherstellung
  }
  // Erst den ganzen Text, dann jeweils bis hinter die vorletzte schließende Klammer zurück.
  let ende = text.length;
  for (let i = 0; i < 50 && ende > 0; i++) {
    try {
      return JSON.parse(text.slice(0, ende).replace(/,\s*$/, '') + ']}');
    } catch {
      ende = text.lastIndexOf('}', ende - 2) + 1;
    }
  }
  throw new Error('NetLog nicht lesbar.');
}

function main() {
  const datei = process.argv[2];
  if (!datei) {
    console.error('Aufruf: node scripts/netzmitschnitt.mjs <netlog.json>');
    process.exit(2);
  }
  let netlog;
  try {
    netlog = lesenText(readFileSync(datei, 'utf8'));
  } catch (e) {
    console.error(e instanceof Error && e.message === 'NetLog nicht lesbar.' ? e.message : 'NetLog konnte nicht gelesen werden.');
    process.exit(1);
  }
  const r = auswerten(netlog);
  console.log(`Google-Domains (${r.google.length}):`);
  for (const h of r.google) console.log(`  ${h}`);
  console.log(`Übrige Hosts (${r.rest.length}):`);
  for (const h of r.rest) console.log(`  ${h}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
