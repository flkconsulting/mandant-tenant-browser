import { app, BrowserWindow, clipboard, dialog, Menu, shell, type DownloadItem, type MenuItemConstructorOptions, type WebContents, type WebFrameMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { KANAL_AUFFORDERUNG, KANAL_STAND, type Aufforderung, type Befehl, type BlasenBefehl, type TabfensterBefehl, type OberflaechenStand, type SuchRichtung, type ZoomRichtung } from '../shared/api';
import type { Anmeldedaten, AppZustand, Id } from '../shared/model';
import { kundenAnsicht } from './ansicht';
import { ipcAnfragenRegistrieren, ipcBlaseRegistrieren, ipcRegistrieren, ipcTabfensterRegistrieren } from './ipc';
import { anmeldedatenBereinigen, anmeldedatenSetzen } from './anmeldedaten';
import { einsetzenEntscheiden, feldAbfragen, hostVon, feldBestaetigen, MELDUNG_EIGENER_PROZESS, mitZeitlimit, rahmenEigenerProzess, zielzeile } from './einsetzen';
import type { FeldArt } from '../shared/feldart';
import { menueVorlage } from './favoritenmenue';
import { appMenueVorlage, nachbarTab } from './appmenue';
import { tabMenueVorlage } from './tabmenue';
import { seitenMenueVorlage } from './seitenmenue';
import {
  anwenderAendern,
  startAdressenAendern,
  anwenderAnlegen,
  anwenderLoeschen,
  favoritAdresse,
  favoritEntfernen,
  favoritSetzen,
  favoritUmbenennen,
  favoritVerschieben,
  ordnerAnlegen,
  ordnerEntfernen,
  ordnerUmbenennen,
  type FavoritErgebnis,
  kundeAendern,
  kundeAnlegen,
  kundeLoeschen,
  kundeWaehlen,
  leererZustand,
  loeschungenErledigt,
  ruhenUmschalten,
  seitenleisteUmschalten,
  favoritenleisteUmschalten,
  tabHinzufuegen,
  einreihen,
  tabSchliessen,
  tabVerschieben,
  tabWaehlen,
} from './model';
import { exportieren, importieren } from './austausch';
import { ordnerNameBereinigen } from './downloads';
import { ausstehendeEntfernen, sofortLeeren } from './loeschen';
import { partitionFuer, wegwerfPartition } from './partition';
import { zuSchlafen } from './schlaf';
import { speicherText, type TabSpeicher } from './speicherbericht';
import { googleFreiNachStart } from './googlefrei';
import { nacheinander } from './nacheinander';
import { blasenAnsichtErzeugen, Downloadblase } from './downloadblase';
import { Downloadliste } from './downloadliste';
import { downloadAufloeserSetzen, downloadBeobachterSetzen, eigenesZiel, externFragerSetzen, sitzungenSpuelen, sitzungFuer, sitzungLeeren } from './sitzung';
import {
  partitionenEntfernen as cookiesEntfernen,
  schonungNachStart,
  sichern as cookiesSichern,
  wiederherstellen as cookiesWiederherstellen,
  type Schonung,
} from './sitzungscookies';
import { safeStorageVerschluesselung, ZustandsSpeicher } from './store';
import { tabfensterErzeugen, type Tabfenster } from './tabfenster';
import { adresseAus, TabManager, type TabEreignis } from './tabs';
import { unsichtbarModus } from './unsichtbar';
import { zoomBereinigen, zoomStufe, zoomTaste } from './zoom';

/** Anwender ohne Start-Adresse: leere Seite statt einer festen Microsoft-Adresse (Frank 09.12.). */
const STANDARD_START = 'about:blank';
const WEGWERF_START = 'https://login.microsoftonline.com';

let zustand: AppZustand = leererZustand();
let speicher: ZustandsSpeicher | null = null;
let ladeHinweis: string | null = null;
let meldung: string | null = null;
/** Tab, zu dem die Meldung gehört; steht er in einem eigenen Fenster, erscheint sie dort. */
let meldungTabId: string | null = null;
let meldungTimer: ReturnType<typeof setTimeout> | null = null;
let ui: BrowserWindow | null = null;
let tabManager: TabManager | null = null;
// Wegwerf-Tabs nur im Hauptprozess; nie im AppZustand, nie auf der Platte.
const wegwerfTabs = new Map<string, { kundeId: Id; partition: string; titel: string; url: string; zoom?: number }>();
let aktiverWegwerfId: string | null = null;
/** Tabs in einem eigenen Fenster (nur zur Laufzeit; nach einem Neustart stehen sie wieder in der Tab-Leiste). */
const eigeneFenster = new Map<string, Tabfenster>();
/** Suche auf der Seite eines Tabs; endet mit Tab- oder Seitenwechsel. */
let seitensuche: { tabId: string; text: string; treffer: number; nummer: number } | null = null;
const downloads = new Downloadliste();
const laufendeDownloads = new Map<string, DownloadItem>();
let downloadTimer: ReturnType<typeof setTimeout> | null = null;
/** Download-Blase des Fensters (eigene Ansicht über der Seite); lebt und stirbt mit dem Fenster. */
let blase: Downloadblase | null = null;
let beendet = false;
// Erst nach dem Laden des Zustands und dem ersten Fenster: vorher öffnet eine zweite Instanz kein eigenes Fenster.
let bereit = false;
let schlafTimer: ReturnType<typeof setInterval> | null = null;
const SCHLAF_PRUEFUNG_MS = 60_000;
const SICHERUNG_ALLE_TICKS = 5; // 5 Takte des Schlaf-Timers = 5 Minuten
let schlafTakte = 0;

// Nur eine Instanz je Datenordner: Partitionen, Zustand und Cookie-Sicherung gehören dem ersten Prozess.
// Vor allem anderen anfordern, was den Datenordner berührt.
const einzigeInstanz = app.requestSingleInstanceLock();
if (!einzigeInstanz) app.quit();

// Feste IDs des Testsaatguts (gültige UUIDs, damit Partitionen Neustarts überleben).
const SAAT = {
  k1: '00000000-0000-4000-8000-000000000001',
  k1a1: '00000000-0000-4000-8000-000000000011',
  k1a2: '00000000-0000-4000-8000-000000000012',
  k2: '00000000-0000-4000-8000-000000000002',
  k2a1: '00000000-0000-4000-8000-000000000021',
  k2a2: '00000000-0000-4000-8000-000000000022',
};

function testsaatLegen(): void {
  let z = leererZustand();
  const neu = [
    { k: SAAT.k1, name: 'Testkunde Eins', kuerzel: 'K1', anwender: [SAAT.k1a1, SAAT.k1a2] },
    { k: SAAT.k2, name: 'Testkunde Zwei', kuerzel: 'K2', anwender: [SAAT.k2a1, SAAT.k2a2] },
  ];
  for (const n of neu) {
    const { z: z1, kunde } = kundeAnlegen(z, { name: n.name, kuerzel: n.kuerzel, farbe: '#336699', downloadOrdner: '' });
    z = z1;
    const index = z.kunden.findIndex((k) => k.id === kunde.id);
    z.kunden[index] = { ...kunde, id: n.k };
    n.anwender.forEach((id, i) => {
      const { z: z2, anwender } = anwenderAnlegen(z, n.k, { name: `Anwender ${i + 1}`, kuerzel: `A${i + 1}`, startAdressen: [] });
      z = z2;
      const k = z.kunden.find((x) => x.id === n.k);
      if (k) k.anwender = k.anwender.map((a) => (a.id === anwender.id ? { ...a, id } : a));
    });
  }
  zustand = { ...z, aktiverKundeId: SAAT.k1 };
}

// ---------- Stand und Anzeige ----------

function stand(): OberflaechenStand {
  return {
    kunden: kundenAnsicht(zustand.kunden),
    tabs: zustand.tabs,
    wegwerfTabs: [...wegwerfTabs].map(([id, w]) => ({ id, kundeId: w.kundeId, titel: w.titel, url: w.url, zoom: w.zoom })),
    eigeneFenster: [...eigeneFenster.keys()],
    aktiverKundeId: zustand.aktiverKundeId,
    aktiverTabId: aktiverWegwerfId ?? zustand.aktiverTabId,
    seitenleisteEingeklappt: zustand.seitenleisteEingeklappt,
    favoritenleisteAusgeblendet: zustand.favoritenleisteAusgeblendet,
    hinweis: (meldungTabId && eigeneFenster.has(meldungTabId) ? null : meldung) ?? ladeHinweis,
    tabLage: tabManager?.alleLagen() ?? {},
    seitensuche: seitensuche ? { text: seitensuche.text, treffer: seitensuche.treffer, nummer: seitensuche.nummer } : null,
    downloads: downloads.ansicht(),
    downloadBlaseOffen: blase?.istOffen() ?? false,
    version: app.getVersion(),
  };
}

function oberflaecheSenden(): void {
  if (ui && !ui.isDestroyed() && !ui.webContents.isDestroyed()) ui.webContents.send(KANAL_STAND, stand());
}

function senden(): void {
  blase?.aktualisieren(zustand.aktiverKundeId, downloads.fuerKunde(zustand.aktiverKundeId));
  oberflaecheSenden();
  tabfensterSenden();
}

// ---------- Downloads ----------

/** Fortschritt höchstens alle 400 ms an die Oberfläche (jeder Stand baut sie neu auf). */
function downloadFortschrittSenden(): void {
  if (downloadTimer) return;
  downloadTimer = setTimeout(() => {
    downloadTimer = null;
    senden();
  }, 400);
}

/** Neuer oder beendeter Download des gewählten Kunden (oder ohne Kunden) klappt die Blase auf. */
function downloadMelden(kundeId: Id | null): void {
  senden();
  if (kundeId === null || kundeId === zustand.aktiverKundeId) blase?.automatisch();
}

function downloadErfasst(item: DownloadItem, kundeId: Id | null, ziel: string | null): void {
  const id = randomUUID();
  if (!ziel) {
    // Auch im Fehlerfall nur den bereinigten Namen zeigen (keine Richtungs- oder Steuerzeichen).
    downloads.hinzufuegen(id, kundeId, ordnerNameBereinigen(item.getFilename(), 'download', 200), 'fehler');
    downloadMelden(kundeId);
    return;
  }
  downloads.hinzufuegen(id, kundeId, ziel);
  laufendeDownloads.set(id, item);
  item.on('updated', (_e, state) => {
    downloads.fortschritt(id, item.getReceivedBytes(), item.getTotalBytes());
    if (state === 'interrupted') senden();
    else downloadFortschrittSenden();
  });
  item.once('done', (_e, state) => {
    laufendeDownloads.delete(id);
    downloads.fortschritt(id, item.getReceivedBytes(), item.getTotalBytes());
    downloads.beenden(id, state === 'completed' ? 'fertig' : state === 'cancelled' ? 'abgebrochen' : 'fehler');
    if (state === 'cancelled') senden();
    else downloadMelden(kundeId);
  });
  downloadMelden(kundeId);
}

const pdfLaeuft = new WeakSet<WebContents>();

/** Seite als PDF in den Download-Ordner ihres Kunden; erscheint wie ein Download in der Blase. */
async function alsPdfSichern(wc: WebContents, tabId: string): Promise<void> {
  const kunde = kundeVonTab(tabId);
  if (!kunde || pdfLaeuft.has(wc)) return;
  pdfLaeuft.add(wc);
  try {
    hinweisZeigen('PDF wird erstellt …', tabId);
    const titel = wc.getTitle().replace(/[\\/]/g, '-').trim() || 'Seite';
    const inhalt = await wc.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    // Der Kunde kann inzwischen gelöscht oder geändert sein (Download-Ordner): aktuellen Stand nehmen.
    const jetzt = zustand.kunden.find((k) => k.id === kunde.id);
    if (!jetzt) return;
    const { ziel, freigeben } = eigenesZiel(jetzt, `${titel}.pdf`);
    try {
      await fs.promises.mkdir(path.dirname(ziel), { recursive: true });
      // 'wx': nie eine vorhandene Datei überschreiben.
      await fs.promises.writeFile(ziel, inhalt, { flag: 'wx' });
    } finally {
      freigeben();
    }
    const id = randomUUID();
    downloads.hinzufuegen(id, jetzt.id, ziel);
    downloads.fortschritt(id, inhalt.length, inhalt.length);
    downloads.beenden(id, 'fertig');
    downloadMelden(jetzt.id);
  } catch {
    hinweisZeigen('Die Seite konnte nicht als PDF gesichert werden.', tabId);
  } finally {
    pdfLaeuft.delete(wc);
  }
}

function blasenBefehlAusfuehren(b: BlasenBefehl): void {
  switch (b.art) {
    case 'downloadOeffnen':
    case 'downloadZeigen':
      downloadAktion(b.art, b.downloadId);
      return;
    case 'downloadAbbrechen':
      laufendeDownloads.get(b.downloadId)?.cancel();
      return;
    case 'downloadsAufraeumen':
      // Der Kunde kommt aus dem Hauptprozess, nie aus der Blase.
      if (zustand.aktiverKundeId) downloads.erledigteEntfernen(zustand.aktiverKundeId);
      senden();
      return;
    case 'blaseHoehe':
      blase?.hoeheSetzen(b.hoehe);
      return;
    case 'blaseZeiger':
      blase?.zeiger(b.drin);
      return;
    case 'blaseSchliessen':
      blase?.schliessen();
      if (ui && !ui.isDestroyed()) ui.webContents.focus();
      return;
  }
}

/** Öffnen oder im Ordner zeigen; der Pfad kommt aus der Liste des Hauptprozesses, nie aus dem Befehl. */
function downloadAktion(art: 'downloadOeffnen' | 'downloadZeigen', id: string): void {
  const eintrag = downloads.ansicht().find((d) => d.id === id);
  const pfad = downloads.pfad(id);
  if (!eintrag || !pfad || eintrag.status !== 'fertig') return;
  if (!fs.existsSync(pfad)) return hinweisZeigen('Die Datei ist nicht mehr vorhanden.');
  if (art === 'downloadZeigen') return shell.showItemInFolder(pfad);
  if (!eintrag.oeffnenErlaubt) return hinweisZeigen('Programme und Skripte öffnet der MTB nicht. Bitte im Ordner prüfen.');
  void shell.openPath(pfad).then((fehler) => {
    if (fehler) hinweisZeigen('Die Datei konnte nicht geöffnet werden.');
  });
}

function hinweisZeigen(text: string, tabId: string | null = null): void {
  meldung = text;
  meldungTabId = tabId;
  if (meldungTimer) clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => {
    meldung = null;
    senden();
  }, 4000);
  senden();
}

