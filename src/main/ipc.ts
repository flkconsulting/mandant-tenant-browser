import { ipcMain, type WebContents } from 'electron';
import { MAX_URL } from '../shared/adresse';
import { KANAL_BEFEHL, type Befehl } from '../shared/api';

const istText = (x: unknown, max: number, leerErlaubt = false): x is string =>
  typeof x === 'string' && x.length <= max && (leerErlaubt || x.length > 0);
const istZahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const istFarbe = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x);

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
    case 'favoritUmschalten':
      return id('tabId') ? { art: 'favoritUmschalten', tabId: o.tabId as string } : null;
    case 'favoritEntfernen':
      return id('anwenderId') && istText(o.url, 2048)
        ? { art: 'favoritEntfernen', anwenderId: o.anwenderId as string, url: o.url as string }
        : null;
    case 'anwenderLoeschen':
      return id('anwenderId') ? { art: 'anwenderLoeschen', anwenderId: o.anwenderId as string } : null;
    case 'seitenleisteUmschalten':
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
