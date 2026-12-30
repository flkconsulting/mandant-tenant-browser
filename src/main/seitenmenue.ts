import type { ContextMenuParams, MenuItemConstructorOptions } from 'electron';

export type SeitenKlick = Pick<ContextMenuParams, 'linkURL' | 'mediaType' | 'hasImageContents' | 'srcURL' | 'isEditable' | 'selectionText'> & {
  editFlags: Pick<ContextMenuParams['editFlags'], 'canCut' | 'canCopy' | 'canPaste' | 'canSelectAll'>;
};

interface Helfer {
  linkOeffnen(url: string): void;
  textKopieren(text: string): void;
  bildKopieren(): void;
  bildSichern(url: string): void;
  ausschneiden(): void;
  kopieren(): void;
  einfuegen(): void;
  allesAuswaehlen(): void;
  zurueck(): void;
  vor(): void;
  neuLaden(): void;
  alsPdf(): void;
}

const web = (url: string): boolean => /^https?:\/\//i.test(url);

/** Rechtsklickmenü in einer Seite (reine Daten, ohne Electron). Jeder Bereich nur, wenn der Klick ihn hergibt. */
export function seitenMenueVorlage(p: SeitenKlick, nav: { zurueck: boolean; vor: boolean }, h: Helfer): MenuItemConstructorOptions[] {
  const bereiche: MenuItemConstructorOptions[][] = [];
  if (web(p.linkURL)) {
    bereiche.push([
      { label: 'Link in neuem Tab öffnen', click: () => h.linkOeffnen(p.linkURL) },
      { label: 'Link-Adresse kopieren', click: () => h.textKopieren(p.linkURL) },
    ]);
  }
  if (p.mediaType === 'image' && p.hasImageContents) {
    const bild: MenuItemConstructorOptions[] = [{ label: 'Bild kopieren', click: () => h.bildKopieren() }];
    if (web(p.srcURL)) bild.push({ label: 'Bild sichern', click: () => h.bildSichern(p.srcURL) });
    bereiche.push(bild);
  }
  if (p.isEditable) {
    bereiche.push([
      { label: 'Ausschneiden', enabled: p.editFlags.canCut, click: () => h.ausschneiden() },
      { label: 'Kopieren', enabled: p.editFlags.canCopy, click: () => h.kopieren() },
      { label: 'Einfügen', enabled: p.editFlags.canPaste, click: () => h.einfuegen() },
      { label: 'Alles auswählen', enabled: p.editFlags.canSelectAll, click: () => h.allesAuswaehlen() },
    ]);
  } else if (p.selectionText.trim() !== '') {
    bereiche.push([{ label: 'Kopieren', enabled: p.editFlags.canCopy, click: () => h.kopieren() }]);
  }
  if (bereiche.length === 0) {
    bereiche.push([
      { label: 'Zurück', enabled: nav.zurueck, click: () => h.zurueck() },
      { label: 'Vor', enabled: nav.vor, click: () => h.vor() },
      { label: 'Neu laden', click: () => h.neuLaden() },
      { label: 'Als PDF sichern', click: () => h.alsPdf() },
    ]);
  }
  return bereiche.flatMap((b, i) => (i === 0 ? b : [{ type: 'separator' as const }, ...b]));
}