function seitensucheBeenden(): void {
  if (seitensuche) tabManager?.sucheBeenden(seitensuche.tabId);
  seitensuche = null;
}

function seitensuchen(text: string, richtung: SuchRichtung): void {
  if (!seitensuche) return;
  seitensuche = text === '' ? { ...seitensuche, text, treffer: 0, nummer: 0 } : { ...seitensuche, text };
  tabManager?.suchen(seitensuche.tabId, text, richtung);
  if (text === '') senden();
}

/** Tab in seiner Partition laden, falls er es nicht ist; false, wenn es ihn nicht gibt. */
function tabLaden(tm: TabManager, id: string): boolean {
  if (tm.istGeladen(id)) return true;
  const tab = zustand.tabs.find((t) => t.id === id);
  const besitzer = tab ? zustand.kunden.find((k) => k.anwender.some((a) => a.id === tab.anwenderId)) : null;
  if (!tab || !besitzer) return false;
  tm.oeffnen(tab.id, partitionFuer(besitzer.id, tab.anwenderId), tab.url, zoomBereinigen(tab.zoom));
  if (tab.geschlafen) zustand = { ...zustand, tabs: zustand.tabs.map((t) => (t.id === id ? { ...t, geschlafen: false } : t)) };
  return true;
}

/** Ein Tab im eigenen Fenster ist nie der aktive des Hauptfensters: durch den letzten anderen Tab des Kunden ersetzen. */
function aktivenErsetzen(): void {
  const id = aktiverWegwerfId ?? zustand.aktiverTabId;
  if (!id || !eigeneFenster.has(id)) return;
  const ersatz = zustand.aktiverKundeId ? letzterTab(zustand.aktiverKundeId) : null;
  aktiverWegwerfId = null;
  if (ersatz) tabAktivieren(ersatz);
  else zustand = { ...zustand, aktiverTabId: null };
}

/** Aktiven Tab laden (falls nötig) und zeigen; bei ruhendem Kunden nichts zeigen. */
function sichtbarMachen(): void {
  const tm = tabManager;
  if (!tm) return;
  aktivenErsetzen();
  const kunde = zustand.kunden.find((k) => k.id === zustand.aktiverKundeId);
  const id = aktiverWegwerfId ?? zustand.aktiverTabId;
  if (seitensuche && (seitensuche.tabId !== id || !kunde || kunde.ruhend)) seitensucheBeenden();
  if (!kunde || kunde.ruhend || !id) {
    tm.zeigen(null);
    return;
  }
  tm.zeigen(tabLaden(tm, id) ? id : null);
}

function aenderung(speichern = true): void {
  sichtbarMachen();
  if (speichern) speicher?.speichernVerzoegert(zustand);
  senden();
}

// ---------- Tabs in eigenen Fenstern ----------

function tabfensterSenden(): void {
  const lagen = tabManager?.alleLagen() ?? {};
  for (const [tabId, f] of eigeneFenster) {
    const w = wegwerfTabs.get(tabId);
    const t = w ?? zustand.tabs.find((x) => x.id === tabId);
    const kunde = kundeVonTab(tabId);
    if (!t || !kunde) continue;
    const anwender = 'anwenderId' in t ? anwenderSuchen(t.anwenderId) : undefined;
    const lage = lagen[tabId];
    f.aktualisieren(
      {
        kunde: kunde.name,
        farbe: kunde.farbe,
        kuerzel: w ? 'Wegwerf' : (anwender?.kuerzel ?? ''),
        anwender: w ? 'Wegwerf' : (anwender?.name ?? ''),
        wegwerf: !!w,
        url: t.url,
        laedt: lage?.art === 'laedt',
        zoom: zoomBereinigen(t.zoom),
        hinweis: (meldungTabId === tabId ? meldung : null) ?? (lage && lage.art !== 'laedt' ? lage.text : null),
      },
      t.titel,
    );
  }
}

/** Tab samt laufender Seite und Anmeldung in ein eigenes Fenster umhängen; Partition und Zuordnung bleiben. */
function tabHerausloesen(tabId: string): void {
  const tm = tabManager;
  const kunde = kundeVonTab(tabId);
  if (!tm || !ui || ui.isDestroyed() || !kunde || kunde.ruhend || eigeneFenster.has(tabId) || !tabLaden(tm, tabId)) return;
  if (seitensuche?.tabId === tabId) seitensucheBeenden();
  const f = tabfensterErzeugen(ui.getNormalBounds(), kunde.farbe, (r) => tm.eigeneFlaeche(tabId, r));
  if (!tm.herausloesen(tabId, f.fenster, f.flaeche())) {
    f.fenster.destroy();
    return;
  }
  eigeneFenster.set(tabId, f);
  // Nur beim Schließen durch den Benutzer; `destroy()` (Tab geschlossen, Kunde ruht) löst kein `close` aus.
  f.fenster.on('close', () => {
    if (eigeneFenster.get(tabId) !== f || !ui || ui.isDestroyed()) return;
    tm.zurueckholen(tabId);
    eigeneFenster.delete(tabId);
    // Zeigt das Hauptfenster bei diesem Kunden gerade nichts, dann diesen Tab.
    if (!(aktiverWegwerfId ?? zustand.aktiverTabId) && kundeVonTab(tabId)?.id === zustand.aktiverKundeId) tabAktivieren(tabId);
    aenderung(false);
  });
  f.fenster.once('closed', () => {
    if (eigeneFenster.get(tabId) === f) eigeneFenster.delete(tabId);
  });
  aenderung();
  tm.contents(tabId)?.focus();
}

/** Knopf „Zurück ins Hauptfenster“: Tab dort zeigen und sein Fenster schließen. */
function tabZurueckholen(tabId: string): void {
  const f = eigeneFenster.get(tabId);
  if (!f || !tabManager) return;
  tabManager.zurueckholen(tabId);
  eigeneFenster.delete(tabId);
  f.fenster.destroy();
  tabAktivieren(tabId);
  aenderung();
  if (ui && !ui.isDestroyed() && !unsichtbarModus()) {
    if (ui.isMinimized()) ui.restore();
    ui.show();
  }
  aktivenTabFokussieren();
}

function tabfensterBefehlAusfuehren(tabId: string, b: TabfensterBefehl): void {
  switch (b.art) {
    case 'zurueckholen':
      tabZurueckholen(tabId);
      return;
    case 'zoomZuruecksetzen':
      zoomen(tabId, 'zuruecksetzen');
      return;
    case 'navigieren':
      tabManager?.navigieren(tabId, b.eingabe);
      tabManager?.contents(tabId)?.focus();
      return;
    default:
      befehlAusfuehren({ art: b.art, tabId });
  }
}

// ---------- Tabs ----------

function tabOeffnen(anwenderId: Id, url: string, aktivieren = true, inhalt?: WebContents): string | null {
  const tm = tabManager;
  if (!tm) return null;
  try {
    const kunde = zustand.kunden.find((k) => k.anwender.some((a) => a.id === anwenderId));
    if (!kunde) return null;
    const partition = partitionFuer(kunde.id, anwenderId);
    const { z, tab } = tabHinzufuegen(zustand, anwenderId, url, url);
    if (aktivieren) {
      zustand = z;
      aktiverWegwerfId = null;
    } else {
      // Im Hintergrund: die Ansicht (Kunde, Tab) bleibt, wie sie ist.
      const sichtbar = zustand.aktiverTabId;
      const alt = zustand.tabs.find((t) => t.id === sichtbar);
      zustand = {
        ...z,
        aktiverTabId: sichtbar,
        aktiverKundeId: zustand.aktiverKundeId,
        tabs: z.tabs.map((t) => (alt && t.id === alt.id ? alt : t)),
      };
    }
    tm.oeffnen(tab.id, partition, url, 1, inhalt);
    aenderung();
    return tab.id;
  } catch {
    // Unbekannte oder ungültige ID: Tab nicht öffnen; keine Inhalte loggen.
    return null;
  }
}

function wegwerfTabOeffnen(kundeId: Id, url: string, partition: string = wegwerfPartition(), aktivieren = true, inhalt?: WebContents): string | null {
  const tm = tabManager;
  if (!tm || !zustand.kunden.some((k) => k.id === kundeId)) return null;
  const tabId = randomUUID();
  wegwerfTabs.set(tabId, { kundeId, partition, titel: url, url });
  tm.oeffnen(tabId, partition, url, 1, inhalt);
  if (aktivieren) {
    aktiverWegwerfId = tabId;
    zustand = { ...zustand, aktiverKundeId: kundeId };
  }
  aenderung(true);
  return tabId;
}

