import { WebContentsView, type BaseWindow, type Rectangle, type WebContents } from 'electron';
import path from 'node:path';
import { KANAL_BLASE_STAND, type BlasenStand, type DownloadAnsicht } from '../shared/api';

/** Automatisch geöffnete Blase schließt nach dieser Zeit, wenn der Zeiger nicht darin ist (Q-21 A). */
export const BLASE_AUTO_MS = 5000;
export const BLASE_BREITE = 360;
const RAND = 8;
const ABSTAND_OBEN = 4;
/** Ein Klick aufs Symbol nimmt der offenen Blase zuerst den Fokus; dieser Klick soll sie nicht gleich wieder öffnen. */
const SPERRE_NACH_FOKUSVERLUST_MS = 300;

/** Lage der Blase oben rechts in der Seitenfläche; null, wenn die Fläche fehlt (Dialog offen) oder zu klein ist. */
export function blasenLage(bereich: Rectangle, hoehe: number): Rectangle | null {
  const breite = Math.min(BLASE_BREITE, bereich.width - 2 * RAND);
  if (breite < 200 || bereich.height < 80) return null;
  return {
    x: bereich.x + bereich.width - breite - RAND,
    y: bereich.y + ABSTAND_OBEN,
    width: breite,
    height: Math.max(40, Math.min(Math.ceil(hoehe), bereich.height - RAND)),
  };
}

/** Die native Ansicht hinter der Blase; im Test ein Ersatz. */
export interface BlasenAnsicht {
  readonly webContents: WebContents;
  lage(r: Rectangle): void;
  sichtbar(v: boolean): void;
  stand(s: BlasenStand): void;
  fokus(): void;
  zerstoeren(): void;
}

/**
 * Download-Blase unter dem Symbol der Werkzeugleiste. Liegt als eigene Ansicht über der Tab-Seite.
 * Automatisch (neuer Download): ohne Fokus, schließt nach BLASE_AUTO_MS. Fest (Klick aufs Symbol oder in die Blase):
 * ohne Zeitablauf, schließt bei Fokusverlust.
 */
export class Downloadblase {
  private ansicht: BlasenAnsicht | null = null;
  private offen = false;
  private fest = false;
  private zeigerDrin = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private bereich: Rectangle = { x: 0, y: 0, width: 0, height: 0 };
  private hoehe = 120;
  private kundeId: string | null = null;
  private liste: DownloadAnsicht[] = [];
  private zuletztVerloren = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly erzeugen: (fokus: (drin: boolean) => void) => BlasenAnsicht,
    /** Offen/zu hat sich geändert (Symbol zeigt den Zustand). */
    private readonly aenderung: () => void,
    private readonly jetzt: () => number = Date.now,
  ) {}

  istOffen(): boolean {
    return this.offen;
  }

  contents(): WebContents | null {
    return this.ansicht?.webContents ?? null;
  }

  /** Neuer Stand: Kundenwechsel oder leere Liste schließt die Blase. */
  aktualisieren(kundeId: string | null, liste: DownloadAnsicht[]): void {
    if (kundeId !== this.kundeId) {
      this.kundeId = kundeId;
      this.schliessen();
    }
    this.liste = liste;
    if (liste.length === 0) this.schliessen();
    else if (this.offen) this.ansicht?.stand({ downloads: liste });
  }

  /** Neuer oder fertiger Download des gewählten Kunden. */
  automatisch(): void {
    if (this.liste.length === 0 || (this.offen && this.fest)) return;
    this.oeffnen(false);
    if (this.offen) this.zeitStarten();
  }

  /** Klick aufs Symbol. */
  umschalten(): void {
    if (this.offen) return this.schliessen();
    if (this.liste.length === 0 || this.jetzt() - this.zuletztVerloren < SPERRE_NACH_FOKUSVERLUST_MS) return;
    this.oeffnen(true);
  }

  bereichSetzen(r: Rectangle): void {
    this.bereich = r;
    this.anordnen();
  }

  hoeheSetzen(h: number): void {
    this.hoehe = h;
    this.anordnen();
  }

  zeiger(drin: boolean): void {
    this.zeigerDrin = drin;
    if (drin) this.zeitStoppen();
    else if (this.offen && !this.fest) this.zeitStarten();
  }

  private fokus(drin: boolean): void {
    if (!this.offen) return;
    if (drin) {
      this.fest = true;
      this.zeitStoppen();
    } else if (this.fest) {
      this.zuletztVerloren = this.jetzt();
      this.schliessen();
    }
  }

  schliessen(): void {
    this.zeitStoppen();
    this.fest = false;
    this.zeigerDrin = false;
    if (!this.offen) return;
    this.offen = false;
    this.ansicht?.sichtbar(false);
    this.aenderung();
  }

  zerstoeren(): void {
    this.schliessen();
    this.ansicht?.zerstoeren();
    this.ansicht = null;
  }

  private oeffnen(fest: boolean): void {
    if (!blasenLage(this.bereich, this.hoehe)) return;
    this.ansicht ??= this.erzeugen((drin) => this.fokus(drin));
    const warOffen = this.offen;
    this.offen = true;
    this.fest = fest;
    this.ansicht.stand({ downloads: this.liste });
    this.anordnen();
    if (fest) this.ansicht.fokus();
    if (!warOffen) this.aenderung();
  }

  private anordnen(): void {
    if (!this.offen || !this.ansicht) return;
    const lage = blasenLage(this.bereich, this.hoehe);
    if (!lage) return this.schliessen();
    this.ansicht.lage(lage);
    this.ansicht.sichtbar(true);
  }

  private zeitStarten(): void {
    this.zeitStoppen();
    if (this.zeigerDrin) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.fest && !this.zeigerDrin) this.schliessen();
    }, BLASE_AUTO_MS);
  }

  private zeitStoppen(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

/**
 * Echte Ansicht: lokale Seite mit eigenem Preload, ohne Netz, ohne DevTools; `nachVorn` legt sie über die Tab-Ansichten.
 */
export function blasenAnsichtErzeugen(fenster: BaseWindow, fokus: (drin: boolean) => void): { ansicht: BlasenAnsicht; view: WebContentsView } {
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'blase-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: false,
    },
  });
  const wc = view.webContents;
  let geladen = false;
  let letzter: BlasenStand | null = null;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.on('did-finish-load', () => {
    geladen = true;
    if (letzter) wc.send(KANAL_BLASE_STAND, letzter);
  });
  wc.on('focus', () => fokus(true));
  wc.on('blur', () => fokus(false));
  view.setBorderRadius(10);
  view.setVisible(false);
  fenster.contentView.addChildView(view);
  void wc.loadFile(path.join(__dirname, 'renderer', 'blase.html'));
  const ansicht: BlasenAnsicht = {
    webContents: wc,
    lage: (r) => view.setBounds(r),
    sichtbar: (v) => view.setVisible(v),
    stand: (s) => {
      letzter = s;
      if (geladen && !wc.isDestroyed()) wc.send(KANAL_BLASE_STAND, s);
    },
    fokus: () => {
      if (!wc.isDestroyed()) wc.focus();
    },
    zerstoeren: () => {
      if (!fenster.isDestroyed()) fenster.contentView.removeChildView(view);
      if (!wc.isDestroyed()) wc.close();
    },
  };
  return { ansicht, view };
}
