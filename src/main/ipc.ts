import { ipcMain, type WebContents } from 'electron';
import { MAX_URL } from '../shared/adresse';
import { MAX_ANMELDENAME, MAX_HOST, MAX_PASSWORT, MAX_SEITEN } from '../shared/anmeldedaten';
import { KANAL_ANMELDEDATEN, KANAL_ANMELDUNG_ZIEL, KANAL_BEFEHL, KANAL_BLASE, KANAL_TABFENSTER, MAX_SUCHTEXT, type BlasenBefehl, type Befehl, type MenueZiel, type TabfensterBefehl } from '../shared/api';
import type { Anmeldedaten } from '../shared/model';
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

/** Prüft Form und Längen vollständig (das Modell verwirft Überlanges sonst stillschweigend); gibt eine saubere Kopie zurück. */
function anmeldedatenPruefen(roh: unknown): Anmeldedaten | null {
  if (typeof roh !== 'object' || roh === null) return null;
  const o = roh as Record<string, unknown>;
  if (!istText(o.anmeldename, MAX_ANMELDENAME, true) || !istText(o.passwort, MAX_PASSWORT, true)) return null;
  // Eine Seite über der Grenze darf durch: Das Modell meldet „Höchstens 50 Seiten“.
  if (!Array.isArray(o.seiten) || o.seiten.length > MAX_SEITEN + 1) return null;
  const seiten: Anmeldedaten['seiten'] = [];
  for (const s of o.seiten) {
    if (typeof s !== 'object' || s === null) return null;
    const e = s as Record<string, unknown>;
    if (!istText(e.host, MAX_HOST, true) || !istText(e.passwort, MAX_PASSWORT, true)) return null;
    seiten.push({ host: e.host, passwort: e.passwort });
  }
  return { anmeldename: o.anmeldename, passwort: o.passwort, seiten };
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
    case 'anwenderAnlegen': {
      if (!id('kundeId') || !istText(o.name, 100) || !istText(o.kuerzel, 3)) return null;
      if (o.startAdresse !== undefined && !istText(o.startAdresse, MAX_URL, true)) return null;
      let daten: Anmeldedaten | undefined;
      if (o.anmeldedaten !== undefined) {
        const d = anmeldedatenPruefen(o.anmeldedaten);
        if (!d) return null;
        daten = d;
      }
      return {
        art: 'anwenderAnlegen',
        kundeId: o.kundeId as string,
        name: o.name,
        kuerzel: o.kuerzel,
        ...(o.startAdresse !== undefined ? { startAdresse: o.startAdresse as string } : {}),
        ...(daten ? { anmeldedaten: daten } : {}),
      };
    }
    case 'anmeldedatenSetzen': {
      const d = anmeldedatenPruefen(o.anmeldedaten);
      return id('anwenderId') && d ? { art: 'anmeldedatenSetzen', anwenderId: o.anwenderId as string, anmeldedaten: d } : null;
    }
    case 'anmeldungEinsetzen':
      return id('anwenderId') && (o.aktion === 'name' || o.aktion === 'passwort')
        ? { art: 'anmeldungEinsetzen', anwenderId: o.anwenderId as string, aktion: o.aktion }
        : null;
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
    case 'ladenAbbrechen':
      return id('tabId') ? ({ art: o.art, tabId: o.tabId } as Befehl) : null;
    case 'seitensuche':
      return istText(o.text, MAX_SUCHTEXT, true) && (o.richtung === 'neu' || o.richtung === 'weiter' || o.richtung === 'zurueck')
        ? { art: 'seitensuche', text: o.text, richtung: o.richtung }
        : null;
    case 'seitensucheBeenden':
      return { art: 'seitensucheBeenden' };
    case 'zoom':
      return id('tabId') && (o.richtung === 'groesser' || o.richtung === 'kleiner' || o.richtung === 'zuruecksetzen')
        ? { art: 'zoom', tabId: o.tabId as string, richtung: o.richtung }
        : null;
    case 'tabVerschieben':
      return id('tabId') && (o.vorTabId === null || id('vorTabId'))
        ? { art: 'tabVerschieben', tabId: o.tabId as string, vorTabId: o.vorTabId as string | null }
        : null;
    case 'tabMenue':
      return id('tabId') && istZahl(o.x) && istZahl(o.y) ? { art: 'tabMenue', tabId: o.tabId as string, x: o.x, y: o.y } : null;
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
    case 'downloadsUmschalten':
      return { art: 'downloadsUmschalten' };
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

/** Höchste Höhe, die die Blase melden darf (Pixel). */
const MAX_BLASENHOEHE = 2000;

/** Prüft einen Befehl der Download-Blase; null = verwerfen. Nur Download-Aktionen und Rückmeldungen der Blase. */
export function blasenBefehlPruefen(roh: unknown): BlasenBefehl | null {
  if (typeof roh !== 'object' || roh === null) return null;
  const o = roh as Record<string, unknown>;
  switch (o.art) {
    case 'downloadOeffnen':
    case 'downloadZeigen':
    case 'downloadAbbrechen':
      return istText(o.downloadId, 100) ? { art: o.art, downloadId: o.downloadId } : null;
    case 'downloadsAufraeumen':
      return { art: 'downloadsAufraeumen' };
    case 'blaseHoehe':
      return istZahl(o.hoehe) && o.hoehe >= 0 && o.hoehe <= MAX_BLASENHOEHE ? { art: 'blaseHoehe', hoehe: o.hoehe } : null;
    case 'blaseZeiger':
      return typeof o.drin === 'boolean' ? { art: 'blaseZeiger', drin: o.drin } : null;
    case 'blaseSchliessen':
      return { art: 'blaseSchliessen' };
    default:
      return null;
  }
}

export function tabfensterBefehlPruefen(roh: unknown): TabfensterBefehl | null {
  if (typeof roh !== 'object' || roh === null) return null;
  const o = roh as Record<string, unknown>;
  switch (o.art) {
    case 'zurueck':
    case 'vor':
    case 'neuLaden':
    case 'ladenAbbrechen':
    case 'zoomZuruecksetzen':
    case 'zurueckholen':
      return { art: o.art };
    case 'navigieren':
      return istText(o.eingabe, MAX_URL, true) ? { art: 'navigieren', eingabe: o.eingabe } : null;
    default:
      return null;
  }
}

/** Nur der Hauptframe der übergebenen Ansicht (Oberfläche oder Blase) ist ein zulässiger Absender. */
export function vonOberflaeche(
  event: { sender: unknown; senderFrame: unknown },
  ui: () => WebContents | null,
): boolean {
  const w = ui();
  return !!w && !w.isDestroyed() && event.sender === w && event.senderFrame === w.mainFrame;
}

/**
 * Registriert den Befehlskanal einmal. Nur die Oberfläche (Hauptframe des UI-Fensters) darf senden;
 * Tab-Renderer haben ipcRenderer in ihrer Preload-Welt und werden abgewiesen.
 */
export function ipcRegistrieren(ui: () => WebContents | null, ausfuehren: (b: Befehl) => void): void {
  ipcMain.handle(KANAL_BEFEHL, (event, roh: unknown) => {
    if (!vonOberflaeche(event, ui)) {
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

/** Kanal der Download-Blase; nur ihr Hauptframe darf senden, die Oberfläche und Tabs nicht. */
export function ipcBlaseRegistrieren(blase: () => WebContents | null, ausfuehren: (b: BlasenBefehl) => void): void {
  ipcMain.handle(KANAL_BLASE, (event, roh: unknown) => {
    if (!vonOberflaeche(event, blase)) {
      console.error('Blasen-Befehl verworfen: Absender nicht zugelassen.');
      return;
    }
    const befehl = blasenBefehlPruefen(roh);
    if (!befehl) {
      console.error('Blasen-Befehl verworfen: ungültig.');
      return;
    }
    try {
      ausfuehren(befehl);
    } catch (e) {
      console.error('Blasen-Befehl fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
    }
  });
}

/** Kanal der eigenen Tab-Fenster: Der Tab folgt aus der sendenden Leiste, nie aus dem Befehl. */
export function ipcTabfensterRegistrieren(leisten: () => Iterable<[string, WebContents]>, ausfuehren: (tabId: string, b: TabfensterBefehl) => void): void {
  ipcMain.handle(KANAL_TABFENSTER, (event, roh: unknown) => {
    const tabId = [...leisten()].find(([, wc]) => vonOberflaeche(event, () => wc))?.[0];
    if (!tabId) {
      console.error('Fenster-Befehl verworfen: Absender nicht zugelassen.');
      return;
    }
    const befehl = tabfensterBefehlPruefen(roh);
    if (!befehl) {
      console.error('Fenster-Befehl verworfen: ungültig.');
      return;
    }
    try {
      ausfuehren(tabId, befehl);
    } catch (e) {
      console.error('Fenster-Befehl fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
    }
  });
}

/** Gezielte Abfrage für den Dialog; `null` bei falschem Absender, ungültiger Anfrage oder unbekanntem Anwender. */
export function ipcAnfragenRegistrieren(
  ui: () => WebContents | null,
  h: { anmeldedatenLesen(anwenderId: string): Anmeldedaten | null; anmeldungZiel(anwenderId: string): Promise<string> },
): void {
  ipcMain.handle(KANAL_ANMELDEDATEN, (event, anwenderId: unknown) => {
    if (!vonOberflaeche(event, ui) || !istText(anwenderId, 100)) return null;
    try {
      return h.anmeldedatenLesen(anwenderId);
    } catch (e) {
      console.error('Anfrage fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
      return null;
    }
  });
  ipcMain.handle(KANAL_ANMELDUNG_ZIEL, async (event, anwenderId: unknown) => {
    if (!vonOberflaeche(event, ui) || !istText(anwenderId, 100)) return '';
    try {
      return await h.anmeldungZiel(anwenderId);
    } catch (e) {
      console.error('Anfrage fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
      return '';
    }
  });
}