/** Position eines Tabs ändern: Tabs der Anwender und Wegwerf-Tabs je unter sich, immer innerhalb des Kunden. */
function tabEinreihen(tabId: string, vorTabId: string | null): void {
  const w = wegwerfTabs.get(tabId);
  if (!w) {
    zustand = tabVerschieben(zustand, tabId, vorTabId);
    return;
  }
  const liste = [...wegwerfTabs].map(([id, eintrag]) => ({ id, eintrag }));
  const neu = einreihen(liste, tabId, vorTabId, (x) => x.eintrag.kundeId === w.kundeId);
  if (neu === liste) return;
  wegwerfTabs.clear();
  for (const x of neu) wegwerfTabs.set(x.id, x.eintrag);
}

/** Öffnet die Seite eines Tabs noch einmal direkt rechts daneben, in derselben Partition (Adresse aus dem eigenen Zustand). */
function tabDuplizieren(tabId: string): void {
  const w = wegwerfTabs.get(tabId);
  const tab = zustand.tabs.find((t) => t.id === tabId);
  const kunde = zustand.kunden.find((k) => (w ? k.id === w.kundeId : k.anwender.some((a) => a.id === tab?.anwenderId)));
  if (!kunde || kunde.ruhend) return;
  const gruppe = w
    ? [...wegwerfTabs].filter(([, e]) => e.kundeId === kunde.id).map(([id]) => id)
    : zustand.tabs.filter((t) => kunde.anwender.some((a) => a.id === t.anwenderId)).map((t) => t.id);
  const rechts = gruppe[gruppe.indexOf(tabId) + 1] ?? null;
  const neu = w ? wegwerfTabOeffnen(kunde.id, w.url, w.partition) : tab ? tabOeffnen(tab.anwenderId, tab.url) : null;
  if (!neu) return;
  tabEinreihen(neu, rechts);
  zoomSetzen(neu, zoomBereinigen((w ?? tab)?.zoom));
  aenderung();
}

/** Zoom eines Tabs setzen und merken (Wegwerf-Tabs nur im Speicher); 100 % wird nicht gespeichert. */
function zoomSetzen(tabId: string, faktor: number): void {
  const zoom = faktor === 1 ? undefined : faktor;
  const w = wegwerfTabs.get(tabId);
  if (w) w.zoom = zoom;
  else zustand = { ...zustand, tabs: zustand.tabs.map((t) => (t.id === tabId ? { ...t, zoom } : t)) };
  tabManager?.zoomSetzen(tabId, faktor);
}

function zoomen(tabId: string, richtung: ZoomRichtung): void {
  const tab = wegwerfTabs.get(tabId) ?? zustand.tabs.find((t) => t.id === tabId);
  if (!tab || !tabManager?.istGeladen(tabId)) return;
  zoomSetzen(tabId, zoomStufe(zoomBereinigen(tab.zoom), richtung));
  aenderung(!wegwerfTabs.has(tabId));
}

/** Zoomtaste: Oberfläche und sichtbarer Tab → aktiver Tab, Pop-up → es selbst; sonst (DevTools-Fenster) false. */
function zoomTasteAusfuehren(quelle: WebContents, richtung: ZoomRichtung): boolean {
  if (!ui || ui.isDestroyed() || !tabManager) return false;
  if (tabManager.popupZoomen(quelle, richtung)) return true;
  for (const [tabId, f] of eigeneFenster) {
    if (quelle !== f.leiste && quelle !== tabManager.contents(tabId)) continue;
    zoomen(tabId, richtung);
    return true;
  }
  const aktiv = aktiverWegwerfId ?? zustand.aktiverTabId;
  const wc = aktiv ? tabManager.contents(aktiv) : null;
  if (quelle !== ui.webContents && quelle !== wc) return false;
  if (aktiv && wc) zoomen(aktiv, richtung);
  return true;
}

/** Letzter angesehener Tab eines Kunden im Hauptfenster (normale zuerst, sonst Wegwerf). */
function letzterTab(kundeId: Id): string | null {
  const kunde = zustand.kunden.find((k) => k.id === kundeId);
  if (!kunde) return null;
  const ids = new Set(kunde.anwender.map((a) => a.id));
  const normal = zustand.tabs.filter((t) => ids.has(t.anwenderId) && !eigeneFenster.has(t.id)).sort((a, b) => b.zuletztAngesehen - a.zuletztAngesehen)[0];
  if (normal) return normal.id;
  const w = [...wegwerfTabs].filter(([id, e]) => e.kundeId === kundeId && !eigeneFenster.has(id)).map(([id]) => id);
  return w[w.length - 1] ?? null;
}

function tabAktivieren(tabId: string): void {
  const eigenes = eigeneFenster.get(tabId);
  if (eigenes) return eigenes.nachVorn();
  const w = wegwerfTabs.get(tabId);
  if (w) {
    aktiverWegwerfId = tabId;
    zustand = { ...zustand, aktiverKundeId: w.kundeId };
  } else if (zustand.tabs.some((t) => t.id === tabId)) {
    zustand = tabWaehlen(zustand, tabId);
    aktiverWegwerfId = null;
  }
}

/** Einziger Weg, einen Wegwerf-Tab zu schließen: Ansicht zerstören, Eintrag entfernen, Ersatz wählen. */
function wegwerfTabSchliessen(tabId: string): void {
  const w = wegwerfTabs.get(tabId);
  if (!w) return;
  tabManager?.schliessen(tabId);
  wegwerfTabs.delete(tabId);
  // Letzter Tab dieser Wegwerf-Sitzung: Daten verwerfen, sie läge sonst bis zum Beenden im Speicher.
  if (![...wegwerfTabs.values()].some((e) => e.partition === w.partition)) void sitzungLeeren(w.partition);
  if (aktiverWegwerfId === tabId) {
    aktiverWegwerfId = null;
    const ersatz = letzterTab(w.kundeId);
    if (ersatz) tabAktivieren(ersatz);
    else zustand = { ...zustand, aktiverTabId: null };
  }
}

function wegwerfTabsSchliessen(kundeId?: Id): void {
  for (const [tabId, w] of [...wegwerfTabs]) {
    if (kundeId !== undefined && w.kundeId !== kundeId) continue;
    wegwerfTabSchliessen(tabId);
  }
}

/** Ruhen eines Kunden: Wegwerf-Tabs schließen, alle übrigen Tabs entladen (Liste und Sitzungsdaten bleiben). */
function kundeRuhen(kundeId: Id): void {
  wegwerfTabsSchliessen(kundeId);
  const kunde = zustand.kunden.find((k) => k.id === kundeId);
  if (kunde) {
    const ids = new Set(kunde.anwender.map((a) => a.id));
    for (const t of zustand.tabs) if (ids.has(t.anwenderId)) tabManager?.entladen(t.id);
  }
  aenderung(false);
}

/** Tab-Schlaf: lange nicht angesehene, geladene Tabs entladen; beim Anwählen laden sie wieder. */
function schlafPruefen(): void {
  const tm = tabManager;
  if (!tm) return;
  if (++schlafTakte % SICHERUNG_ALLE_TICKS === 0) void cookiesJetztSichern();
  // Der aktive Tab ist in Sicht: Zeitstempel mitführen, damit er nach dem Wegwechseln nicht sofort schläft.
  // Ist ein Wegwerf-Tab in Sicht, ist kein normaler Tab in Sicht.
  const aktiv = aktiverWegwerfId ? null : zustand.aktiverTabId;
  // Tabs in eigenen Fenstern sind immer in Sicht.
  const inSicht = (id: string): boolean => (id === aktiv && tm.istGeladen(id)) || eigeneFenster.has(id);
  if (zustand.tabs.some((t) => inSicht(t.id))) {
    zustand = { ...zustand, tabs: zustand.tabs.map((t) => (inSicht(t.id) ? { ...t, zuletztAngesehen: Date.now() } : t)) };
  }
  const ruhende = new Set(zustand.kunden.filter((k) => k.ruhend).flatMap((k) => k.anwender.map((a) => a.id)));
  const schwelleMs = zustand.einstellungen.tabSchlafMinuten * 60_000;
  const ids = zuSchlafen(zustand.tabs, aktiv, Date.now(), schwelleMs, ruhende).filter((id) => tm.istGeladen(id));
  if (ids.length === 0) return;
  const schlaf = new Set(ids);
  for (const id of ids) tm.entladen(id);
  zustand = { ...zustand, tabs: zustand.tabs.map((t) => (schlaf.has(t.id) ? { ...t, geschlafen: true } : t)) };
  aenderung(true);
}

function schlafTimerStoppen(): void {
  if (schlafTimer) clearInterval(schlafTimer);
  schlafTimer = null;
}

function ereignisBehandeln(e: TabEreignis): void {
  if (e.art === 'hinweis') {
    hinweisZeigen(e.wert, e.tabId);
    return;
  }
  if (e.art === 'seitenMenue') {
    seitenMenueZeigen(e);
    return;
  }
  if (e.art === 'lage') {
    senden();
    return;
  }
  if (e.art === 'treffer') {
    if (seitensuche?.tabId !== e.tabId) return;
    seitensuche = { ...seitensuche, treffer: e.treffer, nummer: e.nummer };
    senden();
    return;
  }
  if (e.art === 'seiteGewechselt') {
    if (seitensuche?.tabId !== e.tabId) return;
    seitensucheBeenden();
    senden();
    return;
  }
  if (e.art === 'zoom') {
    zoomen(e.tabId, e.richtung);
    return;
  }
  if (e.art === 'geschlossen') {
    befehlAusfuehren({ art: 'tabSchliessen', tabId: e.tabId });
    return;
  }
  if (e.art === 'neuerTab') {
    if (eigeneFenster.has(e.ursprungTabId)) hinweisZeigen('Der Link ist als neuer Tab im Hauptfenster geöffnet.', e.ursprungTabId);
    // Nur der Tab in Sicht darf die Ansicht umschalten; ein Tab im Hintergrund öffnet leise im Hintergrund.
    const ursprung = zustand.tabs.find((t) => t.id === e.ursprungTabId);
    if (ursprung) {
      const kunde = zustand.kunden.find((k) => k.anwender.some((a) => a.id === ursprung.anwenderId));
      const inSicht = !aktiverWegwerfId && zustand.aktiverTabId === ursprung.id && zustand.aktiverKundeId === kunde?.id;
      tabOeffnen(ursprung.anwenderId, e.url, inSicht, e.inhalt);
      return;
    }
    const w = wegwerfTabs.get(e.ursprungTabId);
    // target=_blank aus einem Wegwerf-Tab: weiterer Wegwerf-Tab in derselben Wegwerf-Partition.
    if (w) wegwerfTabOeffnen(w.kundeId, e.url, w.partition, aktiverWegwerfId === e.ursprungTabId && zustand.aktiverKundeId === w.kundeId, e.inhalt);
    return;
  }
  const w = wegwerfTabs.get(e.tabId);
  if (w) {
    if (e.art === 'titel') w.titel = e.wert;
    else w.url = e.wert;
    aenderung(false);
    return;
  }
  zustand = {
    ...zustand,
    tabs: zustand.tabs.map((t) => (t.id === e.tabId ? (e.art === 'titel' ? { ...t, titel: e.wert } : { ...t, url: e.wert }) : t)),
  };
  aenderung(true);
}

