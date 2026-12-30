import { BrowserWindow, WebContentsView, type BaseWindow, type WebPreferences, type ContextMenuParams, type NavigationEntry, type Rectangle, type View, type WebContents } from 'electron';
import path from 'node:path';
import { einsetzTabWaehlen } from './einsetzen';
import { alsPopup, popupTitel } from './popup';
import { sitzungFuer } from './sitzung';
import { unsichtbarModus } from './unsichtbar';
import { zoomStufe } from './zoom';
import { naechsteLage, type LageEreignis } from './tablage';
import type { SuchRichtung, TabLage, ZoomRichtung } from '../shared/api';

export type TabEreignis =
  | { art: 'titel' | 'url' | 'hinweis'; tabId: string; wert: string }
  /** `inhalt`: von der Seite geöffnetes Fenster, das als Tab übernommen wird; sonst lädt der Tab `url` selbst. */
  | { art: 'neuerTab'; ursprungTabId: string; url: string; inhalt?: WebContents }
  | { art: 'geschlossen'; tabId: string }
  | { art: 'zoom'; tabId: string; richtung: ZoomRichtung }
  | { art: 'treffer'; tabId: string; treffer: number; nummer: number }
  | { art: 'seiteGewechselt'; tabId: string }
  | { art: 'lage'; tabId: string }
  | { art: 'seitenMenue'; tabId: string; wc: WebContents; klick: ContextMenuParams };

type Verlauf = { entries: NavigationEntry[]; index: number };
/** `verlauf` nur bei entladenen Tabs und nur im Arbeitsspeicher; kann Eingaben enthalten, deshalb nie speichern oder loggen. */
type Eintrag = { partition: string; url: string; view: WebContentsView | null; verlauf?: Verlauf; eigenes?: { fenster: BaseWindow; flaeche: Rectangle } };

/**
 * Verlauf eines Tabs für das Aufwecken. Den Seitenzustand (Scrollposition, Eingaben) behält nur der sichtbare Eintrag:
 * Bei abgesendeten Formularen steckt darin auch der Inhalt der Sendung, z. B. ein Passwort (gemessen 23.12.2026).
 */
export function verlaufMerken(entries: NavigationEntry[], index: number): Verlauf | undefined {
  if (!entries[index]) return undefined;
  return { entries: entries.map((e, i) => (i === index ? e : { url: e.url, title: e.title })), index };
}

const erlaubtesSchema = /^https?:$/;

