import type { MenuItemConstructorOptions } from 'electron';
import type { Aufforderung, Befehl, MenueZiel } from '../shared/api';
import type { Anwender, Favorit } from '../shared/model';

interface Helfer {
  befehl(b: Befehl): void;
  auffordern(a: Aufforderung): void;
  oeffnen(url: string): void;
}

/** In Menübeschriftungen ist `&` ein Tastenkürzel-Zeichen; `&&` zeigt es wörtlich. */
export const menueText = (s: string): string => s.replace(/&/g, '&&');

function favoritPunkte(anwender: Anwender, f: Favorit, h: Helfer): MenuItemConstructorOptions[] {
  const ziele: MenuItemConstructorOptions[] = [
    {
      label: 'Leiste',
      enabled: f.ordner !== undefined,
      click: () => h.befehl({ art: 'favoritVerschieben', anwenderId: anwender.id, url: f.url, ordner: null }),
    },
    ...anwender.favoritenOrdner.map(
      (o): MenuItemConstructorOptions => ({
        label: menueText(o),
        enabled: f.ordner !== o,
        click: () => h.befehl({ art: 'favoritVerschieben', anwenderId: anwender.id, url: f.url, ordner: o }),
      }),
    ),
  ];
  return [
    { label: 'Umbenennen …', click: () => h.auffordern({ art: 'favoritUmbenennen', anwenderId: anwender.id, url: f.url, titel: f.titel }) },
    { label: 'Verschieben nach', submenu: ziele },
    { type: 'separator' },
    { label: 'Entfernen', click: () => h.befehl({ art: 'favoritEntfernen', anwenderId: anwender.id, url: f.url }) },
  ];
}

/** Baut die Menüvorlage zu einem Rechtsklick-Ziel der Favoritenleiste (reine Daten, ohne Electron). */
export function menueVorlage(anwender: Anwender, ziel: MenueZiel, h: Helfer): MenuItemConstructorOptions[] {
  switch (ziel.art) {
    case 'favorit': {
      const f = anwender.favoriten.find((x) => x.url === ziel.url);
      return f ? favoritPunkte(anwender, f, h) : [];
    }
    case 'ordner': {
      if (!anwender.favoritenOrdner.includes(ziel.name)) return [];
      const name = ziel.name;
      return [
        { label: 'Umbenennen …', click: () => h.auffordern({ art: 'ordnerUmbenennen', anwenderId: anwender.id, name }) },
        { label: 'Neuer Ordner …', click: () => h.auffordern({ art: 'ordnerAnlegen', anwenderId: anwender.id }) },
        { label: 'Ordner entfernen', click: () => h.befehl({ art: 'ordnerEntfernen', anwenderId: anwender.id, name }) },
        { type: 'separator' },
        ...anwender.favoriten
          .filter((f) => f.ordner === name)
          .map((f): MenuItemConstructorOptions => ({ label: menueText(f.titel), submenu: favoritPunkte(anwender, f, h) })),
      ];
    }
    case 'ordnerOeffnen': {
      const punkte = anwender.favoriten
        .filter((f) => f.ordner === ziel.name)
        .map((f): MenuItemConstructorOptions => ({ label: menueText(f.titel), click: () => h.oeffnen(f.url) }));
      return punkte.length > 0 ? punkte : [{ label: '(leer)', enabled: false }];
    }
    case 'leiste':
      return [{ label: 'Neuer Ordner …', click: () => h.auffordern({ art: 'ordnerAnlegen', anwenderId: anwender.id }) }];
  }
}