// ---------- Befehle der Oberfläche ----------

/** Leert die Sitzungen gelöschter Anwender und speichert danach; läuft hinter einer Warteschlange. */
let loeschLauf: Promise<void> = Promise.resolve();
function leeren(partitionen: string[]): void {
  if (partitionen.length === 0) return;
  loeschLauf = loeschLauf.then(async () => {
    for (const p of partitionen) await sofortLeeren(p);
    await cookieDateiAufgabe(() => cookiesEntfernen(safeStorageVerschluesselung(), cookieDatei(), partitionen)).catch(() =>
      console.error('Sitzungs-Cookies gelöschter Anwender konnten nicht entfernt werden.'),
    );
    await speicher?.speichern(zustand).catch(() => console.error('Zustand konnte nach dem Löschen nicht gespeichert werden.'));
  });
}

function anwenderSuchen(id: Id) {
  return zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === id);
}

/** Übernimmt einen geänderten Zustand; unverändert (gleiche Referenz) heißt abgelehnt oder nichts zu tun. */
function zustandAendern(neu: AppZustand): void {
  if (neu === zustand) return;
  zustand = neu;
  aenderung();
}

function ergebnisUebernehmen(e: FavoritErgebnis): void {
  if (e.hinweis) hinweisZeigen(e.hinweis);
  zustandAendern(e.z);
}

const testHaken = (): boolean => process.env.KB_TESTSEED === '1' && app.isPackaged === false;
/** Nur für E2E: Tab, dessen eigenes Fenster für das Menü den Fokus hat. */
let testFokus: string | null = null;
/** Nur für E2E: letzter Menü-Befehl statt eines nativen Menüs. */
let letztesMenueBefehl: Befehl | null = null;
let letzteMenueVorlage: MenuItemConstructorOptions[] = [];

/** Natives Menü an der Stelle des Klicks; im Test nur merken, weil ein offenes Menü den Lauf anhält. */
function menueZeigen(b: Befehl & { x: number; y: number }, vorlage: MenuItemConstructorOptions[]): void {
  if (testHaken()) {
    letztesMenueBefehl = b;
    letzteMenueVorlage = vorlage;
    return;
  }
  if (!ui || ui.isDestroyed()) return;
  Menu.buildFromTemplate(vorlage).popup({ window: ui, x: Math.round(b.x), y: Math.round(b.y) });
}

/**
 * Ziel eines Menüeintrags nach dem Fenster im Fokus: Hauptfenster → aktiver Tab (nur wenn kein Dialog die Seite verdeckt),
 * Pop-up → das Pop-up; eigenes Fenster eines Tabs → dieser Tab; DevTools-Fenster oder keines → null.
 */
function menueZiel(): { art: 'haupt'; tabId: string | null } | { art: 'eigenes'; tabId: string; fenster: BrowserWindow } | { art: 'popup'; fenster: BrowserWindow } | null {
  const tm = tabManager;
  if (!tm || !ui || ui.isDestroyed()) return null;
  const fenster = testHaken() ? ((testFokus && eigeneFenster.get(testFokus)?.fenster) ?? ui) : BrowserWindow.getFocusedWindow();
  if (fenster === ui) return tm.seiteFrei() ? { art: 'haupt', tabId: aktiverWegwerfId ?? zustand.aktiverTabId } : null;
  const eigenes = [...eigeneFenster].find(([, f]) => f.fenster === fenster);
  if (eigenes) return { art: 'eigenes', tabId: eigenes[0], fenster: eigenes[1].fenster };
  return fenster && tm.popups().includes(fenster.webContents) ? { art: 'popup', fenster } : null;
}

/** Den aktiven Tab nach einem Tastenkürzel fokussieren, damit man dort weitertippt. */
function aktivenTabFokussieren(): void {
  const id = aktiverWegwerfId ?? zustand.aktiverTabId;
  if (id) tabManager?.contents(id)?.focus();
}

function appMenueSetzen(): void {
  const mac = process.platform === 'darwin';
  const vorlage = appMenueVorlage(mac, app.getName(), {
    neuerTab() {
      const kunde = zustand.kunden.find((k) => k.id === zustand.aktiverKundeId);
      const ziel = menueZiel();
      if (!kunde || ziel?.art !== 'haupt') return;
      const anwenderId = aktiverWegwerfId
        ? 'wegwerf'
        : (zustand.tabs.find((t) => t.id === ziel.tabId)?.anwenderId ?? (kunde.anwender.length === 1 ? kunde.anwender[0].id : null));
      if (!anwenderId) return hinweisZeigen('Bitte zuerst einen Anwender wählen.');
      befehlAusfuehren({ art: 'tabOeffnen', anwenderId, kundeId: kunde.id });
      aktivenTabFokussieren();
    },
    tabSchliessen() {
      const ziel = menueZiel();
      // Ein eigenes Fenster schließt nur sich; der Tab kehrt in die Tab-Leiste zurück.
      if (ziel?.art === 'popup' || ziel?.art === 'eigenes') ziel.fenster.close();
      else if (ziel?.tabId) {
        befehlAusfuehren({ art: 'tabSchliessen', tabId: ziel.tabId });
        aktivenTabFokussieren();
      }
    },
    tabWechseln(schritt) {
      const kunde = zustand.kunden.find((k) => k.id === zustand.aktiverKundeId);
      const ziel = menueZiel();
      if (!kunde || ziel?.art !== 'haupt') return;
      // Reihenfolge der Tab-Leiste: Tabs der Anwender, dann Wegwerf-Tabs.
      const ids = [
        ...zustand.tabs.filter((t) => kunde.anwender.some((a) => a.id === t.anwenderId)).map((t) => t.id),
        ...[...wegwerfTabs].filter(([, w]) => w.kundeId === kunde.id).map(([id]) => id),
      ];
      const tabId = nachbarTab(ids, ziel.tabId, schritt);
      if (!tabId) return;
      befehlAusfuehren({ art: 'tabWaehlen', tabId });
      aktivenTabFokussieren();
    },
    neuLaden(ohneCache) {
      const ziel = menueZiel();
      if (ziel && ziel.art !== 'popup' && ziel.tabId) tabManager?.neuLaden(ziel.tabId, ohneCache);
      else if (ziel?.art === 'popup') {
        if (ohneCache) ziel.fenster.webContents.reloadIgnoringCache();
        else ziel.fenster.webContents.reload();
      }
    },
    zoom(richtung) {
      const ziel = menueZiel();
      if (ziel?.art === 'popup') tabManager?.popupZoomen(ziel.fenster.webContents, richtung);
      else if (ziel?.tabId) zoomen(ziel.tabId, richtung);
    },
    kundenSuche() {
      if (menueZiel()?.art === 'haupt' && ui) sucheOeffnen(ui.webContents);
    },
    seitensuche() {
      const ziel = menueZiel();
      if (ziel?.art !== 'haupt' || !ziel.tabId || !ui) return;
      seitensuche ??= { tabId: ziel.tabId, text: '', treffer: 0, nummer: 0 };
      senden();
      ui.webContents.focus();
      aufforderungSenden({ art: 'seitensucheFokus' });
    },
    weitersuchen(richtung) {
      if (menueZiel()?.art === 'haupt' && seitensuche?.text) seitensuchen(seitensuche.text, richtung);
    },
    seitenleiste: () => befehlAusfuehren({ art: 'seitenleisteUmschalten' }),
    devtools() {
      const ziel = menueZiel();
      const wc = ziel?.art === 'popup' ? ziel.fenster.webContents : ziel?.tabId ? tabManager?.contents(ziel.tabId) : null;
      if (wc) devtoolsUmschalten(wc);
    },
    alsPdf() {
      const ziel = menueZiel();
      const tabId = ziel?.art === 'popup' ? tabManager?.popupTabId(ziel.fenster) : ziel?.tabId;
      const wc = ziel?.art === 'popup' ? ziel.fenster.webContents : tabId ? tabManager?.contents(tabId) : null;
      if (wc && tabId) void alsPdfSichern(wc, tabId);
    },
    speicher() {
      if (!ui || ui.isDestroyed()) return;
      void dialog.showMessageBox(ui, {
        type: 'info',
        message: 'Speicherverbrauch der Tabs',
        detail: `${speicherBericht()}\n\nUngefähre Werte. Ruhende Kunden und schlafende Tabs belegen keinen Speicher.`,
        buttons: ['Schließen'],
      });
    },
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate(vorlage));
}

function devtoolsUmschalten(wc: WebContents): void {
  if (wc.isDevToolsOpened()) wc.closeDevTools();
  else wc.openDevTools({ mode: 'detach' });
}

/** Rechtsklick in einer Seite oder einem Pop-up; Links öffnen in der Partition des Tabs. */
function seitenMenueZeigen({ tabId, wc, klick }: Extract<TabEreignis, { art: 'seitenMenue' }>): void {
  const vorlage = seitenMenueVorlage(
    klick,
    { zurueck: wc.navigationHistory.canGoBack(), vor: wc.navigationHistory.canGoForward() },
    {
      linkOeffnen: (url) => ereignisBehandeln({ art: 'neuerTab', ursprungTabId: tabId, url }),
      textKopieren: (text) => clipboard.writeText(text),
      bildKopieren: () => wc.copyImageAt(klick.x, klick.y),
      bildSichern: (url) => wc.downloadURL(url),
      ausschneiden: () => wc.cut(),
      kopieren: () => wc.copy(),
      einfuegen: () => wc.paste(),
      allesAuswaehlen: () => wc.selectAll(),
      zurueck: () => wc.navigationHistory.goBack(),
      vor: () => wc.navigationHistory.goForward(),
      neuLaden: () => wc.reload(),
      alsPdf: () => void alsPdfSichern(wc, tabId),
    },
  );
  if (testHaken()) {
    letzteMenueVorlage = vorlage;
    return;
  }
  const eigenes = tabManager?.contents(tabId) === wc ? eigeneFenster.get(tabId)?.fenster : null;
  const fenster = eigenes ?? BrowserWindow.fromWebContents(wc) ?? ui;
  if (!fenster || fenster.isDestroyed()) return;
  // Ohne `frame`: Damit böte macOS seine KI-Schreibwerkzeuge für Kundendaten an.
  Menu.buildFromTemplate(vorlage).popup({ window: fenster, sourceType: klick.menuSourceType });
}

function aufforderungSenden(a: Aufforderung): void {
  if (ui && !ui.isDestroyed() && !ui.webContents.isDestroyed()) ui.webContents.send(KANAL_AUFFORDERUNG, a);
}

type EinsetzLage =
  | { ok: false; meldung: string }
  | { ok: true; wc: WebContents; frame: WebFrameMain; url: string; art: FeldArt; host: string | null; daten: Anmeldedaten | undefined };

/** Ziel (D-13), Besitzprüfung und Feldart; gemeinsam für Einsetzen und Zielzeile. Nichts hiervon enthält je einen Wert in Meldungen. */
async function einsetzLage(anwenderId: Id, fokussieren: boolean): Promise<EinsetzLage> {
  const anwender = zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === anwenderId);
  const ziel = tabManager?.einsetzZiel((tabId) => zustand.tabs.find((t) => t.id === tabId)?.anwenderId === anwenderId) ?? null;
  if (!anwender || !ziel) return { ok: false, meldung: 'Kein Feld ausgewählt.' };
  if (wegwerfTabs.has(ziel.tabId)) return { ok: false, meldung: 'Im Wegwerf-Tab nicht möglich.' };
  const tab = zustand.tabs.find((t) => t.id === ziel.tabId);
  if (!tab) return { ok: false, meldung: 'Kein Feld ausgewählt.' };
  if (tab.anwenderId !== anwenderId) {
    const besitzer = zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === tab.anwenderId);
    return { ok: false, meldung: `Der aktive Tab gehört zu ${besitzer?.name ?? 'einem anderen Anwender'}.` };
  }
  // Nach einem Klick in die Seitenleiste hat der Tab den Fokus nicht; focus() stellt ihn her (F-6).
  // Die Zielzeile fragt nur und holt weder Tab noch Pop-up nach vorn.
  if (fokussieren) ziel.wc.focus();
  const frame = ziel.wc.focusedFrame;
  if (!frame || frame.isDestroyed()) return { ok: false, meldung: 'Kein Feld ausgewählt.' };
  if (rahmenEigenerProzess(frame, ziel.wc.mainFrame)) return { ok: false, meldung: MELDUNG_EIGENER_PROZESS };
  const url = frame.url;
  const art = await feldAbfragen(frame);
  if (art === null) return { ok: false, meldung: 'Kein Feld ausgewählt.' };
  return { ok: true, wc: ziel.wc, frame, url, art, host: hostVon(frame), daten: anwender.anmeldedaten };
}