/** Eingabe → Adresse; null, wenn keine Adresse (kein Punkt, Leerzeichen oder fremdes Schema). */
export function adresseAus(eingabe: string): string | null {
  const text = eingabe.trim();
  if (!text) return null;
  const mitSchema = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  if (!mitSchema && (/\s/.test(text) || !text.includes('.'))) return null;
  try {
    const url = new URL(mitSchema ? text : `https://${text}`);
    return erlaubtesSchema.test(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Einstellungen einer Tab-Ansicht (ohne Sitzung). */
function tabEinstellungen(zoom: number): WebPreferences {
  return {
    preload: path.join(__dirname, 'tab-preload.js'),
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    // Kein Node in Rahmen (sandbox): Die Einstellung lässt nur den Tab-Preload auch in eingebetteten Rahmen laufen,
    // damit die WebAuthn-Regeln (D-1, D-20) dort greifen und jeder Rahmen seine Feldart meldet (D-16).
    // Der Preload gibt der Seite nichts frei (tests/e2e/unterrahmen.spec.ts).
    nodeIntegrationInSubFrames: true,
    backgroundThrottling: !unsichtbarModus(),
    // Je Tab eigener Zoom; der Standard von Chromium gilt für alle Tabs derselben Website und Partition.
    zoomMode: 'isolated',
    zoomFactor: zoom,
  };
}

export class TabManager {
  private readonly tabs = new Map<string, Eintrag>();
  private readonly popupFenster: BrowserWindow[] = [];
  private readonly popupTab = new Map<BrowserWindow, string>();
  private bereich: Rectangle = { x: 0, y: 0, width: 800, height: 600 };
  private aktiv: string | null = null;
  private readonly lagen = new Map<string, TabLage>();
  /** Zuletzt fokussiertes Pop-up; ein Fokus im Inhalt eines Tabs oder ein Tabwechsel setzt es zurück (D-13). */
  private letztesPopup: BrowserWindow | null = null;
  /** Zuletzt fokussierter Tab in einem eigenen Fenster; Rücksetzen wie bei `letztesPopup`. */
  private letzterEigener: string | null = null;
  /** Letzte Suchanfrage; Ergebnisse älterer Anfragen verfallen. */
  private suchAnfrage = 0;
  /** Ansicht, die über allen Tab-Ansichten bleibt (Download-Blase). */
  private oben: View | null = null;

  constructor(
    private readonly fenster: BaseWindow,
    private readonly ereignis: (e: TabEreignis) => void,
    /** Präfix des Fenstertitels (Kunde · Anwender-Kürzel) und Kundenfarbe für Pop-ups eines Tabs. */
    private readonly popupStil: (tabId: string) => { praefix: string; farbe: string } | null = () => null,
  ) {
    // Electron zerstört Kind-Ansichten beim Schließen des Fensters nicht selbst.
    fenster.once('closed', () => this.alleSchliessen());
  }

  private alleSchliessen(): void {
    for (const eintrag of this.tabs.values()) {
      const view = eintrag.view;
      eintrag.view = null;
      if (view && !view.webContents.isDestroyed()) view.webContents.close();
      const eigenes = eintrag.eigenes;
      delete eintrag.eigenes;
      if (eigenes && !eigenes.fenster.isDestroyed()) eigenes.fenster.destroy();
    }
    this.tabs.clear();
    this.lagen.clear();
    this.aktiv = null;
    for (const f of this.popupFenster.splice(0)) if (!f.isDestroyed()) f.destroy();
  }

  /** `inhalt`: vorhandenes Fenster einer Seite übernehmen, statt `url` zu laden; es bringt Sitzung und Einstellungen mit. */
  oeffnen(tabId: string, partition: string, url: string, zoom = 1, inhalt?: WebContents): void {
    let eintrag = this.tabs.get(tabId);
    if (eintrag?.view) return;
    eintrag = eintrag ?? { partition, url, view: null };
    eintrag.url = url;
    const view = new WebContentsView(
      inhalt ? { webContents: inhalt } : { webPreferences: { ...tabEinstellungen(zoom), session: sitzungFuer(eintrag.partition) } },
    );
    eintrag.view = view;
    this.tabs.set(tabId, eintrag);
    view.setVisible(false);
    this.einhaengen(view);
    this.verbinden(tabId, view.webContents);
    if (inhalt) {
      // Die öffnende Seite darf ihr Fenster selbst schließen; dann verschwindet auch der Tab.
      inhalt.once('destroyed', () => {
        if (this.tabs.get(tabId)?.view === view && !this.fenster.isDestroyed()) this.ereignis({ art: 'geschlossen', tabId });
      });
      this.anordnen();
      return;
    }
    const verlauf = eintrag.verlauf;
    delete eintrag.verlauf;
    // Nur wenn der Verlauf zur verlangten Adresse gehört; sonst zählt die Adresse.
    const laden =
      verlauf?.entries[verlauf.index].url === url ? view.webContents.navigationHistory.restore(verlauf) : view.webContents.loadURL(url);
    void laden.catch(() => {
      // Ladefehler zeigt die Seite selbst an; nichts loggen (URL kann Query enthalten).
    });
    this.anordnen();
  }

  /** Unter die Download-Blase ins Hauptfenster hängen. */
  private einhaengen(view: WebContentsView): void {
    this.fenster.contentView.addChildView(view);
    // Erneutes Hinzufügen legt eine vorhandene Kind-Ansicht nach oben (Electron View.addChildView).
    if (this.oben) this.fenster.contentView.addChildView(this.oben);
  }

  /** Geladenen Tab samt laufender Seite in ein eigenes Fenster umhängen; false, wenn das nicht geht. */
  herausloesen(tabId: string, fenster: BaseWindow, flaeche: Rectangle): boolean {
    const eintrag = this.tabs.get(tabId);
    if (!eintrag?.view || eintrag.eigenes) return false;
    this.fenster.contentView.removeChildView(eintrag.view);
    fenster.contentView.addChildView(eintrag.view);
    eintrag.eigenes = { fenster, flaeche };
    if (this.aktiv === tabId) this.aktiv = null;
    this.anordnen();
    return true;
  }

  /** Seite zurück ins Hauptfenster hängen (unsichtbar, bis der Tab gewählt wird); das leere Fenster schließt der Aufrufer. */
  zurueckholen(tabId: string): void {
    const eintrag = this.tabs.get(tabId);
    if (!eintrag?.view || !eintrag.eigenes) return;
    const { fenster } = eintrag.eigenes;
    delete eintrag.eigenes;
    if (this.letzterEigener === tabId) this.letzterEigener = null;
    if (!fenster.isDestroyed()) fenster.contentView.removeChildView(eintrag.view);
    this.einhaengen(eintrag.view);
    this.anordnen();
  }

  eigeneFlaeche(tabId: string, flaeche: Rectangle): void {
    const eigenes = this.tabs.get(tabId)?.eigenes;
    if (!eigenes) return;
    eigenes.flaeche = flaeche;
    this.anordnen();
  }

  zeigen(tabId: string | null): void {
    if (tabId !== this.aktiv) {
      this.letztesPopup = null;
      this.letzterEigener = null;
    }
    this.aktiv = tabId;
    this.anordnen();
  }

  obenHalten(view: View | null): void {
    this.oben = view;
    if (view) this.fenster.contentView.addChildView(view);
  }

  seitenBereich(b: Rectangle): void {
    this.bereich = b;
    this.anordnen();
  }

  /** false, solange die Oberfläche die Seite verdeckt (Dialog, Menü, Suche) oder der Kunde ruht: der Bereich ist dann leer. */
  seiteFrei(): boolean {
    return this.bereich.width > 0 && this.bereich.height > 0;
  }

  navigieren(tabId: string, eingabe: string): void {
    const wc = this.contents(tabId);
    if (!wc) return;
    const adresse = adresseAus(eingabe);
    if (!adresse) {
      this.ereignis({ art: 'hinweis', tabId, wert: 'Keine Adresse' });
      return;
    }
    void wc.loadURL(adresse).catch(() => undefined);
  }

  zurueck(tabId: string): void {
    this.contents(tabId)?.navigationHistory.goBack();
  }

  vor(tabId: string): void {
    this.contents(tabId)?.navigationHistory.goForward();
  }

  neuLaden(tabId: string, ohneCache = false): void {
    const wc = this.contents(tabId);
    if (!wc) return;
    // Eine hängende Seite nimmt kein Neuladen an: erst ihren Prozess beenden (Electron, forcefullyCrashRenderer).
    // Neu laden erst, wenn der Prozess weg ist: Davor ginge der Auftrag mit ihm verloren.
    const laden = (): void => {
      if (wc.isDestroyed()) return;
      if (ohneCache) wc.reloadIgnoringCache();
      else wc.reload();
    };
    if (this.lagen.get(tabId)?.art !== 'haengt') return laden();
    wc.once('render-process-gone', () => setImmediate(laden));
    wc.forcefullyCrashRenderer();
  }

  ladenAbbrechen(tabId: string): void {
    this.contents(tabId)?.stop();
  }

  alleLagen(): Record<string, TabLage> {
    return Object.fromEntries(this.lagen);
  }

  private lageAendern(tabId: string, wc: WebContents, e: LageEreignis): void {
    // Späte Ereignisse einer schon ersetzten Ansicht zählen nicht.
    if (this.tabs.get(tabId)?.view?.webContents !== wc) return;
    const alt = this.lagen.get(tabId) ?? null;
    const neu = naechsteLage(alt, e);
    if (neu === alt || (neu?.art === 'laedt' && alt?.art === 'laedt')) return;
    if (neu) this.lagen.set(tabId, neu);
    else this.lagen.delete(tabId);
    this.ereignis({ art: 'lage', tabId });
  }

  zoomSetzen(tabId: string, faktor: number): void {
    this.contents(tabId)?.setZoomFactor(faktor);
  }

  /** Suche auf der Seite; das Ergebnis kommt als Ereignis `treffer`. */
  suchen(tabId: string, text: string, richtung: SuchRichtung): void {
    const wc = this.contents(tabId);
    if (!wc) return;
    if (text === '') {
      this.sucheBeenden(tabId);
      return;
    }
    // Electron: `findNext: true` beginnt eine neue Suche, `false` geht zum nächsten Treffer.
    this.suchAnfrage = wc.findInPage(text, { findNext: richtung === 'neu', forward: richtung !== 'zurueck' });
  }

  sucheBeenden(tabId: string): void {
    this.suchAnfrage = 0;
    this.contents(tabId)?.stopFindInPage('clearSelection');
  }

  /** Zoom eines Pop-ups, nur für dessen Lebensdauer; false, wenn `wc` kein Pop-up ist. */
  popupZoomen(wc: WebContents, richtung: ZoomRichtung): boolean {
    if (!this.popups().includes(wc)) return false;
    wc.setZoomFactor(zoomStufe(Math.round(wc.getZoomFactor() * 100) / 100, richtung));
    return true;
  }

  /** View zerstören; Partition, letzte Adresse und Verlauf bleiben für späteres Fortsetzen. */
  entladen(tabId: string): void {
    const eintrag = this.tabs.get(tabId);
    if (!eintrag?.view) return;
    // Hat die Seite ihr Fenster selbst geschlossen, ist `webContents` hier schon weg (Electron, trotz Typ).
    const wc = eintrag.view.webContents as WebContents | undefined;
    if (wc && !wc.isDestroyed()) eintrag.verlauf = verlaufMerken(wc.navigationHistory.getAllEntries(), wc.navigationHistory.getActiveIndex());
    this.lagen.delete(tabId);
    const view = eintrag.view;
    eintrag.view = null;
    const eigenes = eintrag.eigenes;
    delete eintrag.eigenes;
    if (this.letzterEigener === tabId) this.letzterEigener = null;
    this.abbauen(view, eigenes?.fenster ?? this.fenster);
    if (eigenes && !eigenes.fenster.isDestroyed()) eigenes.fenster.destroy();
    this.popupsSchliessen(tabId);
    if (this.aktiv === tabId) this.aktiv = null;
  }

  schliessen(tabId: string): void {
    this.entladen(tabId);
    this.tabs.delete(tabId);
    if (this.aktiv === tabId) this.aktiv = null;
  }

  istGeladen(tabId: string): boolean {
    return this.tabs.get(tabId)?.view != null;
  }

  /** Zugriff für Tests und Folgeaufgaben (Ruhen, Downloads). */
  contents(tabId: string): WebContents | null {
    return this.tabs.get(tabId)?.view?.webContents ?? null;
  }

  /** Lage der Seitenansicht (für Tests). */
  lage(tabId: string): Rectangle | null {
    const v = this.tabs.get(tabId)?.view;
    return v && !v.webContents.isDestroyed() ? v.getBounds() : null;
  }

  /**
   * Ziel der DevTools-Taste: Ansicht eines sichtbaren Tabs (auch im eigenen Fenster) oder Pop-up eines Tabs → deren WebContents; Oberfläche → aktiver Tab;
   * alles andere (DevTools-Fenster, unbekannt, kein aktiver Tab) → null.
   */
  devtoolsZiel(quelle: WebContents, oberflaeche: WebContents | null): WebContents | null {
    if (quelle.isDestroyed()) return null;
    for (const [id, eintrag] of this.tabs) if ((id === this.aktiv || eintrag.eigenes) && eintrag.view?.webContents === quelle) return quelle;
    for (const f of this.popupTab.keys()) if (!f.isDestroyed() && f.webContents === quelle) return quelle;
    if (oberflaeche && quelle === oberflaeche && this.aktiv) {
      const wc = this.contents(this.aktiv);
      return wc && !wc.isDestroyed() ? wc : null;
    }
    return null;
  }

  /** Ziel des Einsetzens (D-13, Spec 7.4.1): zuletzt benutztes Pop-up, falls offen und sein Tab zum Anwender gehört, dann ebenso der zuletzt benutzte Tab im eigenen Fenster, sonst der aktive Tab. */
  einsetzZiel(gehoertDazu: (tabId: string) => boolean): { tabId: string; wc: WebContents } | null {
    const p = this.letztesPopup;
    const offen = p && !p.isDestroyed() && !p.webContents.isDestroyed() ? p : null;
    const w = einsetzTabWaehlen({
      popupTabId: offen ? (this.popupTab.get(offen) ?? null) : null,
      eigenerTabId: this.letzterEigener,
      aktivTabId: this.aktiv,
      gehoertDazu,
    });
    if (!w) return null;
    if (w.popup && offen) return { tabId: w.tabId, wc: offen.webContents };
    const wc = this.contents(w.tabId);
    return wc && !wc.isDestroyed() ? { tabId: w.tabId, wc } : null;
  }

  popups(): WebContents[] {
    return this.popupFenster.filter((f) => !f.isDestroyed()).map((f) => f.webContents);
  }

  popupTabId(f: BrowserWindow): string | null {
    return this.popupTab.get(f) ?? null;
  }

  private popupsSchliessen(tabId: string): void {
    for (const [f, t] of [...this.popupTab]) {
      if (t !== tabId) continue;
      this.popupTab.delete(f);
      if (this.letztesPopup === f) this.letztesPopup = null;
      if (!f.isDestroyed()) f.destroy();
    }
  }

  private abbauen(view: WebContentsView, fenster: BaseWindow): void {
    if (!fenster.isDestroyed()) fenster.contentView.removeChildView(view);
    const wc = view.webContents as WebContents | undefined;
    if (wc && !wc.isDestroyed()) wc.close();
  }

  private anordnen(): void {
    for (const [id, eintrag] of this.tabs) {
      if (!eintrag.view) continue;
      const sichtbar = !!eintrag.eigenes || id === this.aktiv;
      eintrag.view.setVisible(sichtbar);
      if (sichtbar) eintrag.view.setBounds(eintrag.eigenes?.flaeche ?? this.bereich);
    }
  }

  private verbinden(tabId: string, wc: WebContents): void {
    wc.on('page-title-updated', (_e, titel) => this.ereignis({ art: 'titel', tabId, wert: titel }));
    wc.on('did-navigate', (_e, url) => {
      this.merken(tabId, url);
      this.ereignis({ art: 'seiteGewechselt', tabId });
    });
    wc.on('found-in-page', (_e, r) => {
      if (r.finalUpdate && r.requestId === this.suchAnfrage) this.ereignis({ art: 'treffer', tabId, treffer: r.matches, nummer: r.activeMatchOrdinal });
    });
    wc.on('did-navigate-in-page', (_e, url, hauptFrame) => {
      if (hauptFrame) this.merken(tabId, url);
    });
    // Ein Klick in einen Tab macht den Tab wieder zum Ziel; das Hauptfenster (Seitenleiste) tut das nicht (D-13).
    wc.on('focus', () => {
      this.letztesPopup = null;
      this.letzterEigener = this.tabs.get(tabId)?.eigenes ? tabId : null;
    });
    const lage = (e: LageEreignis): void => this.lageAendern(tabId, wc, e);
    wc.on('did-start-loading', () => lage({ art: 'start' }));
    wc.on('did-stop-loading', () => lage({ art: 'stopp' }));
    wc.on('did-fail-load', (_e, code, _text, _url, hauptFrame) => {
      if (hauptFrame) lage({ art: 'fehler', code });
    });
    wc.on('render-process-gone', (_e, d) => {
      if (d.reason !== 'clean-exit') lage({ art: 'absturz' });
    });
    wc.on('unresponsive', () => lage({ art: 'haengt' }));
    wc.on('responsive', () => lage({ art: 'antwortet' }));
    // Strg+Mausrad; die Tasten behandelt main.ts.
    wc.on('zoom-changed', (_e, richtung) => this.ereignis({ art: 'zoom', tabId, richtung: richtung === 'in' ? 'groesser' : 'kleiner' }));
    this.fensterBehandlung(tabId, wc);
  }

  private merken(tabId: string, url: string): void {
    const eintrag = this.tabs.get(tabId);
    if (eintrag) eintrag.url = url;
    this.ereignis({ art: 'url', tabId, wert: url });
  }

  /** Gilt für Tabs und deren Pop-ups. */
  private fensterBehandlung(tabId: string, wc: WebContents): void {
    wc.on('context-menu', (_e, klick) => this.ereignis({ art: 'seitenMenue', tabId, wc, klick }));
    wc.setWindowOpenHandler((details) => {
      let schemaOk = false;
      try {
        schemaOk = erlaubtesSchema.test(new URL(details.url).protocol) || details.url === 'about:blank';
      } catch {
        schemaOk = false;
      }
      if (!schemaOk) return { action: 'deny' };
      if (alsPopup(details)) {
        // Pop-up (z. B. MFA): eigenes Fenster, gleiche Partition, Opener bleibt erhalten.
        const stil = this.popupStil(tabId);
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            show: !unsichtbarModus(),
            ...(stil ? { backgroundColor: stil.farbe, title: stil.praefix } : {}),
            webPreferences: {
              preload: path.join(__dirname, 'tab-preload.js'),
              contextIsolation: true,
              sandbox: true,
              nodeIntegration: false,
              // Wie bei der Tab-Ansicht: Preload auch in Rahmen, ohne Node (siehe oeffnen).
              nodeIntegrationInSubFrames: true,
              zoomMode: 'isolated',
              zoomFactor: 1,
            },
          },
        };
      }
      if (details.url === 'about:blank') {
        // Leeres Fenster, das die Seite danach selbst füllt (z. B. Office-Dokument in SharePoint): Sie braucht das echte
        // Fenster. Mit „deny“ bekäme sie null, ließe den leeren Tab stehen und öffnete die Adresse in einem zweiten.
        return {
          action: 'allow',
          outlivesOpener: true,
          overrideBrowserWindowOptions: { webPreferences: tabEinstellungen(1) },
          createWindow: (optionen) => {
            const { webContents: inhalt } = optionen as { webContents?: WebContents };
            if (!inhalt) throw new Error('Fenster ohne Inhalt');
            this.ereignis({ art: 'neuerTab', ursprungTabId: tabId, url: details.url, inhalt });
            return inhalt;
          },
        };
      }
      this.ereignis({ art: 'neuerTab', ursprungTabId: tabId, url: details.url });
      return { action: 'deny' };
    });
    wc.on('did-create-window', (fenster) => {
      this.popupFenster.push(fenster);
      this.popupTab.set(fenster, tabId);
      fenster.webContents.on('zoom-changed', (_e, richtung) => {
        this.popupZoomen(fenster.webContents, richtung === 'in' ? 'groesser' : 'kleiner');
      });
      const stil = this.popupStil(tabId);
      if (stil) {
        // Der Kunde bleibt im Titel erkennbar; die Seite setzt nur den Rest.
        fenster.setTitle(stil.praefix);
        fenster.webContents.on('page-title-updated', (e, titel) => {
          e.preventDefault();
          if (!fenster.isDestroyed()) fenster.setTitle(popupTitel(stil.praefix, titel));
        });
      }
      fenster.on('focus', () => {
        this.letztesPopup = fenster;
      });
      fenster.on('closed', () => {
        if (this.letztesPopup === fenster) this.letztesPopup = null;
        this.popupTab.delete(fenster);
        const i = this.popupFenster.indexOf(fenster);
        if (i >= 0) this.popupFenster.splice(i, 1);
      });
      this.fensterBehandlung(tabId, fenster.webContents);
    });
  }
}
