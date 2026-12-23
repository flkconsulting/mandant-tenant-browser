import type { MenuItemConstructorOptions } from 'electron';
import type { ZoomRichtung } from '../shared/api';

export interface MenueAktionen {
  neuerTab(): void;
  tabSchliessen(): void;
  tabWechseln(schritt: 1 | -1): void;
  neuLaden(ohneCache: boolean): void;
  zoom(richtung: ZoomRichtung): void;
  kundenSuche(): void;
  seitensuche(): void;
  weitersuchen(richtung: 'weiter' | 'zurueck'): void;
  seitenleiste(): void;
  devtools(): void;
  alsPdf(): void;
  speicher(): void;
}

/**
 * Anwendungsmenü (reine Daten). Es ersetzt das Standardmenü von Electron, dessen „Neu laden“, „Zoom“ und „Schließen“
 * auf Oberfläche und Fenster statt auf den Tab wirkten. Zoom, Suche, Seitenleiste und DevTools
 * behandelt main.ts schon als Tastenereignis: `registerAccelerator: false` verhindert die doppelte Auslösung unter Windows,
 * am Mac hält das `preventDefault` dort den Menüeintrag an.
 */
export function appMenueVorlage(mac: boolean, name: string, a: MenueAktionen): MenuItemConstructorOptions[] {
  const trenner: MenuItemConstructorOptions = { type: 'separator' };
  const app: MenuItemConstructorOptions = {
    label: name,
    submenu: [
      { role: 'about', label: `Über ${name}` },
      trenner,
      { role: 'hide', label: `${name} ausblenden` },
      { role: 'hideOthers', label: 'Andere ausblenden' },
      { role: 'unhide', label: 'Alle einblenden' },
      trenner,
      { role: 'quit', label: `${name} beenden` },
    ],
  };
  return [
    ...(mac ? [app] : []),
    {
      label: 'Datei',
      submenu: [
        { id: 'neuerTab', label: 'Neuer Tab', accelerator: 'CmdOrCtrl+T', click: () => a.neuerTab() },
        { id: 'tabSchliessen', label: 'Tab schließen', accelerator: 'CmdOrCtrl+W', click: () => a.tabSchliessen() },
        trenner,
        { id: 'alsPdf', label: 'Seite als PDF sichern', accelerator: 'CmdOrCtrl+Shift+P', click: () => a.alsPdf() },
        trenner,
        { role: 'close', label: 'Fenster schließen', accelerator: 'CmdOrCtrl+Shift+W' },
        ...(mac ? [] : [{ role: 'quit', label: 'Beenden' } as const]),
      ],
    },
    {
      label: 'Bearbeiten',
      submenu: [
        { role: 'undo', label: 'Rückgängig' },
        { role: 'redo', label: 'Wiederholen' },
        trenner,
        { role: 'cut', label: 'Ausschneiden' },
        { role: 'copy', label: 'Kopieren' },
        { role: 'paste', label: 'Einfügen' },
        { role: 'pasteAndMatchStyle', label: 'Ohne Formatierung einfügen' },
        { role: 'selectAll', label: 'Alles auswählen' },
        trenner,
        { id: 'seitensuche', label: 'Auf der Seite suchen', accelerator: 'CmdOrCtrl+F', click: () => a.seitensuche() },
        { id: 'weitersuchen', label: 'Nächster Treffer', accelerator: 'CmdOrCtrl+G', click: () => a.weitersuchen('weiter') },
        { id: 'zuruecksuchen', label: 'Vorheriger Treffer', accelerator: 'CmdOrCtrl+Shift+G', click: () => a.weitersuchen('zurueck') },
      ],
    },
    {
      label: 'Ansicht',
      submenu: [
        { id: 'neuLaden', label: 'Neu laden', accelerator: 'CmdOrCtrl+R', click: () => a.neuLaden(false) },
        { id: 'neuLadenOhneCache', label: 'Ohne Zwischenspeicher neu laden', accelerator: 'CmdOrCtrl+Shift+R', click: () => a.neuLaden(true) },
        trenner,
        { id: 'zoomGroesser', label: 'Vergrößern', accelerator: 'CmdOrCtrl+Plus', registerAccelerator: false, click: () => a.zoom('groesser') },
        { id: 'zoomKleiner', label: 'Verkleinern', accelerator: 'CmdOrCtrl+-', registerAccelerator: false, click: () => a.zoom('kleiner') },
        { id: 'zoomNormal', label: 'Originalgröße', accelerator: 'CmdOrCtrl+0', registerAccelerator: false, click: () => a.zoom('zuruecksetzen') },
        trenner,
        { id: 'kundenSuche', label: 'Kunden und Anwender suchen', accelerator: 'CmdOrCtrl+K', registerAccelerator: false, click: () => a.kundenSuche() },
        { id: 'seitenleiste', label: 'Seitenleiste ein-/ausklappen', accelerator: 'CmdOrCtrl+Shift+S', registerAccelerator: false, click: () => a.seitenleiste() },
        { id: 'devtools', label: 'Entwicklerwerkzeuge des Tabs', accelerator: 'F12', registerAccelerator: false, click: () => a.devtools() },
        { id: 'speicher', label: 'Speicherverbrauch der Tabs …', click: () => a.speicher() },
        { role: 'togglefullscreen', label: 'Vollbild' },
      ],
    },
    {
      label: 'Tab',
      submenu: [
        { id: 'tabWeiter', label: 'Nächster Tab', accelerator: 'Ctrl+Tab', click: () => a.tabWechseln(1) },
        { id: 'tabZurueck', label: 'Vorheriger Tab', accelerator: 'Ctrl+Shift+Tab', click: () => a.tabWechseln(-1) },
      ],
    },
    {
      label: 'Fenster',
      submenu: [{ role: 'minimize', label: 'Minimieren' }, ...(mac ? [{ role: 'zoom', label: 'Zoomen' } as const, trenner, { role: 'front', label: 'Alle nach vorne bringen' } as const] : [])],
    },
  ];
}

/** Nachbar in der Reihenfolge der Tab-Leiste, am Ende wieder von vorn; null, wenn es keinen anderen Tab gibt. */
export function nachbarTab(ids: string[], aktiv: string | null, schritt: 1 | -1): string | null {
  if (ids.length === 0) return null;
  const i = aktiv ? ids.indexOf(aktiv) : -1;
  if (i < 0) return schritt === 1 ? ids[0] : ids[ids.length - 1];
  return ids.length === 1 ? null : ids[(i + schritt + ids.length) % ids.length];
}