async function anmeldungEinsetzen(anwenderId: Id, aktion: 'name' | 'passwort'): Promise<void> {
  try {
    const lage = await einsetzLage(anwenderId, true);
    if (!lage.ok) return hinweisZeigen(lage.meldung);
    const r = einsetzenEntscheiden({ aktion, art: lage.art, host: lage.host, daten: lage.daten });
    if (!r.ok) return hinweisZeigen(r.meldung);
    // Die Abfrage liegt bis zu 1 s zurück: Art und Adresse erneut prüfen, dann ohne weiteres await einsetzen.
    const unveraendert = await feldBestaetigen(lage.frame, lage.art, lage.url);
    if (!unveraendert || lage.wc.isDestroyed() || lage.wc.focusedFrame !== lage.frame) {
      return hinweisZeigen('Kein Feld ausgewählt.');
    }
    const e2 = einsetzenEntscheiden({ aktion, art: lage.art, host: hostVon(lage.frame), daten: lage.daten });
    if (!e2.ok) return hinweisZeigen(e2.meldung);
    await mitZeitlimit(lage.wc.insertText(e2.text), 3000);
    hinweisZeigen(e2.meldung);
  } catch (e) {
    // Nur die Fehlerklasse: Meldungen können Werte enthalten.
    console.error('Einsetzen fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
    hinweisZeigen('Einsetzen fehlgeschlagen.');
  }
}

async function anmeldungZielzeile(anwenderId: Id): Promise<string> {
  const lage = await einsetzLage(anwenderId, false);
  return lage.ok ? zielzeile({ art: lage.art, host: lage.host, daten: lage.daten }) : lage.meldung;
}

function befehlAusfuehren(b: Befehl): void {
  const tm = tabManager;
  if (!tm) return;
  switch (b.art) {
    case 'kundeAnlegen': {
      const { z, kunde } = kundeAnlegen(zustand, { name: b.name, farbe: b.farbe, downloadOrdner: '', kuerzel: b.kuerzel });
      // Der bisher aktive Tab wird verlassen: Zeitstempel auffrischen wie beim Kundenwechsel.
      const tabs = z.tabs.map((t) => (t.id === z.aktiverTabId ? { ...t, zuletztAngesehen: Date.now() } : t));
      zustand = { ...z, tabs, aktiverKundeId: kunde.id, aktiverTabId: null };
      aktiverWegwerfId = null;
      aenderung();
      return;
    }
    case 'anwenderAnlegen': {
      const kunde = zustand.kunden.find((k) => k.id === b.kundeId);
      if (!kunde || kunde.ruhend) return;
      const adresse = b.startAdresse ? adresseAus(b.startAdresse) : null;
      const { z, anwender } = anwenderAnlegen(zustand, b.kundeId, {
        name: b.name,
        kuerzel: b.kuerzel,
        startAdressen: adresse ? [adresse] : [],
      });
      zustand = z;
      if (b.anmeldedaten) {
        const r = anmeldedatenSetzen(zustand, anwender.id, b.anmeldedaten);
        if (r.hinweis) hinweisZeigen(r.hinweis);
        else zustand = r.z;
        aenderung();
      }
      tabOeffnen(anwender.id, adresse ?? STANDARD_START);
      return;
    }
    case 'anmeldungEinsetzen':
      void anmeldungEinsetzen(b.anwenderId, b.aktion);
      break;
    case 'anmeldedatenSetzen': {
      const r = anmeldedatenSetzen(zustand, b.anwenderId, b.anmeldedaten);
      if (r.hinweis) hinweisZeigen(r.hinweis);
      else zustandAendern(r.z);
      return;
    }
    case 'anwenderAendern': {
      let adresse: string | null = null;
      if (b.startAdresse.trim()) {
        adresse = adresseAus(b.startAdresse);
        if (!adresse) {
          hinweisZeigen('Keine Adresse');
          return;
        }
      }
      const alt = zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === b.anwenderId)?.startAdressen ?? [];
      zustand = anwenderAendern(zustand, b.anwenderId, { name: b.name, kuerzel: b.kuerzel, startAdressen: startAdressenAendern(alt, adresse) });
      aenderung();
      return;
    }
    case 'kundeAendern': {
      const k = zustand.kunden.find((x) => x.id === b.kundeId);
      if (!k) return;
      zustand = kundeAendern(zustand, b.kundeId, {
        name: b.name,
        kuerzel: b.kuerzel,
        farbe: b.farbe,
        downloadOrdner: b.downloadOrdner === '' ? '' : k.downloadOrdner,
      });
      aenderung();
      return;
    }
    case 'downloadsUmschalten':
      blase?.umschalten();
      return;
    case 'downloadOrdnerWaehlen':
      void downloadOrdnerDialog(b.kundeId);
      return;
    case 'kundeWaehlen': {
      if (!zustand.kunden.some((k) => k.id === b.kundeId)) return;
      zustand = kundeWaehlen(zustand, b.kundeId);
      aktiverWegwerfId = null;
      const letzter = letzterTab(b.kundeId);
      if (letzter) tabAktivieren(letzter);
      else {
        // Kein Tab im neuen Kunden: der bisher aktive Tab wird verlassen, Zeitstempel auffrischen.
        const alt = zustand.aktiverTabId;
        zustand = {
          ...zustand,
          tabs: zustand.tabs.map((t) => (t.id === alt ? { ...t, zuletztAngesehen: Date.now() } : t)),
          aktiverTabId: null,
        };
      }
      aenderung();
      return;
    }
    case 'tabOeffnen': {
      const kunde = zustand.kunden.find((k) => k.id === b.kundeId);
      if (!kunde || kunde.ruhend) return;
      if (b.anwenderId === 'wegwerf') {
        wegwerfTabOeffnen(kunde.id, WEGWERF_START);
        return;
      }
      const anwender = kunde.anwender.find((a) => a.id === b.anwenderId);
      if (anwender) tabOeffnen(anwender.id, anwender.startAdressen[0] ?? STANDARD_START);
      return;
    }
    case 'tabWaehlen':
      tabAktivieren(b.tabId);
      aenderung();
      return;
    case 'tabSchliessen':
      if (wegwerfTabs.has(b.tabId)) wegwerfTabSchliessen(b.tabId);
      else {
        tm.schliessen(b.tabId);
        zustand = tabSchliessen(zustand, b.tabId);
      }
      aenderung();
      return;
    case 'tabVerschieben':
      tabEinreihen(b.tabId, b.vorTabId);
      aenderung();
      return;
    case 'tabMenue': {
      const w = wegwerfTabs.get(b.tabId);
      const anwender = anwenderSuchen(zustand.tabs.find((t) => t.id === b.tabId)?.anwenderId ?? '');
      const kundeId = w?.kundeId ?? anwender?.kundeId;
      if (!kundeId || zustand.kunden.find((k) => k.id === kundeId)?.ruhend !== false) return;
      const vorlage = tabMenueVorlage(w ? null : (anwender?.name ?? ''), {
        duplizieren: () => tabDuplizieren(b.tabId),
        neuerTab: () => befehlAusfuehren({ art: 'tabOeffnen', anwenderId: anwender?.id ?? 'wegwerf', kundeId }),
        eigenesFenster: () => tabHerausloesen(b.tabId),
      });
      menueZeigen(b, vorlage);
      return;
    }
    case 'zurueck':
      tm.zurueck(b.tabId);
      return;
    case 'vor':
      tm.vor(b.tabId);
      return;
    case 'neuLaden':
      tm.neuLaden(b.tabId);
      return;
    case 'ladenAbbrechen':
      tm.ladenAbbrechen(b.tabId);
      return;
    case 'seitensuche':
      seitensuchen(b.text, b.richtung);
      return;
    case 'seitensucheBeenden':
      seitensucheBeenden();
      senden();
      aktivenTabFokussieren();
      return;
    case 'zoom':
      zoomen(b.tabId, b.richtung);
      return;
    case 'navigieren':
      tm.navigieren(b.tabId, b.eingabe);
      return;
    case 'ruhenUmschalten': {
      zustand = ruhenUmschalten(zustand, b.kundeId);
      if (zustand.kunden.find((k) => k.id === b.kundeId)?.ruhend) kundeRuhen(b.kundeId);
      aenderung();
      return;
    }
    case 'seitenleisteUmschalten':
      zustand = seitenleisteUmschalten(zustand);
      aenderung();
      return;
    case 'favoritenleisteUmschalten':
      zustand = favoritenleisteUmschalten(zustand);
      aenderung();
      return;
    case 'seitenBereich':
      tm.seitenBereich({ x: b.x, y: b.y, width: b.width, height: b.height });
      blase?.bereichSetzen({ x: b.x, y: b.y, width: b.width, height: b.height });
      return;
    case 'favoritSetzen': {
      // Adresse und Anwender stammen aus dem eigenen Tab-Zustand, nicht aus dem Befehl.
      const t = zustand.tabs.find((x) => x.id === b.tabId);
      const anwender = t ? anwenderSuchen(t.anwenderId) : undefined;
      if (!t || !anwender || t.url === 'about:blank') return;
      ergebnisUebernehmen(favoritSetzen(zustand, anwender.id, { titel: b.titel, url: t.url, ordner: b.ordner }));
      return;
    }
    case 'favoritUmbenennen':
      zustandAendern(favoritUmbenennen(zustand, b.anwenderId, b.url, b.titel));
      return;
    case 'favoritVerschieben':
      zustandAendern(favoritVerschieben(zustand, b.anwenderId, b.url, b.ordner));
      return;
    case 'favoritEntfernen':
      zustandAendern(favoritEntfernen(zustand, b.anwenderId, b.url));
      return;
    case 'ordnerAnlegen':
      ergebnisUebernehmen(ordnerAnlegen(zustand, b.anwenderId, b.name));
      return;
    case 'ordnerUmbenennen':
      ergebnisUebernehmen(ordnerUmbenennen(zustand, b.anwenderId, b.alt, b.neu));
      return;
    case 'ordnerEntfernen':
      zustandAendern(ordnerEntfernen(zustand, b.anwenderId, b.name));
      return;
    case 'favoritenMenue': {
      const anwender = anwenderSuchen(b.anwenderId);
      if (!anwender || !ui || ui.isDestroyed()) return;
      const vorlage = menueVorlage(anwender, b.ziel, {
        befehl: (x) => befehlAusfuehren(x),
        auffordern: aufforderungSenden,
        oeffnen: (url) => {
          // Nur der aktive normale Tab dieses Anwenders navigiert.
          const t = zustand.tabs.find((x) => x.id === zustand.aktiverTabId);
          if (!aktiverWegwerfId && t && t.anwenderId === anwender.id) tm.navigieren(t.id, url);
        },
      });
      if (vorlage.length === 0) return;
      menueZeigen(b, vorlage);
      return;
    }
    case 'anwenderLoeschen': {
      // Tabs zuerst schließen, dann Sitzungsdaten sofort leeren; der Ordner folgt beim nächsten Start.
      for (const t of zustand.tabs.filter((x) => x.anwenderId === b.anwenderId)) tm.schliessen(t.id);
      const vorher = zustand.ausstehendeLoeschungen.length;
      zustand = anwenderLoeschen(zustand, b.anwenderId);
      leeren(zustand.ausstehendeLoeschungen.slice(vorher));
      if (!aktiverWegwerfId && !zustand.aktiverTabId && zustand.aktiverKundeId) {
        const letzter = letzterTab(zustand.aktiverKundeId);
        if (letzter) tabAktivieren(letzter);
      }
      aenderung();
      return;
    }
    case 'kundeLoeschen': {
      const kunde = zustand.kunden.find((k) => k.id === b.kundeId);
      if (!kunde) return;
      wegwerfTabsSchliessen(kunde.id);
      for (const d of downloads.laufendeVon(kunde.id)) laufendeDownloads.get(d)?.cancel();
      downloads.kundeEntfernen(kunde.id);
      const ids = new Set(kunde.anwender.map((a) => a.id));
      for (const t of zustand.tabs.filter((x) => ids.has(x.anwenderId))) tm.schliessen(t.id);
      const vorher = zustand.ausstehendeLoeschungen.length;
      zustand = kundeLoeschen(zustand, b.kundeId);
      leeren(zustand.ausstehendeLoeschungen.slice(vorher));
      if (!zustand.aktiverKundeId && zustand.kunden.length > 0) {
        zustand = { ...zustand, aktiverKundeId: zustand.kunden[0].id };
        const letzter = letzterTab(zustand.kunden[0].id);
        if (letzter) tabAktivieren(letzter);
      }
      aenderung();
      return;
    }
    case 'exportieren':
      void exportDialog();
      return;
    case 'importieren':
      void importDialog();
      return;
  }
}

