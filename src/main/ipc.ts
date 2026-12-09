import { ipcMain, type WebContents } from 'electron';
import { MAX_URL } from '../shared/adresse';
import { KANAL_BEFEHL, type Befehl, type MenueZiel } from '../shared/api';
import { MAX_ORDNERNAME, MAX_TITEL } from './model';


const istText = (x: unknown, max: number, leerErlaubt = false): x is string =>
  typeof x === 'string' && x.length <= max && (leerErlaubt || x.length > 0);
const istZahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const istFarbe = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x);

const istOrdner = (x: unknown): x is string | null => x === null || istText(x, MAX_ORDNERNAME, true);

function menueZielPruefen(roh: unknown): MenueZiel | null {
  if (typeof roh !== 'object' || roh === null) return null;
  const z = roh as Record<string, unknown>;
  switch (z.art) {
    case 'favorit':
      return istText(z.url, MAX_URL) ? { art: 'favorit', url: z.url } : null;
    case 'ordner':
    case 'ordnerOeffnen':
      return istText(z.name, MAX_ORDNERNAME, true) ? { art: z.art, name: z.name } : null;
    case 'leiste':
      return { art: 'leiste' };
    default:
      return null;
  }
}

/** Prüft einen Befehl aus dem Renderer auf Art und Feldtypen; null = verwerfen. */
export function befehlPruefen(roh: unknown): Befehl | null {
  if (typeof roh !== 'object' || roh === null) return null;
  const o = roh as Record<string, unknown>;
  const id = (k: string): boolean => istText(o[k], 100);
  switch (o.art) {
    case 'kundeAnlegen':
      if (!istText(o.name, 100) || !istFarbe(o.farbe)) return null;
      if (o.kuerzel !== undefined && !istText(o.kuerzel, 3)) return null;
      return { art: 'kundeAnlegen', name: o.name, farbe: o.farbe, ...(o.kuerzel !== undefined ? { kuerzel: o.kuerzel as string } : {}) };
    case 'anwenderAnlegen':
      if (!id('kundeId') || !istText(o.name, 100) || !istText(o.kuerzel, 3)) return null;
      if (o.startAdresse !== undefined && !istText(o.startAdresse, MAX_URL, true)) return null;
      return {
        art: 'anwenderAnlegen',
        kundeId: o.kundeId as string,
        name: o.name,
        kuerzel: o.kuerzel,
        ...(o.startAdresse !== undefined ? { startAdresse: o.startAdresse as string } : {}),
      };
    case 'kundeWaehlen':
    case 'ruhenUmschalten':
    case 'kundeLoeschen':
      return id('kundeId') ? ({ art: o.art, kundeId: o.kundeId } as Befehl) : null;
    case 'tabOeffnen':
      return id('anwenderId') && id('kundeId')
        ? { art: 'tabOeffnen', anwenderId: o.anwenderId as string, kundeId: o.kundeId as string }
        : null;
    case 'tabWaehlen':
    case 'tabSchliessen':
    case 'zurueck':
    case 'vor':
    case 'neuLaden':
      return id('tabId') ? ({ art: o.art, tabId: o.tabId } as Befehl) : null;
    case 'navigieren':
      return id('tabId') && istText(o.eingabe, MAX_URL, true)
        ? { art: 'navigieren', tabId: o.tabId as string, eingabe: o.eingabe as string }
        : null;
    case 'anwenderAendern':
      if (!id('anwenderId') || !istText(o.name, 100) || !istText(o.kuerzel, 3) || !istText(o.startAdresse, MAX_URL, true)) return null;
      return { art: 'anwenderAendern', anwenderId: o.anwenderId as string, name: o.name, kuerzel: o.kuerzel, startAdresse: o.startAdresse };
    case 'kundeAendern':
      if (!id('kundeId') || !istText(o.name, 100) || !istText(o.kuerzel, 3) || !istFarbe(o.farbe)) return null;
      if (o.downloadOrdner !== undefined && o.downloadOrdner !== '') return null;
      return {
        art: 'kundeAendern',
        kundeId: o.kundeId as string,
        name: o.name,
        kuerzel: o.kuerzel,
        farbe: o.farbe,
        ...(o.downloadOrdner === '' ? { downloadOrdner: '' as const } : {}),
      };
    case 'downloadOrdnerWaehlen':
      return id('kundeId') ? { art: 'downloadOrdnerWaehlen', kundeId: o.kundeId as string } : null;
    case 'favoritSetzen':
      // Die Adresse stammt aus dem Tab-Zustand des Hauptprozesses, nicht aus dem Befehl.
      return id('tabId') && istText(o.titel, MAX_TITEL, true) && istOrdner(o.ordner)
        ? { art: 'favoritSetzen', tabId: o.tabId as string, titel: o.titel, ordner: o.ordner }
        : null;
    case 'favoritUmbenennen':
      return id('anwenderId') && istText(o.url, MAX_URL) && istText(o.titel, MAX_TITEL, true)
        ? { art: 'favoritUmbenennen', anwenderId: o.anwenderId as string, url: o.url as string, titel: o.titel as string }
        : null;
    case 'favoritVerschieben':
      return id('anwenderId') && istText(o.url, MAX_URL) && istOrdner(o.ordner)
        ? { art: 'favoritVerschieben', anwenderId: o.anwenderId as string, url: o.url as string, ordner: o.ordner }
        : null;
    case 'ordnerAnlegen':
    case 'ordnerEntfernen':
      return id('anwenderId') && istText(o.name, MAX_ORDNERNAME, true)
        ? ({ art: o.art, anwenderId: o.anwenderId, name: o.name } as Befehl)
        : null;
    case 'ordnerUmbenennen':
      return id('anwenderId') && istText(o.alt, MAX_ORDNERNAME, true) && istText(o.neu, MAX_ORDNERNAME, true)
        ? { art: 'ordnerUmbenennen', anwenderId: o.anwenderId as string, alt: o.alt as string, neu: o.neu as string }
        : null;
    case 'favoritenMenue': {
      const ziel = menueZielPruefen(o.ziel);
      return id('anwenderId') && ziel && istZahl(o.x) && istZahl(o.y)
        ? { art: 'favoritenMenue', anwenderId: o.anwenderId as string, ziel, x: o.x, y: o.y }
        : null;
    }
    case 'favoritEntfernen':
      return id('anwenderId') && istText(o.url, 2048)
        ? { art: 'favoritEntfernen', anwenderId: o.anwenderId as string, url: o.url as string }
        : null;
    case 'anwenderLoeschen':
      return id('anwenderId') ? { art: 'anwenderLoeschen', anwenderId: o.anwenderId as string } : null;
    case 'seitenleisteUmschalten':
    case 'favoritenleisteUmschalten':
    case 'exportieren':
    case 'importieren':
      return { art: o.art };
    case 'seitenBereich':
      return istZahl(o.x) && istZahl(o.y) && istZahl(o.width) && istZahl(o.height)
        ? { art: 'seitenBereich', x: o.x, y: o.y, width: o.width, height: o.height }
        : null;
    default:
      return null;
  }
}

/**
 * Registriert den Befehlskanal einmal. Nur die Oberfläche (Hauptframe des UI-Fensters) darf senden;
 * Tab-Renderer haben ipcRenderer in ihrer Preload-Welt und werden abgewiesen.
 */
export function ipcRegistrieren(ui: () => WebContents | null, ausfuehren: (b: Befehl) => void): void {
  ipcMain.handle(KANAL_BEFEHL, (event, roh: unknown) => {
    const w = ui();
    if (!w || w.isDestroyed() || event.sender !== w || event.senderFrame !== w.mainFrame) {
      console.error('Befehl verworfen: Absender nicht zugelassen.');
      return;
    }
    const befehl = befehlPruefen(roh);
    if (!befehl) {
      console.error('Befehl verworfen: ungültig.');
      return;
    }
    try {
      ausfuehren(befehl);
    } catch (e) {
      // Nur die Fehlerklasse: Meldungen können IDs oder Adressen enthalten.
      console.error('Befehl fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
    }
  });
}
