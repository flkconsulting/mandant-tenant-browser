import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import type { AppZustand, Id } from '../shared/model';
import { anwenderAnlegen, kundeAnlegen, leererZustand, tabHinzufuegen, tabSchliessen } from './model';
import { randomUUID } from 'node:crypto';
import { partitionFuer, wegwerfPartition } from './partition';
import { TabManager, type TabEreignis } from './tabs';
import { unsichtbarModus } from './unsichtbar';

// Zustand vorerst nur im Speicher; Anbindung an den verschlüsselten Speicher und die Oberfläche: Task 6.
let zustand: AppZustand = leererZustand();
let tabManager: TabManager | null = null;
// Wegwerf-Tabs nur im Hauptprozess; nie im AppZustand, nie auf der Platte.
const wegwerfTabs = new Map<string, { kundeId: Id; partition: string }>();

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
    { k: SAAT.k1, name: 'Testkunde Eins', anwender: [SAAT.k1a1, SAAT.k1a2] },
    { k: SAAT.k2, name: 'Testkunde Zwei', anwender: [SAAT.k2a1, SAAT.k2a2] },
  ];
  for (const n of neu) {
    const { z: z1, kunde } = kundeAnlegen(z, { name: n.name, farbe: '#336699', downloadOrdner: '' });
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
  zustand = z;
}

function tabOeffnen(anwenderId: Id, url: string): string | null {
  const tm = tabManager;
  if (!tm) return null;
  try {
    const kunde = zustand.kunden.find((k) => k.anwender.some((a) => a.id === anwenderId));
    if (!kunde) return null;
    const partition = partitionFuer(kunde.id, anwenderId);
    const { z, tab } = tabHinzufuegen(zustand, anwenderId, url, url);
    zustand = z;
    tm.oeffnen(tab.id, partition, url);
    tm.zeigen(tab.id);
    return tab.id;
  } catch {
    // Unbekannte oder ungültige ID: Tab nicht öffnen; keine Inhalte loggen.
    return null;
  }
}

function wegwerfTabOeffnen(kundeId: Id, url: string): string | null {
  const tm = tabManager;
  if (!tm || !zustand.kunden.some((k) => k.id === kundeId)) return null;
  const tabId = randomUUID();
  const partition = wegwerfPartition();
  wegwerfTabs.set(tabId, { kundeId, partition });
  tm.oeffnen(tabId, partition, url);
  tm.zeigen(tabId);
  return tabId;
}

function wegwerfTabsSchliessen(kundeId?: Id): void {
  for (const [tabId, w] of [...wegwerfTabs]) {
    if (kundeId !== undefined && w.kundeId !== kundeId) continue;
    tabManager?.schliessen(tabId);
    wegwerfTabs.delete(tabId);
  }
}

/** Ruhen eines Kunden; Task 7 ergänzt Anwender-Tabs und Sitzungsdaten. */
function kundeRuhen(kundeId: Id): void {
  wegwerfTabsSchliessen(kundeId);
}

function ereignisBehandeln(e: TabEreignis): void {
  if (e.art !== 'neuerTab') return;
  const ursprung = zustand.tabs.find((t) => t.id === e.ursprungTabId);
  if (ursprung) tabOeffnen(ursprung.anwenderId, e.url);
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
    kundeRuhen,
    auswerten(tabId: string, code: string): Promise<unknown> {
      const wc = tm.contents(tabId);
      return wc ? wc.executeJavaScript(code) : Promise.reject(new Error('Tab nicht geladen'));
    },
    schliessen(tabId: string): void {
      tm.schliessen(tabId);
      zustand = tabSchliessen(zustand, tabId);
    },
    popupAnzahl: (): number => tm.popups().length,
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
    title: 'Kunden-Browser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: !unsichtbar,
    },
  });
  void fenster.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  tabManager = new TabManager(fenster, ereignisBehandeln);
  fenster.once('closed', () => {
    wegwerfTabs.clear();
    tabManager = null;
    zustand = { ...zustand, tabs: [], aktiverTabId: null };
  });
  if (process.env.KB_TESTSEED === '1' && app.isPackaged === false) {
    if (zustand.kunden.length === 0) testsaatLegen();
    testhakenInstallieren(tabManager);
  }
}

if (unsichtbarModus() && process.platform === 'darwin') {
  // Kein Dock-Symbol, keine Aktivierung der App während E2E.
  app.setActivationPolicy('accessory');
}

app.whenReady().then(() => {
  fensterOeffnen();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) fensterOeffnen();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