// ---------- Export und Import ----------

const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
const JSON_FILTER = [{ name: 'Kundenliste (JSON)', extensions: ['json'] }];

/** Schreibt die Kundenliste; Rückgabe: Fehlertext oder null. Keine Dateiinhalte in Logs. */
function exportSchreiben(pfad: string): string | null {
  try {
    fs.writeFileSync(pfad, exportieren(zustand), 'utf8');
    hinweisZeigen('Kundenliste exportiert.');
    return null;
  } catch {
    const t = 'Die Kundenliste konnte nicht geschrieben werden.';
    hinweisZeigen(t);
    return t;
  }
}

/** Liest und übernimmt eine Kundenliste; Rückgabe: Meldung für die Oberfläche. */
function importLesen(pfad: string): string {
  let text: string;
  try {
    if (fs.statSync(pfad).size > IMPORT_MAX_BYTES) throw new Error('zu groß');
    text = fs.readFileSync(pfad, 'utf8');
  } catch {
    const t = 'Die Datei konnte nicht gelesen werden.';
    hinweisZeigen(t);
    return t;
  }
  try {
    const r = importieren(zustand, text);
    zustand = r.z;
    if (!zustand.kunden.some((k) => k.id === zustand.aktiverKundeId)) zustand = { ...zustand, aktiverKundeId: zustand.kunden[0]?.id ?? null };
    aenderung();
    const t = `Import: ${r.neu} neu, ${r.uebersprungen} übersprungen.`;
    hinweisZeigen(t);
    return t;
  } catch (e) {
    const t = e instanceof Error ? e.message : 'Import fehlgeschlagen.';
    hinweisZeigen(t);
    return t;
  }
}

async function exportDialog(): Promise<void> {
  try {
    const opt = { title: 'Kundenliste exportieren', defaultPath: 'kundenliste.json', filters: JSON_FILTER };
    const r = ui ? await dialog.showSaveDialog(ui, opt) : await dialog.showSaveDialog(opt);
    if (r.canceled || !r.filePath) return;
    exportSchreiben(r.filePath);
  } catch {
    hinweisZeigen('Der Dialog zum Exportieren konnte nicht geöffnet werden.');
  }
}

async function downloadOrdnerDialog(kundeId: Id): Promise<void> {
  try {
    const opt = { title: 'Download-Ordner wählen', properties: ['openDirectory' as const, 'createDirectory' as const] };
    const r = ui ? await dialog.showOpenDialog(ui, opt) : await dialog.showOpenDialog(opt);
    if (r.canceled || r.filePaths.length === 0) return;
    const k = zustand.kunden.find((x) => x.id === kundeId);
    if (!k) return;
    zustand = kundeAendern(zustand, kundeId, { name: k.name, kuerzel: k.kuerzel, farbe: k.farbe, downloadOrdner: r.filePaths[0] });
    aenderung();
  } catch (e) {
    console.error('Download-Ordner-Dialog fehlgeschlagen:', e instanceof Error ? e.name : 'Fehler');
    hinweisZeigen('Der Dialog zum Wählen des Ordners konnte nicht geöffnet werden.');
  }
}

async function importDialog(): Promise<void> {
  try {
    const opt = { title: 'Kundenliste importieren', filters: JSON_FILTER, properties: ['openFile' as const] };
    const r = ui ? await dialog.showOpenDialog(ui, opt) : await dialog.showOpenDialog(opt);
    if (r.canceled || r.filePaths.length === 0) return;
    importLesen(r.filePaths[0]);
  } catch {
    hinweisZeigen('Der Dialog zum Importieren konnte nicht geöffnet werden.');
  }
}

/** Kunde einer Sitzung: Anwender-Partition oder Wegwerf-Partition eines offenen Tabs; sonst null. */
function kundeFuerPartition(partition: string) {
  for (const k of zustand.kunden) if (k.anwender.some((a) => partitionFuer(k.id, a.id) === partition)) return k;
  for (const w of wegwerfTabs.values()) if (w.partition === partition) return zustand.kunden.find((k) => k.id === w.kundeId) ?? null;
  return null;
}

function kundeVonTab(tabId: string) {
  const w = wegwerfTabs.get(tabId);
  const tab = zustand.tabs.find((t) => t.id === tabId);
  return zustand.kunden.find((k) => (w ? k.id === w.kundeId : k.anwender.some((a) => a.id === tab?.anwenderId)));
}

/** Speicherverbrauch aller geladenen Tabs; gemessen wird nur bei diesem Aufruf. */
function speicherBericht(): string {
  const tabs: TabSpeicher[] = [
    ...zustand.tabs.map((t) => ({ id: t.id, titel: t.titel, kuerzel: anwenderSuchen(t.anwenderId)?.kuerzel ?? '?' })),
    ...[...wegwerfTabs].map(([id, w]) => ({ id, titel: w.titel, kuerzel: 'W' })),
  ].flatMap((t) => {
    const wc = tabManager?.contents(t.id);
    const kunde = kundeVonTab(t.id);
    return wc && !wc.isDestroyed() && kunde ? [{ kunde: kunde.name, kuerzel: t.kuerzel, titel: t.titel, pid: wc.getOSProcessId() }] : [];
  });
  return speicherText(tabs, new Map(app.getAppMetrics().map((m) => [m.pid, m.memory.workingSetSize])));
}

/** Titelpräfix „<Kunde> · <Anwender-Kürzel>“ und Kundenfarbe für Pop-ups eines Tabs. */
function popupStil(tabId: string): { praefix: string; farbe: string } | null {
  const w = wegwerfTabs.get(tabId);
  const tab = zustand.tabs.find((t) => t.id === tabId);
  const kunde = kundeVonTab(tabId);
  if (!kunde) return null;
  const kuerzel = w ? 'Wegwerf' : (kunde.anwender.find((a) => a.id === tab?.anwenderId)?.kuerzel ?? '');
  return { praefix: `${kunde.name} · ${kuerzel}`, farbe: kunde.farbe };
}

/**
 * Wartet, bis der Aufruf aus `app.evaluate` (Playwright, Node-Inspektor) verlassen ist: `closeDevTools()` direkt darin
 * bringt Electron 45 kurz nach dem Öffnen der DevTools zum Absturz (SIGTRAP, F-13).
 */
function ausserhalbInspektor(): Promise<void> {
  return new Promise((r) => setImmediate(r));
}

