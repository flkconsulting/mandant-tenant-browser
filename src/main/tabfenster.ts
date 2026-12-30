import { BrowserWindow, type Rectangle, type WebContents } from 'electron';
import path from 'node:path';
import { KANAL_TABFENSTER_STAND, type TabfensterStand } from '../shared/api';
import { popupTitel } from './popup';
import { unsichtbarModus } from './unsichtbar';

const LEISTE = 46;
const HINWEIS = 34;

/** Fläche der Seite unter der Leiste; mit Hinweis ist die Leiste eine Zeile höher. */
export function seitenFlaeche(breite: number, hoehe: number, mitHinweis: boolean): Rectangle {
  const y = LEISTE + (mitHinweis ? HINWEIS : 0);
  return { x: 0, y, width: breite, height: Math.max(0, hoehe - y) };
}

export interface Tabfenster {
  fenster: BrowserWindow;
  /** WebContents der Leiste, nicht der Kundenseite. */
  leiste: WebContents;
  flaeche(): Rectangle;
  aktualisieren(s: TabfensterStand, titel: string): void;
  nachVorn(): void;
}

/** Eigenes Fenster eines Tabs: lokale Leiste mit eigenem Preload; die Seite hängt der TabManager darunter ein. */
export function tabfensterErzeugen(neben: Rectangle, farbe: string, beiFlaeche: (r: Rectangle) => void): Tabfenster {
  const fenster = new BrowserWindow({
    show: !unsichtbarModus(),
    x: neben.x + 40,
    y: neben.y + 40,
    width: neben.width,
    height: neben.height,
    minWidth: 480,
    minHeight: 300,
    backgroundColor: farbe,
    webPreferences: {
      preload: path.join(__dirname, 'tabfenster-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: false,
      backgroundThrottling: !unsichtbarModus(),
    },
  });
  const wc = fenster.webContents;
  let stand: TabfensterStand | null = null;
  let geladen = false;
  const flaeche = (): Rectangle => {
    const [breite, hoehe] = fenster.getContentSize();
    return seitenFlaeche(breite, hoehe, !!stand?.hinweis);
  };
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e) => e.preventDefault());
  // Den Titel setzt der Hauptprozess: Der Kunde steht immer voran.
  fenster.on('page-title-updated', (e) => e.preventDefault());
  wc.on('did-finish-load', () => {
    geladen = true;
    if (stand) wc.send(KANAL_TABFENSTER_STAND, stand);
  });
  fenster.on('resize', () => beiFlaeche(flaeche()));
  void fenster.loadFile(path.join(__dirname, 'renderer', 'tabfenster.html'));
  return {
    fenster,
    leiste: wc,
    flaeche,
    aktualisieren(s, titel) {
      if (fenster.isDestroyed() || wc.isDestroyed()) return;
      const anders = !!stand?.hinweis !== !!s.hinweis;
      stand = s;
      fenster.setTitle(popupTitel(`${s.kunde} · ${s.kuerzel}`, titel));
      if (geladen) wc.send(KANAL_TABFENSTER_STAND, s);
      if (anders) beiFlaeche(flaeche());
    },
    nachVorn() {
      if (unsichtbarModus() || fenster.isDestroyed()) return;
      if (fenster.isMinimized()) fenster.restore();
      fenster.show();
      fenster.focus();
    },
  };
}