function testhakenInstallieren(tm: TabManager): void {
  const hook = {
    anwenderIds: (): string[] => zustand.kunden.flatMap((k) => k.anwender.map((a) => a.id)),
    oeffneTab(anwenderId: string, url: string): Promise<string> {
      return new Promise((ok, fehler) => {
        const tabId = tabOeffnen(anwenderId, url);
        const wc = tabId ? tm.contents(tabId) : null;
        if (!tabId || !wc) return fehler(new Error('Tab nicht geöffnet'));
        wc.once('did-finish-load', () => ok(tabId));
        wc.once('did-fail-load', () => fehler(new Error('Laden fehlgeschlagen')));
      });
    },
    oeffneWegwerfTab(kundeId: string, url: string): Promise<string> {
      return new Promise((ok, fehler) => {
        const tabId = wegwerfTabOeffnen(kundeId, url);
        const wc = tabId ? tm.contents(tabId) : null;
        if (!tabId || !wc) return fehler(new Error('Tab nicht geöffnet'));
        wc.once('did-finish-load', () => ok(tabId));
        wc.once('did-fail-load', () => fehler(new Error('Laden fehlgeschlagen')));
      });
    },
    wegwerfTabIds: (): string[] => [...wegwerfTabs.keys()],
    istGeladen: (tabId: string): boolean => tm.istGeladen(tabId),
    /** Wie der Befehl der Oberfläche: Kunde ruhen lassen (schaltet `ruhend` um). */
    kundeRuhen: (kundeId: string): void => befehlAusfuehren({ art: 'ruhenUmschalten', kundeId }),
    ruhenUmschalten: (kundeId: string): void => befehlAusfuehren({ art: 'ruhenUmschalten', kundeId }),
    zurueck: (tabId: string): void => befehlAusfuehren({ art: 'zurueck', tabId }),
    tabWaehlen: (tabId: string): void => befehlAusfuehren({ art: 'tabWaehlen', tabId }),
    tabs: (): { id: string; anwenderId: string; geschlafen: boolean }[] =>
      zustand.tabs.map((t) => ({ id: t.id, anwenderId: t.anwenderId, geschlafen: t.geschlafen })),
    aktiverTabId: (): string | null => zustand.aktiverTabId,
    /** Schwelle über die Einstellung setzen (Minuten, auch Bruchteile), Alter des Tabs setzen, Prüfung sofort. */
    schlafPruefen(minuten: number, tabId: string, minutenAlt: number): void {
      zustand = {
        ...zustand,
        einstellungen: { ...zustand.einstellungen, tabSchlafMinuten: minuten },
        tabs: zustand.tabs.map((t) => (t.id === tabId ? { ...t, zuletztAngesehen: Date.now() - minutenAlt * 60_000 } : t)),
      };
      schlafPruefen();
    },
    auswerten(tabId: string, code: string): Promise<unknown> {
      const wc = tm.contents(tabId);
      return wc ? wc.executeJavaScript(code) : Promise.reject(new Error('Tab nicht geladen'));
    },
    /** Code im Rahmen eines Tabs (oder 'popup:<n>') ausführen, dessen Adresse `urlTeil` enthält; leer = Hauptrahmen. */
    rahmenAuswerten(ziel: string, urlTeil: string, code: string): Promise<unknown> {
      const m = /^popup:(\d+)$/.exec(ziel);
      const wc = m ? tm.popups()[Number(m[1])] : tm.contents(ziel);
      if (!wc) return Promise.reject(new Error('Tab nicht geladen'));
      const frame = urlTeil === '' ? wc.mainFrame : wc.mainFrame.framesInSubtree.find((f) => f.url.includes(urlTeil));
      return frame ? frame.executeJavaScript(code) : Promise.reject(new Error('Rahmen nicht gefunden'));
    },
    /** Den Inhalt eines Tabs fokussieren (wie ein Klick in die Seite). */
    tabFokus(tabId: string): void {
      tm.contents(tabId)?.focus();
    },
    /** Ein Pop-up fokussieren; `focus` des Fensters wird zusätzlich selbst ausgelöst (unabhängig vom Fenstermanager). */
    fensterFokus(index: number): void {
      const wc = tm.popups()[index];
      const fenster = wc ? BrowserWindow.fromWebContents(wc) : null;
      if (!fenster) return;
      fenster.focus();
      // Der echte Fokus hängt vom Betriebssystem ab (andere Anwendung im Vordergrund): den Weg der App selbst gehen.
      fenster.emit('focus');
    },
    schliessen(tabId: string): void {
      befehlAusfuehren({ art: 'tabSchliessen', tabId });
    },
    /** Wie der Befehl der Oberfläche; wartet, bis Sitzungsdaten geleert und der Zustand gespeichert sind. */
    async loeschen(art: 'anwender' | 'kunde', id: string): Promise<void> {
      befehlAusfuehren(art === 'anwender' ? { art: 'anwenderLoeschen', anwenderId: id } : { art: 'kundeLoeschen', kundeId: id });
      await loeschLauf;
    },
    ausstehend: (): string[] => zustand.ausstehendeLoeschungen,
    /** Cookies jetzt sichern und danach aus der Sitzung entfernen: nur die Sicherung kann sie zurückbringen. */
    async cookiesSichernUndLeeren(kundeId: string, anwenderId: string): Promise<void> {
      const p = partitionFuer(kundeId, anwenderId);
      await cookiesJetztSichern();
      await speicher?.speichern(zustand);
      const s = sitzungFuer(p);
      await s.clearStorageData({ storages: ['cookies'] });
      s.flushStorageData();
      await s.cookies.flushStore();
    },
    async cookieAnzahl(kundeId: string, anwenderId: string): Promise<number> {
      return (await sitzungFuer(partitionFuer(kundeId, anwenderId)).cookies.get({})).length;
    },
    downloadOrdnerSetzen(kundeId: string, ordner: string): void {
      zustand = { ...zustand, kunden: zustand.kunden.map((k) => (k.id === kundeId ? { ...k, downloadOrdner: ordner } : k)) };
    },
    /** Wie der Befehl, aber mit festem Pfad statt Dialog. */
    exportNach: async (pfad: string): Promise<string | null> => exportSchreiben(pfad),
    importVon: async (pfad: string): Promise<string> => importLesen(pfad),
    downloadOrdnerVon: (kundeId: string): string | null => zustand.kunden.find((k) => k.id === kundeId)?.downloadOrdner ?? null,
    favoritenAnzahl: (anwenderId: string): number =>
      zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === anwenderId)?.favoriten.length ?? 0,
    /** Legt n synthetische Favoriten an (über das Modell). */
    favoritenFuellen(anwenderId: string, n: number): void {
      for (let i = 0; i < n; i++) zustand = favoritSetzen(zustand, anwenderId, { titel: `F${i}`, url: `https://f${i}.example.test/`, ordner: null }).z;
    },
    favoritenTitel: (anwenderId: string): string[] =>
      zustand.kunden.flatMap((k) => k.anwender).find((a) => a.id === anwenderId)?.favoriten.map((f) => `${f.ordner ?? ''}/${f.titel}`) ?? [],
    letztesMenue: (): Befehl | null => letztesMenueBefehl,
    menuePunkte: (): string[] => letzteMenueVorlage.map((p) => p.label ?? ''),
    menuePunktWaehlen(label: string): void {
      const punkt = letzteMenueVorlage.find((p) => p.label === label);
      if (!punkt?.click) throw new Error('Menüpunkt fehlt');
      (punkt.click as () => void)();
    },
    eigeneFenster: (): string[] => [...eigeneFenster.keys()],
    eigenesFensterTitel: (tabId: string): string | null => eigeneFenster.get(tabId)?.fenster.getTitle() ?? null,
    eigenesFensterGroesse(tabId: string, breite: number, hoehe: number): void {
      eigeneFenster.get(tabId)?.fenster.setContentSize(breite, hoehe);
    },
    /** Wie der Schließen-Knopf des Fensters. */
    eigenesFensterSchliessen: (tabId: string): void => eigeneFenster.get(tabId)?.fenster.close(),
    /** Welches Fenster für das Menü den Fokus hat: eigenes Fenster dieses Tabs, null = Hauptfenster. */
    menueFokus(tabId: string | null): void {
      testFokus = tabId;
    },
    auffordern: (a: Aufforderung): void => aufforderungSenden(a),
    ansichtLage: (tabId: string) => tm.lage(tabId),
    kundenNamen: (): string[] => zustand.kunden.map((k) => k.name),
    hinweis: (): string | null => meldung,
    downloads: () => downloads.ansicht(),
    blaseOffen: (): boolean => blase?.istOffen() ?? false,
    blaseAuswerten(code: string): Promise<unknown> {
      const wc = blase?.contents();
      return wc ? wc.executeJavaScript(code) : Promise.reject(new Error('Keine Blase'));
    },
    hinweisLoeschen(): void {
      meldung = null;
    },
    popupAnzahl: (): number => tm.popups().length,
    popupTitel: (index: number): string | null => {
      const wc = tm.popups()[index];
      return wc ? (BrowserWindow.fromWebContents(wc)?.getTitle() ?? null) : null;
    },
    cookieSchonung: (): Schonung => cookieSchonung,
    aktiverKundeId: (): string | null => zustand.aktiverKundeId,
    wegwerfAktiv: (): string | null => aktiverWegwerfId,
    devtoolsOffen: (tabId: string): boolean => tm.contents(tabId)?.isDevToolsOpened() ?? false,
    uiDevtoolsOffen: (): boolean => ui?.webContents.isDevToolsOpened() ?? false,
    /** Versuch, die DevTools der Oberfläche zu öffnen (Menü-Weg); muss wirkungslos bleiben. */
    uiDevtoolsVersuch(): void {
      ui?.webContents.openDevTools();
    },
    /** Ist die Ansicht dieses Tabs als Quelle der DevTools-Taste gültig (nur der sichtbare Tab)? */
    devtoolsQuelleGueltig: (tabId: string): boolean => {
      const wc = tm.contents(tabId);
      return !!wc && tm.devtoolsZiel(wc, null) !== null;
    },
    /** Löst das Kürzel in der Oberfläche ('ui') oder in der Ansicht eines Tabs aus; Taste 'F12', 'I' oder 'K' mit Plattform-Modifikatoren. */
    async kuerzelAusloesen(quelle: string, taste: 'F12' | 'I' | 'K'): Promise<void> {
      await ausserhalbInspektor();
      const wc = quelle === 'ui' ? ui?.webContents : tm.contents(quelle);
      if (!wc) return;
      const mac = process.platform === 'darwin';
      const modifiers: ('meta' | 'alt' | 'control' | 'shift')[] = taste === 'F12' ? [] : taste === 'K' ? [mac ? 'meta' : 'control'] : mac ? ['meta', 'alt'] : ['control', 'shift'];
      wc.sendInputEvent({ type: 'keyDown', keyCode: taste, modifiers });
    },
    zoom: (tabId: string): number => Math.round((tm.contents(tabId)?.getZoomFactor() ?? 0) * 100) / 100,
    uiZoom: (): number => ui?.webContents.getZoomFactor() ?? 0,
    popupZoom: (index: number): number => Math.round((tm.popups()[index]?.getZoomFactor() ?? 0) * 100) / 100,
    /** Zoomtaste in Oberfläche ('ui'), Pop-up ('popup:<n>') oder Tab. */
    zoomTasteDruecken(quelle: string, taste: string): void {
      const m = /^popup:(\d+)$/.exec(quelle);
      const wc = quelle === 'ui' ? ui?.webContents : m ? tm.popups()[Number(m[1])] : tm.contents(quelle);
      wc?.sendInputEvent({ type: 'keyDown', keyCode: taste, modifiers: [process.platform === 'darwin' ? 'meta' : 'control'] });
    },
    /** Strg+Mausrad. Am Mac meldet Chromium dafür kein `zoom-changed` (gemessen 23.12.2026): dort das Ereignis selbst auslösen. */
    zoomRad(tabId: string): void {
      const wc = tm.contents(tabId);
      if (process.platform === 'darwin') wc?.emit('zoom-changed', {}, 'in');
      else wc?.sendInputEvent({ type: 'mouseWheel', x: 50, y: 50, deltaX: 0, deltaY: 120, wheelTicksY: 1, modifiers: ['control'] });
    },
    /** Eintrag des Anwendungsmenüs auslösen; Kürzel selbst kommen im Test nicht am Menü an. */
    appMenueKlick(id: string): void {
      const punkt = Menu.getApplicationMenu()?.getMenuItemById(id);
      if (!punkt) throw new Error('Menüpunkt fehlt');
      punkt.click();
    },
    absturz: (tabId: string): void => tm.contents(tabId)?.forcefullyCrashRenderer(),
    /** Seite wirklich blockieren; Chromium meldet das erst nach etwa 30 s, deshalb das Ereignis selbst auslösen. */
    haengen(tabId: string): void {
      const wc = tm.contents(tabId);
      void wc?.executeJavaScript('for(;;){}').catch(() => undefined);
      setTimeout(() => wc?.emit('unresponsive'), 200);
    },
    speicherBericht: (): string => speicherBericht(),
    standSenden: (): void => senden(),
    rechtsklick(tabId: string, x: number, y: number): void {
      letzteMenueVorlage = [];
      const wc = tm.contents(tabId);
      wc?.sendInputEvent({ type: 'mouseDown', button: 'right', x, y, clickCount: 1 });
      wc?.sendInputEvent({ type: 'mouseUp', button: 'right', x, y, clickCount: 1 });
    },
    async devtoolsSchliessen(): Promise<void> {
      await ausserhalbInspektor();
      for (const t of zustand.tabs) {
        const wc = tm.contents(t.id);
        if (wc?.isDevToolsOpened()) wc.closeDevTools();
      }
    },
    popupAuswerten(index: number, code: string): Promise<unknown> {
      const wc = tm.popups()[index];
      return wc ? wc.executeJavaScript(code) : Promise.reject(new Error('Kein Pop-up'));
    },
  };
  (globalThis as unknown as { __kbTest: typeof hook }).__kbTest = hook;
}

function fensterOeffnen(): void {
  const unsichtbar = unsichtbarModus();
  const fenster = new BrowserWindow({
    show: !unsichtbar,
    width: 1440,
    height: 900,
    title: 'Mandant-Tenant-Browser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: false,
      backgroundThrottling: !unsichtbar,
    },
  });
  ui = fenster;
  fenster.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fenster.webContents.on('will-navigate', (e) => e.preventDefault());
  fenster.webContents.on('did-finish-load', senden);
  void fenster.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  const tm = new TabManager(fenster, ereignisBehandeln, popupStil);
  tabManager = tm;
  blase = new Downloadblase((fokus) => {
    const { ansicht, view } = blasenAnsichtErzeugen(fenster, fokus);
    tm.obenHalten(view);
    return ansicht;
  }, oberflaecheSenden);
  schlafTimerStoppen();
  schlafTimer = setInterval(schlafPruefen, SCHLAF_PRUEFUNG_MS);
  // Windows: Abmelden oder Herunterfahren löst kein before-quit aus; hier nur sichern, nie blockieren.
  fenster.on('session-end', () => {
    sitzungenSpuelen();
    void cookiesJetztSichern();
    void speicher?.leeren().catch(() => console.error('Zustand konnte beim Abmelden nicht gespeichert werden.'));
  });
  fenster.once('closed', () => {
    // Die Tab-Liste bleibt im Zustand; beim Aktivieren wird sie neu geöffnet. Wegwerf-Tabs verfallen.
    schlafTimerStoppen();
    for (const p of new Set([...wegwerfTabs.values()].map((e) => e.partition))) void sitzungLeeren(p);
    wegwerfTabs.clear();
    aktiverWegwerfId = null;
    blase?.zerstoeren();
    blase = null;
    tabManager = null;
    ui = null;
    speicher?.speichernVerzoegert(zustand);
  });
  if (process.env.KB_TESTSEED === '1' && app.isPackaged === false) {
    if (zustand.kunden.length === 0) testsaatLegen();
    testhakenInstallieren(tabManager);
  }
  if (!zustand.kunden.some((k) => k.id === zustand.aktiverKundeId)) {
    zustand = { ...zustand, aktiverKundeId: zustand.kunden[0]?.id ?? null };
  }
  if (!zustand.tabs.some((t) => t.id === zustand.aktiverTabId)) zustand = { ...zustand, aktiverTabId: null };
  aenderung(false);
}

let cookieSchonung: Schonung = { alles: false, partitionen: [] };
const cookieDatei = () => path.join(app.getPath('userData'), 'sitzungscookies.bin');

/** Anwender-Partitionen des aktuellen Zustands, ohne zur Löschung vorgemerkte (nie Wegwerf-Partitionen). */
function anwenderPartitionen(): string[] {
  const weg = new Set(zustand.ausstehendeLoeschungen);
  return zustand.kunden.flatMap((k) => k.anwender.map((a) => partitionFuer(k.id, a.id))).filter((p) => !weg.has(p));
}

/** Alles, was die Cookie-Datei schreibt (Sichern, Entfernen), läuft nacheinander: gleiche Datei, gleiche .tmp-Datei. */
const cookieDateiAufgabe = nacheinander();

/** Sitzungs-Cookies sichern, eingereiht hinter jede andere Arbeit an der Cookie-Datei. Wirft nie. */
function cookiesJetztSichern(): Promise<void> {
  return cookieDateiAufgabe(() =>
    cookiesSichern(anwenderPartitionen(), safeStorageVerschluesselung(), cookieDatei(), undefined, cookieSchonung),
  ).catch(() => console.error('Sitzungs-Cookies konnten nicht gesichert werden.'));
}

/** Zustand sichern und Sitzungsdaten auf die Platte schreiben, bevor die App endet. */
async function abschliessen(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([
        loeschLauf.then(async () => {
          // Eigene Zeitgrenze, damit eine langsame Cookie-Sicherung das Speichern des Zustands nie verhindert.
          await Promise.race([cookiesJetztSichern(), new Promise<void>((r) => setTimeout(r, 2500))]);
        }),
        // Der Zustand wird immer geschrieben und wartet nicht hinter dem Löschlauf.
        speicher?.leeren(),
      ]),
      new Promise<void>((r) => setTimeout(r, 4000)),
    ]);
  } catch {
    console.error('Zustand konnte beim Beenden nicht gespeichert werden.');
  }
  sitzungenSpuelen();
}

downloadAufloeserSetzen(kundeFuerPartition, () => zustand.kunden);
downloadBeobachterSetzen((item, kunde, ziel) => downloadErfasst(item, kunde?.id ?? null, ziel));
externFragerSetzen(async (schema, kunde) => {
  // Nur Schema und Kunde, nie die Adresse (Query kann Daten enthalten); Vorgabe ist Ablehnen.
  const opt = {
    type: 'question' as const,
    message: kunde ? `Eine Seite von „${kunde.name}“ möchte ein externes Programm öffnen.` : 'Eine Seite möchte ein externes Programm öffnen.',
    detail: `Schema: ${schema}`,
    buttons: ['Ablehnen', 'Öffnen'],
    defaultId: 0,
    cancelId: 0,
  };
  const r = ui && !ui.isDestroyed() ? await dialog.showMessageBox(ui, opt) : await dialog.showMessageBox(opt);
  return r.response === 1;
});

// Kein Zertifikat automatisch wählen: Electron nähme sonst das erste des Systems, für jede Partition (Version 1: ablehnen).
app.on('select-client-certificate', (e, _wc, _url, _liste, callback) => {
  e.preventDefault();
  callback();
});

app.on('second-instance', () => {
  // Während des Starts öffnet whenReady das Fenster selbst; ein zweites wäre doppelt.
  if (!bereit) return;
  if (!ui || ui.isDestroyed()) {
    fensterOeffnen();
    return;
  }
  if (unsichtbarModus()) return;
  if (ui.isMinimized()) ui.restore();
  ui.show();
  ui.focus();
});
if (process.env.KB_TESTSEED === '1' && app.isPackaged === false && process.env.KB_TEST_DOWNLOADS) {
  app.setPath('downloads', process.env.KB_TEST_DOWNLOADS);
}

if (unsichtbarModus() && process.platform === 'darwin') {
  // Kein Dock-Symbol, keine Aktivierung der App während E2E.
  app.setActivationPolicy('accessory');
}

/** F12 oder Cmd+Opt+I (macOS) bzw. Ctrl+Shift+I (sonst). */
function devtoolsKuerzel(input: Electron.Input): boolean {
  const k = input.key.toLowerCase();
  if (k === 'f12') return !input.control && !input.meta && !input.alt && !input.shift;
  if (k !== 'i') return false;
  return process.platform === 'darwin'
    ? input.meta && input.alt && !input.control && !input.shift
    : input.control && input.shift && !input.alt && !input.meta;
}

/** Schnellsuche nur aus der Oberfläche oder dem sichtbaren Tab, nicht aus Pop-ups oder DevTools-Fenstern. */
function sucheOeffnen(quelle: WebContents): boolean {
  if (!ui || ui.isDestroyed() || !tabManager) return false;
  const aktiv = aktiverWegwerfId ?? zustand.aktiverTabId;
  if (quelle !== ui.webContents && (!aktiv || tabManager.contents(aktiv) !== quelle)) return false;
  ui.webContents.focus();
  aufforderungSenden({ art: 'sucheOeffnen' });
  return true;
}

// Tastenkürzel Seitenleiste (CmdOrCtrl+Shift+S) und Schnellsuche (CmdOrCtrl+K): auch wenn eine Seitenansicht den Fokus hat.
app.on('web-contents-created', (_e, wc) => {
  wc.on('before-input-event', (ev, input) => {
    if (input.type === 'keyDown' && devtoolsKuerzel(input) && tabManager) {
      ev.preventDefault();
      const ziel = tabManager.devtoolsZiel(wc, ui && !ui.isDestroyed() ? ui.webContents : null);
      if (ziel) devtoolsUmschalten(ziel);
      return;
    }
    const zoom = zoomTaste(input, process.platform === 'darwin');
    if (zoom) {
      // preventDefault hält auch die Zoom-Einträge des Menüs an; die Oberfläche zoomt nie.
      if (zoomTasteAusfuehren(wc, zoom)) ev.preventDefault();
      return;
    }
    const mod = process.platform === 'darwin' ? input.meta : input.control;
    if (input.type === 'keyDown' && mod && input.shift && !input.alt && input.key.toLowerCase() === 's') {
      ev.preventDefault();
      if (tabManager) befehlAusfuehren({ art: 'seitenleisteUmschalten' });
    }
    const andere = process.platform === 'darwin' ? input.control : input.meta;
    if (input.type === 'keyDown' && mod && !andere && !input.shift && !input.alt && input.key.toLowerCase() === 'k') {
      if (sucheOeffnen(wc)) ev.preventDefault();
    }
  });
});

app.on('before-quit', (e) => {
  // Eine abgewiesene zweite Instanz darf weder Zustand noch Cookie-Sicherung anfassen.
  if (!einzigeInstanz || beendet) return;
  beendet = true;
  schlafTimerStoppen();
  e.preventDefault();
  void abschliessen().finally(() => app.quit());
});

app.whenReady().then(async () => {
  if (!einzigeInstanz) return;
  googleFreiNachStart();
  speicher = new ZustandsSpeicher(path.join(app.getPath('userData'), 'zustand.bin'), safeStorageVerschluesselung());
  const geladen = await speicher.laden();
  zustand = geladen.zustand;
  ladeHinweis = geladen.hinweis;
  // Vor jeder Sitzung: Ordner gelöschter Anwender entfernen (sonst hielte Chromium sie offen).
  const erledigt = await ausstehendeEntfernen(app.getPath('userData'), zustand.ausstehendeLoeschungen);
  if (erledigt.length > 0) {
    zustand = loeschungenErledigt(zustand, erledigt);
    await speicher.speichern(zustand).catch(() => console.error('Zustand konnte nach dem Löschen nicht gespeichert werden.'));
  }
  // Sitzungs-Cookies zurück, bevor ein Tab lädt (Chromium behält Cookies ohne Ablaufdatum nicht über den Neustart).
  await cookiesEntfernen(safeStorageVerschluesselung(), cookieDatei(), [...erledigt, ...zustand.ausstehendeLoeschungen]);
  // Nicht normal geladener Zustand (leer, beiseitegelegt, gesperrt): die Sicherung darf nie schrumpfen.
  cookieSchonung = schonungNachStart(
    await cookiesWiederherstellen(safeStorageVerschluesselung(), cookieDatei(), anwenderPartitionen()),
    ladeHinweis === null,
  );
  ipcRegistrieren(() => ui?.webContents ?? null, befehlAusfuehren);
  ipcBlaseRegistrieren(() => blase?.contents() ?? null, blasenBefehlAusfuehren);
  ipcTabfensterRegistrieren(function* () {
    for (const [tabId, f] of eigeneFenster) yield [tabId, f.leiste];
  }, tabfensterBefehlAusfuehren);
  ipcAnfragenRegistrieren(() => ui?.webContents ?? null, {
    anmeldedatenLesen: (id) => {
      const a = zustand.kunden.flatMap((k) => k.anwender).find((x) => x.id === id);
      if (!a) return null;
      return anmeldedatenBereinigen(a.anmeldedaten) ?? { anmeldename: '', passwort: '', seiten: [] };
    },
    anmeldungZiel: anmeldungZielzeile,
  });
  appMenueSetzen();
  fensterOeffnen();
  bereit = true;
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) fensterOeffnen();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
